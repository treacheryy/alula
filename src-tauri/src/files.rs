use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use nucleo_matcher::{
    pattern::{AtomKind, CaseMatching, Normalization, Pattern},
    Config, Matcher, Utf32Str,
};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use walkdir::WalkDir;
use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_MODE_BACKGROUND_BEGIN};

use crate::store::Store;

const MAX_FILES: usize = 400_000;
const STALE: Duration = Duration::from_secs(600);

struct Entry {
    path: String,
    name_at: usize,
    dir: bool,
}

#[derive(Default)]
pub struct Files {
    entries: Mutex<Arc<Vec<Entry>>>,
    /// When, in which folders, and the names left out.
    scanned: Mutex<Option<(Instant, Vec<PathBuf>, Vec<String>)>>,
}

#[derive(Serialize)]
pub struct Found {
    path: String,
    name: String,
    dir: bool,
    score: u32,
}

fn walk(roots: &[PathBuf], skip: &[String]) -> Vec<Entry> {
    let mut out = Vec::new();
    for root in roots {
        let walker = WalkDir::new(root).min_depth(1).max_depth(12).into_iter().filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            e.depth() == 0 || (!name.starts_with('.') && !skip.iter().any(|s| s.eq_ignore_ascii_case(&name)))
        });
        for e in walker.flatten() {
            let path = e.path().to_string_lossy().into_owned();
            let name_at = path.len() - e.file_name().to_string_lossy().len();
            out.push(Entry { path, name_at, dir: e.file_type().is_dir() });
            if out.len() >= MAX_FILES {
                return out;
            }
        }
    }
    out
}

pub fn refresh(app: &AppHandle, force: bool) {
    let files = app.state::<Files>();
    let store = app.state::<Store>();
    if !store.flag("/files/on") {
        *files.entries.lock().unwrap() = Default::default();
        *files.scanned.lock().unwrap() = None;
        return;
    }
    let mut roots = store.paths("/files/roots");
    if roots.is_empty() {
        roots.extend(app.path().home_dir());
    }
    let skip = store.strings("/files/skip");
    {
        let mut scanned = files.scanned.lock().unwrap();
        let fresh = scanned.as_ref().is_some_and(|(at, r, s)| at.elapsed() < STALE && *r == roots && *s == skip);
        if fresh && !force {
            return;
        }
        *scanned = Some((Instant::now(), roots.clone(), skip.clone()));
    }
    let app = app.clone();
    std::thread::spawn(move || {
        // Lowers disk priority as well.
        let _ = unsafe { SetThreadPriority(GetCurrentThread(), THREAD_MODE_BACKGROUND_BEGIN) };
        let found = Arc::new(walk(&roots, &skip));
        *app.state::<Files>().entries.lock().unwrap() = found;
    });
}

fn search(entries: &[Entry], query: &str, limit: usize) -> Vec<Found> {
    let pattern = Pattern::new(query, CaseMatching::Ignore, Normalization::Smart, AtomKind::Fuzzy);
    let mut matcher = Matcher::new(Config::DEFAULT);
    let mut buf = Vec::new();
    let mut hits: Vec<(u32, &Entry)> = entries
        .iter()
        .filter_map(|e| {
            let score = pattern.score(Utf32Str::new(&e.path[e.name_at..], &mut buf), &mut matcher)?;
            Some((score, e))
        })
        .collect();
    hits.sort_by_key(|(score, e)| (std::cmp::Reverse(*score), e.path.len()));
    hits.truncate(limit);
    hits.into_iter()
        .map(|(score, e)| Found { path: e.path.clone(), name: e.path[e.name_at..].into(), dir: e.dir, score })
        .collect()
}

#[tauri::command(async)]
pub fn files_search(files: State<Files>, query: String, limit: usize) -> Vec<Found> {
    let entries = files.entries.lock().unwrap().clone();
    search(&entries, query.trim(), limit)
}

#[tauri::command(async)]
pub fn files_rescan(app: AppHandle) {
    refresh(&app, true);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_names_not_folders() {
        let entry = |p: &str| Entry { path: p.into(), name_at: p.rfind('\\').unwrap() + 1, dir: false };
        let all = [entry("C:\\report\\cat.png"), entry("C:\\x\\Annual Report.docx"), entry("C:\\x\\report.txt")];
        let found = search(&all, "report", 10);
        let names: Vec<_> = found.iter().map(|f| f.name.as_str()).collect();
        assert_eq!(names.len(), 2);
        assert!(!names.contains(&"cat.png"));
        assert_eq!(search(&all, "", 1).len(), 1);
    }
}
