use std::{
    env, fs,
    io::Write,
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
    sync::{mpsc, Mutex},
    time::Duration,
};

use notify::{RecursiveMode, Watcher};
use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};

const CONFIG_JS: &str = include_str!("../../examples/config.js");
const STYLE_CSS: &str = include_str!("../../examples/style.css");
const TYPES: &str = include_str!("../../docs/alula.d.ts");
/// Lets VS Code check config.js and the plugins against alula.d.ts.
const JSCONFIG: &str = include_str!("../../examples/jsconfig.json");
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
        for dir in [config.join("plugins"), config.join("emojis"), data.join("clips"), data.join("icons")] {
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

    pub fn module(&self, name: &str) -> bool {
        self.strings("/modules").iter().any(|m| m == name)
    }

    pub fn strings(&self, pointer: &str) -> Vec<String> {
        serde_json::from_value(self.get(pointer)).unwrap_or_default()
    }

    /// `~` is the user folder. The shell APIs don't take forward slashes.
    pub fn paths(&self, pointer: &str) -> Vec<PathBuf> {
        let home = env::var("USERPROFILE").unwrap_or_default();
        let full = |p: String| match p.strip_prefix('~') {
            Some(rest) if rest.is_empty() || rest.starts_with(['/', '\\']) => format!("{home}{rest}"),
            _ => p,
        };
        self.strings(pointer).into_iter().map(|p| PathBuf::from(full(p).replace('/', "\\"))).collect()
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

#[tauri::command(async)]
pub fn emoji_custom(store: State<Store>) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(store.config.join("emojis"))
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| {
            let ext = n.rsplit('.').next().unwrap_or("").to_lowercase();
            ["png", "jpg", "jpeg", "gif", "webp"].contains(&ext.as_str())
        })
        .collect();
    names.sort();
    names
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
            let code = event.paths.iter().any(|p| {
                let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
                ext == "js" || ext == "css" || p.components().any(|c| c.as_os_str() == "emojis")
            });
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
}
