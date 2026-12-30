use std::{
    collections::hash_map::DefaultHasher,
    fs,
    hash::{Hash, Hasher},
    io::Cursor,
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};

use clipboard_win::{options::NoClear, raw, Clipboard, Monitor};
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use windows::{
    core::HSTRING,
    Graphics::Imaging::BitmapDecoder,
    Media::Ocr::OcrEngine,
    Storage::{FileAccessMode, StorageFile},
};

use crate::{apps, desk, store::Store};

const MAX_TEXT: usize = 4_000_000;

pub struct Clips(pub Mutex<Connection>);

/// What alula.clipboard.record() takes.
#[derive(Clone, Deserialize)]
#[serde(default)]
pub struct Recording {
    images: bool,
    ocr: bool,
    keep: i64,
    days: i64,
    ignore: Vec<String>,
}

impl Default for Recording {
    fn default() -> Self {
        let ignore = ["KeePass.exe", "KeePassXC.exe", "1Password.exe", "Bitwarden.exe"].map(String::from).to_vec();
        Self { images: true, ocr: true, keep: 500, days: 30, ignore }
    }
}

/// Copies are only kept while a plugin asks for it.
#[derive(Default)]
pub struct Recorder(Mutex<Option<Recording>>);

#[derive(Serialize, Debug, PartialEq)]
pub struct Clip {
    id: i64,
    kind: String,
    text: String,
    length: i64,
    rich: bool,
    width: u32,
    height: u32,
    app: String,
    app_path: String,
    pinned: bool,
    at: i64,
    ocr: String,
}

#[derive(Default)]
struct Copied {
    text: String,
    html: String,
    image: Option<Vec<u8>>,
    files: Vec<String>,
}

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as i64
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

pub fn open_db(path: &Path) -> rusqlite::Result<Connection> {
    let db = Connection::open(path)?;
    db.execute_batch(
        "PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS clips (
           id INTEGER PRIMARY KEY, kind TEXT NOT NULL, text TEXT NOT NULL, html TEXT NOT NULL,
           width INTEGER NOT NULL, height INTEGER NOT NULL, app TEXT NOT NULL, app_path TEXT NOT NULL,
           pinned INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, hash TEXT NOT NULL UNIQUE, ocr TEXT NOT NULL DEFAULT ''
         );
         CREATE INDEX IF NOT EXISTS clips_at ON clips (pinned DESC, at DESC);",
    )?;
    Ok(db)
}

fn kind_of(text: &str) -> &'static str {
    let t = text.trim();
    let one_word = !t.is_empty() && !t.contains(char::is_whitespace);
    let hex = t.strip_prefix('#').is_some_and(|h| matches!(h.len(), 3 | 4 | 6 | 8) && h.chars().all(|c| c.is_ascii_hexdigit()));
    let func = ["rgb(", "rgba(", "hsl(", "hsla(", "oklch("].iter().any(|p| t.starts_with(p)) && t.ends_with(')') && t.len() < 64;
    if hex || func {
        "color"
    } else if one_word && (t.starts_with("https://") || t.starts_with("http://")) {
        "link"
    } else {
        "text"
    }
}

fn marker() -> u32 {
    static ID: OnceLock<u32> = OnceLock::new();
    *ID.get_or_init(|| raw::register_format("Alula Clip").map_or(0, |f| f.get()))
}

/// Set by password managers to stay out of clipboard histories.
fn is_private() -> bool {
    let named = |name| raw::register_format(name).map_or(0, |f| f.get());
    if raw::is_format_avail(named("ExcludeClipboardContentFromMonitorProcessing"))
        || raw::is_format_avail(named("Clipboard Viewer Ignore"))
    {
        return true;
    }
    let mut allowed = Vec::new();
    raw::get_vec(named("CanIncludeInClipboardHistory"), &mut allowed).is_ok() && allowed.first() == Some(&0)
}

fn read_clipboard(images: bool) -> Option<Copied> {
    let _open = Clipboard::new_attempts(12).ok()?;
    if raw::is_format_avail(marker()) || is_private() {
        return None;
    }
    let mut got = Copied::default();
    if raw::get_file_list(&mut got.files).is_ok() && !got.files.is_empty() {
        return Some(got);
    }
    let mut text = Vec::new();
    if raw::get_string(&mut text).is_ok() && text.len() <= MAX_TEXT {
        got.text = String::from_utf8_lossy(&text).trim_end_matches('\0').to_string();
    }
    if !got.text.trim().is_empty() {
        let mut html = Vec::new();
        if let Some(format) = raw::register_format("HTML Format") {
            if raw::get_html(format.get(), &mut html).is_ok() && html.len() <= MAX_TEXT {
                got.html = String::from_utf8_lossy(&html).into_owned();
            }
        }
        return Some(got);
    }
    if images {
        let mut bytes = Vec::new();
        let png = raw::register_format("PNG").map_or(0, |f| f.get());
        if (raw::is_format_avail(png) && raw::get_vec(png, &mut bytes).is_ok())
            || (raw::is_format_avail(clipboard_win::formats::CF_BITMAP) && raw::get_bitmap(&mut bytes).is_ok())
        {
            got.image = Some(bytes);
            return Some(got);
        }
    }
    None
}

struct New<'a> {
    kind: &'a str,
    text: &'a str,
    html: &'a str,
    size: (u32, u32),
    source: (&'a str, &'a str),
    hash: String,
}

/// A repeated copy moves to the top. Returns the id and whether it's new.
fn insert(db: &Connection, new: &New) -> rusqlite::Result<(i64, bool)> {
    let known: Option<i64> = db.query_row("SELECT id FROM clips WHERE hash = ?1", [&new.hash], |r| r.get(0)).optional()?;
    if let Some(id) = known {
        db.execute("UPDATE clips SET at = ?1 WHERE id = ?2", params![now(), id])?;
        return Ok((id, false));
    }
    db.execute(
        "INSERT INTO clips (kind, text, html, width, height, app, app_path, at, hash) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
        params![new.kind, new.text, new.html, new.size.0, new.size.1, new.source.0, new.source.1, now(), new.hash],
    )?;
    Ok((db.last_insert_rowid(), true))
}

fn prune(db: &Connection, dir: &Path, keep: i64, days: i64) -> rusqlite::Result<()> {
    let oldest = if days > 0 { now() - days * 86_400_000 } else { 0 };
    let mut stmt = db.prepare(
        "SELECT id FROM clips WHERE pinned = 0 AND (at < ?1 OR id NOT IN
           (SELECT id FROM clips WHERE pinned = 0 ORDER BY at DESC LIMIT ?2))",
    )?;
    let ids: Vec<i64> = stmt.query_map(params![oldest, keep.max(1)], |r| r.get(0))?.flatten().collect();
    for id in ids {
        remove(db, dir, id)?;
    }
    Ok(())
}

fn remove(db: &Connection, dir: &Path, id: i64) -> rusqlite::Result<()> {
    db.execute("DELETE FROM clips WHERE id = ?1", [id])?;
    let _ = fs::remove_file(image_path(dir, id));
    Ok(())
}

fn image_path(dir: &Path, id: i64) -> PathBuf {
    dir.join(format!("{id}.png"))
}

fn digest(kind: &str, bytes: &[u8]) -> String {
    let mut h = DefaultHasher::new();
    bytes.hash(&mut h);
    format!("{kind}:{}:{:016x}", bytes.len(), h.finish())
}

fn record(app: &AppHandle) -> Option<()> {
    let store = app.state::<Store>();
    let options = app.state::<Recorder>().0.lock().unwrap().clone()?;
    let source_path = desk::clipboard_source();
    let source = Path::new(&source_path);
    let exe = source.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    if options.ignore.iter().any(|i| i.eq_ignore_ascii_case(&exe)) {
        return None;
    }
    let got = read_clipboard(options.images)?;
    let dir = store.data.join("clips");
    let name = source.file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();

    let decoded = match &got.image {
        Some(bytes) => Some(image::load_from_memory(bytes).ok()?),
        None => None,
    };
    let joined = got.files.join("\n");
    let (kind, text, bytes, size) = if let Some(img) = &decoded {
        ("image", "", img.as_bytes(), (img.width(), img.height()))
    } else if !got.files.is_empty() {
        ("files", joined.as_str(), joined.as_bytes(), (0, 0))
    } else {
        (kind_of(&got.text), got.text.as_str(), got.text.as_bytes(), (0, 0))
    };
    let new = New { kind, text, html: &got.html, size, source: (&name, &source_path), hash: digest(kind, bytes) };

    let clips = app.state::<Clips>();
    let (id, fresh) = insert(&clips.0.lock().unwrap(), &new).ok()?;
    if let (Some(img), true) = (&decoded, fresh) {
        if img.save_with_format(image_path(&dir, id), image::ImageFormat::Png).is_err() {
            let _ = remove(&clips.0.lock().unwrap(), &dir, id);
            return None;
        }
        if options.ocr {
            read_image_text(app.clone(), id, image_path(&dir, id));
        }
    }
    let _ = prune(&clips.0.lock().unwrap(), &dir, options.keep, options.days);
    let _ = app.emit("clip", serde_json::json!({ "id": id, "fresh": fresh }));
    Some(())
}

pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let Ok(mut monitor) = Monitor::new() else { return };
        while let Ok(true) = monitor.recv() {
            record(&app);
        }
    });
}

fn ocr(path: &Path) -> windows::core::Result<String> {
    let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(path))?.join()?;
    let stream = file.OpenAsync(FileAccessMode::Read)?.join()?;
    let bitmap = BitmapDecoder::CreateAsync(&stream)?.join()?.GetSoftwareBitmapAsync()?.join()?;
    let result = OcrEngine::TryCreateFromUserProfileLanguages()?.RecognizeAsync(&bitmap)?.join()?;
    let mut lines = Vec::new();
    for line in result.Lines()? {
        lines.push(line.Text()?.to_string());
    }
    Ok(lines.join("\n"))
}

fn read_image_text(app: AppHandle, id: i64, path: PathBuf) {
    std::thread::spawn(move || {
        let Ok(text) = ocr(&path) else { return };
        if !text.is_empty() {
            let clips = app.state::<Clips>();
            let _ = clips.0.lock().unwrap().execute("UPDATE clips SET ocr = ?1 WHERE id = ?2", params![text, id]);
            let _ = changed(&app, id);
        }
    });
}

fn to_clip(r: &Row) -> rusqlite::Result<Clip> {
    let text: String = r.get(2)?;
    Ok(Clip {
        id: r.get(0)?,
        kind: r.get(1)?,
        text,
        length: r.get(3)?,
        rich: r.get(4)?,
        width: r.get(5)?,
        height: r.get(6)?,
        app: r.get(7)?,
        app_path: r.get(8)?,
        pinned: r.get(9)?,
        at: r.get(10)?,
        ocr: r.get(11)?,
    })
}

const COLUMNS: &str = "id, kind, substr(text, 1, 4000), length(text), html <> '', width, height, app, app_path, pinned, at, ocr";

fn search(db: &Connection, query: &str, kind: &str, limit: u32) -> rusqlite::Result<Vec<Clip>> {
    let escaped = query.trim().replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_");
    let filter = match kind {
        "" => "1 = 1",
        "pinned" => "pinned = 1",
        _ => "kind = ?2",
    };
    let sql = format!(
        "SELECT {COLUMNS} FROM clips WHERE {filter} AND ?2 = ?2 AND
           (text LIKE ?1 ESCAPE '\\' OR ocr LIKE ?1 ESCAPE '\\' OR app LIKE ?1 ESCAPE '\\')
         ORDER BY pinned DESC, at DESC LIMIT ?3"
    );
    let mut stmt = db.prepare_cached(&sql)?;
    let rows = stmt.query_map(params![format!("%{escaped}%"), kind, limit], to_clip)?;
    rows.collect()
}

fn changed(app: &AppHandle, id: i64) -> Result<(), String> {
    app.emit("clip", serde_json::json!({ "id": id, "fresh": false })).map_err(err)
}

#[tauri::command]
pub fn clips_record(recorder: State<Recorder>, options: Option<Recording>) {
    *recorder.0.lock().unwrap() = options;
}

#[tauri::command(async)]
pub fn clips_search(clips: State<Clips>, query: String, kind: String, limit: u32) -> Result<Vec<Clip>, String> {
    search(&clips.0.lock().unwrap(), &query, &kind, limit).map_err(err)
}

#[tauri::command(async)]
pub fn clip_text(clips: State<Clips>, id: i64) -> Result<String, String> {
    clips.0.lock().unwrap().query_row("SELECT text FROM clips WHERE id = ?1", [id], |r| r.get(0)).map_err(err)
}

#[tauri::command(async)]
pub fn clip_update(app: AppHandle, clips: State<Clips>, id: i64, text: String) -> Result<(), String> {
    let kind = kind_of(&text);
    let db = clips.0.lock().unwrap();
    let hash = digest(kind, text.as_bytes());
    db.execute("DELETE FROM clips WHERE hash = ?1 AND id <> ?2", params![hash, id]).map_err(err)?;
    db.execute(
        "UPDATE clips SET text = ?1, html = '', kind = ?2, hash = ?3 WHERE id = ?4 AND kind IN ('text', 'link', 'color')",
        params![text, kind, hash, id],
    )
    .map_err(err)?;
    changed(&app, id)
}

#[tauri::command(async)]
pub fn clip_pin(clips: State<Clips>, id: i64, pinned: bool) -> Result<(), String> {
    clips.0.lock().unwrap().execute("UPDATE clips SET pinned = ?1 WHERE id = ?2", params![pinned, id]).map_err(err)?;
    Ok(())
}

#[tauri::command(async)]
pub fn clip_delete(app: AppHandle, store: State<Store>, clips: State<Clips>, id: i64) -> Result<(), String> {
    remove(&clips.0.lock().unwrap(), &store.data.join("clips"), id).map_err(err)?;
    changed(&app, id)
}

/// Pinned entries stay.
#[tauri::command(async)]
pub fn clips_clear(store: State<Store>, clips: State<Clips>) -> Result<usize, String> {
    let db = clips.0.lock().unwrap();
    let mut stmt = db.prepare("SELECT id FROM clips WHERE pinned = 0").map_err(err)?;
    let ids: Vec<i64> = stmt.query_map([], |r| r.get(0)).map_err(err)?.flatten().collect();
    for id in &ids {
        remove(&db, &store.data.join("clips"), *id).map_err(err)?;
    }
    Ok(ids.len())
}

fn put(got: &Copied) -> Result<(), String> {
    let _open = Clipboard::new_attempts(12).map_err(|_| "Another app is holding the clipboard")?;
    raw::empty().map_err(err)?;
    if marker() != 0 {
        let _ = raw::set_without_clear(marker(), b"1");
    }
    if !got.files.is_empty() {
        raw::set_file_list_with(&got.files, NoClear).map_err(err)?;
    }
    if let Some(bytes) = &got.image {
        if let Some(png) = raw::register_format("PNG") {
            let _ = raw::set_without_clear(png.get(), bytes);
        }
        let mut bmp = Vec::new();
        image::load_from_memory(bytes)
            .and_then(|i| i.to_rgb8().write_to(&mut Cursor::new(&mut bmp), image::ImageFormat::Bmp))
            .map_err(err)?;
        raw::set_bitmap_with(&bmp, NoClear).map_err(err)?;
    }
    if !got.text.is_empty() {
        raw::set_string_with(&got.text, NoClear).map_err(err)?;
    }
    if !got.html.is_empty() {
        if let Some(html) = raw::register_format("HTML Format") {
            raw::set_html_with(html.get(), &got.html, NoClear).map_err(err)?;
        }
    }
    Ok(())
}

/// With `paste` it also sends Ctrl+V to the previous window.
#[tauri::command(async)]
pub fn copy_text(text: String, paste: bool) -> Result<(), String> {
    put(&Copied { text, ..Default::default() })?;
    if paste {
        desk::paste()
    } else {
        Ok(())
    }
}

#[tauri::command(async)]
pub fn copy_image(store: State<Store>, path: String, paste: bool) -> Result<(), String> {
    let img = image::open(store.full(&path)).map_err(err)?.to_rgba8();
    let png = apps::png(&img, img.width(), img.height()).ok_or("Could not encode the image")?;
    put(&Copied { image: Some(png), ..Default::default() })?;
    if paste {
        desk::paste()
    } else {
        Ok(())
    }
}

#[tauri::command(async)]
pub fn clip_use(
    app: AppHandle,
    store: State<Store>,
    clips: State<Clips>,
    id: i64,
    plain: bool,
    paste: bool,
) -> Result<(), String> {
    let (kind, text, html): (String, String, String) = {
        let db = clips.0.lock().unwrap();
        db.execute("UPDATE clips SET at = ?1 WHERE id = ?2", params![now(), id]).map_err(err)?;
        db.query_row("SELECT kind, text, html FROM clips WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .map_err(err)?
    };
    let mut out = Copied::default();
    match kind.as_str() {
        "image" => out.image = Some(fs::read(image_path(&store.data.join("clips"), id)).map_err(err)?),
        "files" if !plain => out.files = text.lines().map(Into::into).collect(),
        _ => {
            out.text = text;
            out.html = if plain { String::new() } else { html };
        }
    }
    put(&out)?;
    let _ = changed(&app, id);
    if paste {
        desk::paste()
    } else {
        Ok(())
    }
}

#[tauri::command(async)]
pub fn clipboard_read() -> String {
    clipboard_win::get_clipboard_string().unwrap_or_default()
}

pub fn image_bytes(store: &Store, id: &str) -> Option<Vec<u8>> {
    fs::read(image_path(&store.data.join("clips"), id.parse().ok()?)).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(db: &Connection, t: &str) -> i64 {
        let new =
            New { kind: kind_of(t), text: t, html: "", size: (0, 0), source: ("app", ""), hash: digest("text", t.as_bytes()) };
        insert(db, &new).unwrap().0
    }

    #[test]
    fn sorts_text_into_kinds() {
        for (t, k) in [
            ("https://a.b/c?d=1", "link"),
            ("see https://a.b", "text"),
            ("#ff8800", "color"),
            ("#fff", "color"),
            ("#hashtag", "text"),
            ("rgb(1, 2, 3)", "color"),
            ("", "text"),
        ] {
            assert_eq!(kind_of(t), k, "{t}");
        }
    }

    #[test]
    fn repeat_copies_bump_and_search_escapes_wildcards() {
        let db = open_db(Path::new(":memory:")).unwrap();
        let first = text(&db, "50% off");
        db.execute("UPDATE clips SET at = 1", []).unwrap();
        text(&db, "500 off");
        db.execute("UPDATE clips SET at = 2 WHERE at > 1", []).unwrap();
        assert_eq!(text(&db, "50% off"), first);
        let all = search(&db, "", "", 10).unwrap();
        assert_eq!(all.len(), 2);
        assert_eq!(all[0].id, first);
        assert_eq!(search(&db, "50%", "", 10).unwrap().len(), 1);
        assert_eq!(search(&db, "off", "link", 10).unwrap().len(), 0);
    }

    #[test]
    fn recording_fills_in_what_is_left_out() {
        let some: Recording = serde_json::from_str(r#"{ "keep": 20, "ignore": [] }"#).unwrap();
        assert!(some.images && some.ocr && some.ignore.is_empty());
        assert_eq!((some.keep, some.days), (20, 30));
    }

    #[test]
    fn pruning_keeps_pins() {
        let db = open_db(Path::new(":memory:")).unwrap();
        let pinned = text(&db, "keep me");
        db.execute("UPDATE clips SET pinned = 1, at = 1", []).unwrap();
        for i in 0..5 {
            text(&db, &format!("item {i}"));
        }
        prune(&db, Path::new("nowhere"), 2, 30).unwrap();
        let left = search(&db, "", "", 10).unwrap();
        assert_eq!(left.len(), 3);
        assert_eq!(left[0].id, pinned);
    }
}
