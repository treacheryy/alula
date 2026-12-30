use std::{
    env, fs,
    io::Write,
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
    sync::{mpsc, Mutex},
    time::{Duration, UNIX_EPOCH},
};

use notify::{RecursiveMode, Watcher};
use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};

const CONFIG_JS: &str = include_str!("../starter/config.js");
const STYLE_CSS: &str = include_str!("../starter/style.css");
const TYPES: &str = include_str!("../starter/alula.d.ts");
/// Lets VS Code check config.js and the plugins against alula.d.ts.
const JSCONFIG: &str = include_str!("../starter/jsconfig.json");
/// Tried in this order when general.editor is empty. They open the whole folder, for the types.
const EDITORS: [&str; 4] = ["code", "code-insiders", "codium", "cursor"];

pub struct Store {
    pub config: PathBuf,
    pub data: PathBuf,
    /// Null until the page has run config.js.
    pub settings: Mutex<Value>,
}

#[derive(Serialize)]
pub struct CodeFile {
    name: String,
    source: String,
}

impl Store {
    pub fn open(app: &AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let (config, data) = match std::env::var_os("ALULA_HOME") {
            Some(home) => (PathBuf::from(&home).join("config"), PathBuf::from(&home).join("data")),
            None => (app.path().config_dir()?.join("Alula"), app.path().local_data_dir()?.join("Alula")),
        };
        for dir in [config.join("plugins"), data.join("clips"), data.join("icons")] {
            fs::create_dir_all(dir)?;
        }
        for (name, body) in [("config.js", CONFIG_JS), ("style.css", STYLE_CSS), ("jsconfig.json", JSCONFIG)] {
            if !config.join(name).exists() {
                fs::write(config.join(name), body)?;
            }
        }
        fs::write(config.join("alula.d.ts"), TYPES)?;
        fs::write(config.join("alula.log"), "")?;

        Ok(Self { config, data, settings: Mutex::new(Value::Null) })
    }

    pub fn get(&self, pointer: &str) -> Value {
        self.settings.lock().unwrap().pointer(pointer).cloned().unwrap_or(Value::Null)
    }

    pub fn flag(&self, pointer: &str) -> bool {
        self.get(pointer).as_bool().unwrap_or(false)
    }

    pub fn strings(&self, pointer: &str) -> Vec<String> {
        serde_json::from_value(self.get(pointer)).unwrap_or_default()
    }

    /// `~` is the user folder, anything relative starts in the config folder. The shell APIs don't take forward slashes.
    pub fn full(&self, path: &str) -> PathBuf {
        let home = env::var("USERPROFILE").unwrap_or_default();
        let path = match path.strip_prefix('~') {
            Some(rest) if rest.is_empty() || rest.starts_with(['/', '\\']) => format!("{home}{rest}"),
            _ => path.into(),
        };
        self.config.join(path.replace('/', "\\"))
    }

    pub fn paths(&self, pointer: &str) -> Vec<PathBuf> {
        self.strings(pointer).iter().map(|p| self.full(p)).collect()
    }
}

/// Merged settings from the page.
#[tauri::command(async)]
pub fn apply(app: AppHandle, store: State<Store>, value: Value) {
    let changed = {
        let mut now = store.settings.lock().unwrap();
        let changed = *now != value;
        *now = value;
        changed
    };
    if changed {
        crate::apply_settings(&app);
    }
}

/// config.js, style.css, then the .js and .css files in plugins.
#[tauri::command(async)]
pub fn code_list(store: State<Store>) -> Vec<CodeFile> {
    let plugins = fs::read_dir(store.config.join("plugins")).into_iter().flatten().flatten();
    let mut names: Vec<String> = plugins
        .filter(|e| e.path().extension().is_some_and(|x| x == "js" || x == "css"))
        .map(|e| format!("plugins/{}", e.file_name().to_string_lossy()))
        .collect();
    names.sort();
    ["config.js".to_string(), "style.css".to_string()]
        .into_iter()
        .chain(names)
        .filter_map(|name| Some(CodeFile { source: fs::read_to_string(store.config.join(&name)).ok()?, name }))
        .collect()
}

/// A path, or a name to look up in PATH. Most editors put a .cmd there.
fn program(name: &str) -> Option<PathBuf> {
    if Path::new(name).is_file() {
        return Some(name.into());
    }
    let path = env::var_os("PATH")?;
    let found = env::split_paths(&path).flat_map(|dir| ["exe", "cmd", "bat"].map(|x| dir.join(format!("{name}.{x}"))));
    found.into_iter().find(|p| p.is_file())
}

/// Opens a file from the config folder. Not through the shell, Windows would run a .js file.
#[tauri::command(async)]
pub fn edit(store: State<Store>, name: String) -> Result<(), String> {
    let file = store.config.join(Path::new(&name).file_name().ok_or("Unknown file")?);
    let wanted = store.get("/general/editor").as_str().unwrap_or("").to_string();
    let mut command = if !wanted.is_empty() {
        Command::new(program(&wanted).ok_or(format!("general.editor: {wanted} was not found"))?)
    } else if let Some(editor) = EDITORS.iter().find_map(|name| program(name)) {
        let mut command = Command::new(editor);
        command.arg(&store.config);
        command
    } else {
        Command::new("notepad")
    };
    const NO_WINDOW: u32 = 0x0800_0000;
    command.arg(file).creation_flags(NO_WINDOW).spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// Adds a line to alula.log, which starts empty with every run.
#[tauri::command(async)]
pub fn log(store: State<Store>, text: String) -> Result<(), String> {
    let file = fs::OpenOptions::new().create(true).append(true).open(store.config.join("alula.log"));
    file.and_then(|mut f| writeln!(f, "{text}")).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn config_dir(store: State<Store>) -> String {
    store.config.to_string_lossy().into_owned()
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Entry {
    name: String,
    path: String,
    dir: bool,
    size: u64,
    /// Milliseconds since 1970.
    at: u64,
}

fn entries(folder: &Path) -> std::io::Result<Vec<Entry>> {
    let mut list: Vec<Entry> = fs::read_dir(folder)?
        .flatten()
        .filter_map(|e| {
            let meta = e.metadata().ok()?;
            let at = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64);
            Some(Entry {
                name: e.file_name().to_string_lossy().into_owned(),
                path: e.path().to_string_lossy().into_owned(),
                dir: meta.is_dir(),
                size: meta.len(),
                at,
            })
        })
        .collect();
    list.sort_by_cached_key(|e| e.name.to_lowercase());
    Ok(list)
}

fn at(path: &Path) -> impl Fn(std::io::Error) -> String + '_ {
    move |e| format!("{}: {e}", path.display())
}

#[tauri::command(async)]
pub fn folder_list(store: State<Store>, path: String) -> Result<Vec<Entry>, String> {
    let path = store.full(&path);
    entries(&path).map_err(at(&path))
}

#[tauri::command(async)]
pub fn file_read(store: State<Store>, path: String) -> Result<String, String> {
    let path = store.full(&path);
    fs::read(&path).map(|b| String::from_utf8_lossy(&b).into_owned()).map_err(at(&path))
}

/// Makes the folders on the way.
#[tauri::command(async)]
pub fn file_write(store: State<Store>, path: String, text: String) -> Result<(), String> {
    let path = store.full(&path);
    path.parent().map_or(Ok(()), fs::create_dir_all).and_then(|()| fs::write(&path, text)).map_err(at(&path))
}

/// Debounced.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let config = app.state::<Store>().config.clone();
        let (tx, rx) = mpsc::channel();
        let Ok(mut watcher) = notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
            let Ok(event) = event else { return };
            if event.kind.is_access() {
                return;
            }
            let code = event.paths.iter().any(|p| p.extension().is_some_and(|x| x == "js" || x == "css"));
            if code {
                let _ = tx.send(());
            }
        }) else {
            return;
        };
        if watcher.watch(&config, RecursiveMode::Recursive).is_err() {
            return;
        }
        while rx.recv().is_ok() {
            while rx.recv_timeout(Duration::from_millis(120)).is_ok() {}
            let _ = app.emit("code", ());
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_editors_by_name_and_by_path() {
        let found = program("notepad").unwrap();
        assert!(found.is_file());
        assert_eq!(program(found.to_str().unwrap()), Some(found));
        assert_eq!(program("no-such-editor"), None);
    }

    #[test]
    fn paths_start_in_the_config_folder_or_at_home() {
        let store = Store { config: "C:\\a".into(), data: "C:\\b".into(), settings: Mutex::new(Value::Null) };
        assert_eq!(store.full("emojis/cat.png"), PathBuf::from("C:\\a\\emojis\\cat.png"));
        assert_eq!(store.full("D:/x"), PathBuf::from("D:\\x"));
        assert_eq!(store.full("~/y"), PathBuf::from(env::var("USERPROFILE").unwrap()).join("y"));
        assert_eq!(store.full("~x"), PathBuf::from("C:\\a\\~x"));
    }

    #[test]
    fn lists_a_folder_by_name() {
        let dir = env::temp_dir().join(format!("alula-list-{}", std::process::id()));
        fs::create_dir_all(dir.join("b")).unwrap();
        fs::write(dir.join("C.txt"), "abc").unwrap();
        fs::write(dir.join("a.txt"), "").unwrap();
        let found: Vec<_> = entries(&dir).unwrap().into_iter().map(|e| (e.name, e.dir, e.size)).collect();
        fs::remove_dir_all(&dir).unwrap();
        assert_eq!(found[0], ("a.txt".into(), false, 0));
        assert_eq!((found[1].0.as_str(), found[1].1), ("b", true));
        assert_eq!(found[2], ("C.txt".into(), false, 3));
    }
}
