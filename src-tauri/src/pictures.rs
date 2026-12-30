//! Folders of pictures that plugins ask for: a small copy of each, its main colours, and setting one as wallpaper.
//! Originals are read once, by a few low-priority threads. After that only the copies are.

use std::{
    collections::{HashMap, HashSet},
    fs,
    hash::{DefaultHasher, Hash, Hasher},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicUsize, Ordering},
        mpsc, Mutex,
    },
    time::{Duration, Instant, UNIX_EPOCH},
};

use image::{codecs::jpeg::JpegEncoder, imageops, RgbImage};
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use walkdir::WalkDir;
use windows::{
    core::{w, Interface, HSTRING, PCWSTR, PWSTR},
    Win32::{
        Foundation::GENERIC_READ,
        Graphics::Imaging::{
            CLSID_WICImagingFactory, GUID_WICPixelFormat1bppIndexed, GUID_WICPixelFormat24bppRGB, GUID_WICPixelFormat2bppIndexed,
            GUID_WICPixelFormat4bppIndexed, GUID_WICPixelFormat8bppIndexed, IWICBitmapFrameDecode, IWICBitmapSource,
            IWICImagingFactory, WICBitmapDitherTypeNone, WICBitmapInterpolationModeFant, WICBitmapPaletteTypeCustom,
            WICDecodeMetadataCacheOnDemand,
        },
        System::{
            Com::{
                CoCreateInstance, CoInitializeEx, CoTaskMemFree, StructuredStorage::PROPVARIANT, CLSCTX_ALL,
                CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
            },
            Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_LOWEST},
        },
        UI::Shell::{
            DesktopWallpaper, IDesktopWallpaper, DWPOS_CENTER, DWPOS_FILL, DWPOS_FIT, DWPOS_SPAN, DWPOS_STRETCH, DWPOS_TILE,
        },
    },
};

use crate::store::Store;

const TYPES: [&str; 13] = ["jpg", "jpeg", "jfif", "png", "webp", "bmp", "gif", "tif", "tiff", "avif", "heic", "heif", "jxl"];
/// Copies cover this many pixels, enough for a cell at 200% scaling.
const COPY: (f64, f64) = (480.0, 270.0);

/// What reading the picture tells. No width means it couldn't be read.
#[derive(Clone, Default, Serialize, Deserialize)]
struct Look {
    width: u32,
    height: u32,
    /// 0xRRGGBB and the share of the picture, largest first.
    colours: Vec<(u32, f32)>,
}

#[derive(Clone, Debug, PartialEq)]
struct File {
    /// Changes with the file. Also the name of the copy.
    id: String,
    path: String,
    size: u64,
    at: u64,
}

#[derive(Clone, Serialize)]
pub struct Picture {
    id: String,
    path: String,
    size: u64,
    at: u64,
    #[serde(flatten)]
    look: Look,
}

#[derive(Default)]
pub struct Pictures {
    folders: Mutex<Vec<PathBuf>>,
    list: Mutex<Vec<Picture>>,
    wake: Mutex<Option<mpsc::Sender<()>>>,
}

fn scan(folders: &[PathBuf]) -> Vec<File> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for entry in folders.iter().flat_map(|f| WalkDir::new(f).max_depth(12)).flatten() {
        let kind = entry.path().extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
        if !TYPES.contains(&kind.as_str()) || !entry.file_type().is_file() || !seen.insert(entry.path().to_path_buf()) {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        let at = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64);
        let path = entry.path().to_string_lossy().into_owned();
        let mut hash = DefaultHasher::new();
        (&path, meta.len(), at).hash(&mut hash);
        out.push(File { id: format!("{:016x}", hash.finish()), path, size: meta.len(), at });
    }
    out
}

/// Degrees clockwise the camera says to turn it.
unsafe fn turn(frame: &IWICBitmapFrameDecode) -> u32 {
    let mut value = PROPVARIANT::default();
    let read = frame.GetMetadataQueryReader().and_then(|r| r.GetMetadataByName(w!("System.Photo.Orientation"), &mut value));
    match read.ok().and_then(|_| u16::try_from(&value).ok()) {
        Some(3) => 180,
        Some(6) => 90,
        Some(8) => 270,
        _ => 0,
    }
}

/// The small copy and the size of the original.
unsafe fn shrink(wic: &IWICImagingFactory, path: &str) -> windows::core::Result<(RgbImage, u32, u32)> {
    let decoder = wic.CreateDecoderFromFilename(&HSTRING::from(path), None, GENERIC_READ, WICDecodeMetadataCacheOnDemand)?;
    let frame = decoder.GetFrame(0)?;
    let (mut width, mut height) = (0, 0);
    frame.GetSize(&mut width, &mut height)?;
    let turn = turn(&frame);
    let on_side = turn % 180 != 0;
    let (across, down) = if on_side { (COPY.1, COPY.0) } else { COPY };
    let ratio = (across / width as f64).max(down / height as f64).min(1.0);
    let part = |n: u32| ((n as f64 * ratio).round() as u32).max(1);
    let (w, h) = (part(width), part(height));

    let rgb = |from: &IWICBitmapSource| -> windows::core::Result<IWICBitmapSource> {
        let to = wic.CreateFormatConverter()?;
        to.Initialize(from, &GUID_WICPixelFormat24bppRGB, WICBitmapDitherTypeNone, None, 0.0, WICBitmapPaletteTypeCustom)?;
        to.cast()
    };
    let mut source: IWICBitmapSource = frame.cast()?;
    // Mixing palette numbers gives wrong colours. The rest is scaled first, JPEG decodes smaller that way.
    let format = frame.GetPixelFormat()?;
    if [
        GUID_WICPixelFormat1bppIndexed,
        GUID_WICPixelFormat2bppIndexed,
        GUID_WICPixelFormat4bppIndexed,
        GUID_WICPixelFormat8bppIndexed,
    ]
    .contains(&format)
    {
        source = rgb(&source)?;
    }
    let scaler = wic.CreateBitmapScaler()?;
    scaler.Initialize(&source, w, h, WICBitmapInterpolationModeFant)?;
    let mut pixels = vec![0u8; (w * h * 3) as usize];
    rgb(&scaler.cast()?)?.CopyPixels(std::ptr::null(), w * 3, &mut pixels)?;

    let small = RgbImage::from_raw(w, h, pixels).expect("w * h * 3 bytes");
    let small = match turn {
        90 => imageops::rotate90(&small),
        180 => imageops::rotate180(&small),
        270 => imageops::rotate270(&small),
        _ => small,
    };
    Ok(if on_side { (small, height, width) } else { (small, width, height) })
}

fn oklab([r, g, b]: [f32; 3]) -> [f32; 3] {
    let [r, g, b] = [r, g, b].map(|c| {
        let c = c / 255.0;
        if c <= 0.04045 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    });
    let l = (0.412_221_46 * r + 0.536_332_55 * g + 0.051_445_995 * b).cbrt();
    let m = (0.211_903_5 * r + 0.680_699_5 * g + 0.107_396_96 * b).cbrt();
    let s = (0.088_302_46 * r + 0.281_718_85 * g + 0.629_978_7 * b).cbrt();
    [
        0.210_454_26 * l + 0.793_617_8 * m - 0.004_072_047 * s,
        1.977_998_5 * l - 2.428_592_2 * m + 0.450_593_7 * s,
        0.025_904_037 * l + 0.782_771_77 * m - 0.808_675_77 * s,
    ]
}

/// Up to six colours. Strong ones get in with a smaller share than grey ones.
fn palette(picture: &RgbImage) -> Vec<(u32, f32)> {
    #[derive(Clone, Copy, Default)]
    struct Bin {
        sum: [f32; 3],
        count: f32,
        lab: [f32; 3],
    }
    impl Bin {
        fn mean(&self) -> [f32; 3] {
            self.sum.map(|s| s / self.count)
        }
    }
    let mut bins = vec![Bin::default(); 4096];
    let mut total = 0.0;
    for p in picture.pixels().step_by(5) {
        let bin = &mut bins[((p[0] as usize >> 4) << 8) | (p[1] as usize & 0xF0) | (p[2] as usize >> 4)];
        for (sum, c) in bin.sum.iter_mut().zip(p.0) {
            *sum += c as f32;
        }
        bin.count += 1.0;
        total += 1.0;
    }
    bins.retain(|b| b.count > 0.0);
    bins.sort_by(|a, b| b.count.total_cmp(&a.count));

    let mut found: Vec<Bin> = Vec::new();
    for mut bin in bins {
        bin.lab = oklab(bin.mean());
        let far = |b: &Bin| b.lab.iter().zip(bin.lab).map(|(x, y)| (x - y) * (x - y)).sum::<f32>().sqrt();
        match found.iter_mut().min_by(|a, b| far(a).total_cmp(&far(b))).filter(|b| far(b) < 0.11) {
            Some(near) => {
                for (sum, more) in near.sum.iter_mut().zip(bin.sum) {
                    *sum += more;
                }
                near.count += bin.count;
            }
            None => found.push(bin),
        }
    }
    let weight = |b: &Bin| b.count * (1.0 + 14.0 * b.lab[1].hypot(b.lab[2]));
    found.sort_by(|a, b| weight(b).total_cmp(&weight(a)));
    found.truncate(6);
    found.sort_by(|a, b| b.count.total_cmp(&a.count));
    let hex = |c: [f32; 3]| c.iter().fold(0, |n, c| (n << 8) | c.round() as u32);
    found.iter().map(|b| (hex(b.mean()), (b.count / total * 1000.0).round() / 1000.0)).collect()
}

fn read(wic: &IWICImagingFactory, path: &str, copy: &Path) -> Option<Look> {
    let (small, width, height) = unsafe { shrink(wic, path) }.ok()?;
    let mut bytes = Vec::new();
    JpegEncoder::new_with_quality(&mut bytes, 84).encode_image(&small).ok()?;
    fs::write(copy, bytes).ok()?;
    Some(Look { width, height, colours: palette(&small) })
}

/// Calls `done` on this thread for every file, in any order.
fn read_all(files: &[File], dir: &Path, mut done: impl FnMut(&File, Look)) {
    let next = AtomicUsize::new(0);
    let threads = std::thread::available_parallelism().map_or(2, |n| n.get() / 2).clamp(1, 8).min(files.len());
    let (tx, rx) = mpsc::channel();
    std::thread::scope(|scope| {
        for _ in 0..threads {
            let (tx, next) = (tx.clone(), &next);
            scope.spawn(move || unsafe {
                let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_LOWEST);
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                let Ok(wic) = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER) else { return };
                while let Some(file) = files.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let look = read(&wic, &file.path, &dir.join(format!("{}.jpg", file.id)));
                    let _ = tx.send((file, look.unwrap_or_default()));
                }
            });
        }
        drop(tx);
        for (file, look) in rx {
            done(file, look);
        }
    });
}

fn publish(app: &AppHandle, files: &[File], known: &HashMap<String, Look>) {
    let ready = files.iter().filter_map(|f| {
        let look = known.get(&f.id).filter(|l| l.width > 0)?.clone();
        Some(Picture { id: f.id.clone(), path: f.path.clone(), size: f.size, at: f.at, look })
    });
    *app.state::<Pictures>().list.lock().unwrap() = ready.collect();
    let _ = app.emit("pictures", files.len() - files.iter().filter(|f| known.contains_key(&f.id)).count());
}

pub fn watch(app: AppHandle) {
    let (tx, rx) = mpsc::channel();
    *app.state::<Pictures>().wake.lock().unwrap() = Some(tx.clone());
    std::thread::spawn(move || {
        let dir = app.state::<Store>().data.join("pictures");
        let index = dir.join("index.json");
        let mut known: HashMap<String, Look> =
            fs::read(&index).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        let save = |known: &HashMap<String, Look>| drop(fs::write(&index, serde_json::to_vec(known).unwrap_or_default()));
        let mut before: Option<Vec<File>> = None;
        let mut watching: (Vec<PathBuf>, Option<RecommendedWatcher>) = Default::default();

        while rx.recv().is_ok() {
            // Copying a folder in makes thousands of events.
            while rx.recv_timeout(Duration::from_millis(250)).is_ok() {}
            let folders = app.state::<Pictures>().folders.lock().unwrap().clone();
            // Nobody wants them right now. The copies stay for the next time.
            if folders.is_empty() {
                watching = Default::default();
                before = None;
                continue;
            }
            let _ = fs::create_dir_all(&dir);
            let there: Vec<PathBuf> = folders.iter().filter(|f| f.is_dir()).cloned().collect();
            if there != watching.0 {
                let tx = tx.clone();
                let mut watcher = notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
                    if event.is_ok_and(|e| !e.kind.is_access()) {
                        let _ = tx.send(());
                    }
                })
                .ok();
                for folder in &there {
                    let _ = watcher.as_mut().map(|w| w.watch(folder, RecursiveMode::Recursive));
                }
                watching = (there, watcher);
            }

            let files = scan(&folders);
            if before.as_ref() == Some(&files) {
                continue;
            }
            let now: HashSet<&String> = files.iter().map(|f| &f.id).collect();
            known.retain(|id, _| {
                let keep = now.contains(id);
                if !keep {
                    let _ = fs::remove_file(dir.join(format!("{id}.jpg")));
                }
                keep
            });
            publish(&app, &files, &known);
            let mut todo: Vec<File> = files.iter().filter(|f| !known.contains_key(&f.id)).cloned().collect();
            todo.sort_by_key(|f| std::cmp::Reverse(f.at));
            let mut shown = Instant::now();
            read_all(&todo, &dir, |file, look| {
                known.insert(file.id.clone(), look);
                if shown.elapsed() > Duration::from_millis(700) {
                    publish(&app, &files, &known);
                    save(&known);
                    shown = Instant::now();
                }
            });
            if !todo.is_empty() {
                publish(&app, &files, &known);
            }
            save(&known);
            before = Some(files);
        }
    });
}

pub fn copy(store: &Store, id: &str) -> Option<Vec<u8>> {
    let plain = id.bytes().all(|b| b.is_ascii_hexdigit());
    plain.then(|| fs::read(store.data.join("pictures").join(format!("{id}.jpg"))).ok())?
}

/// Indexes these in the background and tells the page with `pictures`. The same folders again look for new files.
#[tauri::command(async)]
pub fn pictures_watch(store: State<Store>, pictures: State<Pictures>, folders: Vec<String>) {
    *pictures.folders.lock().unwrap() = folders.iter().map(|f| store.full(f)).collect();
    if let Some(tx) = pictures.wake.lock().unwrap().as_ref() {
        let _ = tx.send(());
    }
}

#[tauri::command(async)]
pub fn pictures_list(store: State<Store>, pictures: State<Pictures>, folders: Vec<String>) -> Vec<Picture> {
    let folders: Vec<PathBuf> = folders.iter().map(|f| store.full(f)).collect();
    let list = pictures.list.lock().unwrap();
    list.iter().filter(|p| folders.iter().any(|f| Path::new(&p.path).starts_with(f))).cloned().collect()
}

/// On every screen, or `here` only on the one with the launcher. Without `fit` that setting stays.
#[tauri::command(async)]
pub fn wallpaper_set(
    window: WebviewWindow,
    store: State<Store>,
    path: String,
    here: bool,
    fit: Option<String>,
) -> Result<(), String> {
    let path = store.full(&path);
    let at = window.current_monitor().ok().flatten().filter(|_| here).map(|m| *m.position());
    let fit = match fit.as_deref() {
        Some("fit") => Some(DWPOS_FIT),
        Some("stretch") => Some(DWPOS_STRETCH),
        Some("center") => Some(DWPOS_CENTER),
        Some("tile") => Some(DWPOS_TILE),
        Some("span") => Some(DWPOS_SPAN),
        Some("fill") => Some(DWPOS_FILL),
        _ => None,
    };
    let set = || unsafe {
        crate::apps::com();
        let desktop: IDesktopWallpaper = CoCreateInstance(&DesktopWallpaper, None, CLSCTX_ALL)?;
        let mut screen = PWSTR::null();
        if let Some(at) = at {
            for i in 0..desktop.GetMonitorDevicePathCount()? {
                let id = desktop.GetMonitorDevicePathAt(i)?;
                // Fails for screens that are no longer connected.
                if desktop.GetMonitorRECT(PCWSTR(id.0)).is_ok_and(|r| (r.left, r.top) == (at.x, at.y)) {
                    screen = id;
                    break;
                }
                CoTaskMemFree(Some(id.0 as _));
            }
        }
        if let Some(fit) = fit {
            desktop.SetPosition(fit)?;
        }
        let set = desktop.SetWallpaper(PCWSTR(screen.0), &HSTRING::from(path.as_path()));
        CoTaskMemFree(Some(screen.0 as _));
        set
    };
    if !path.is_file() {
        return Err("That picture is gone".into());
    }
    set().map_err(|e| e.message())
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgb;

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("alula-pictures-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("deep")).unwrap();
        dir
    }

    /// Blue sky over a dark ground, with a small red sun.
    fn picture() -> RgbImage {
        RgbImage::from_fn(1600, 1200, |x, y| match (x, y) {
            (1000..1200, 200..400) => Rgb([220, 40, 30]),
            (_, 0..800) => Rgb([90, 150, 220]),
            _ => Rgb([30, 28, 26]),
        })
    }

    #[test]
    fn main_colours_keep_a_small_strong_one() {
        let found = palette(&imageops::thumbnail(&picture(), 480, 360));
        let share = |rgb: u32| found.iter().find(|(c, _)| *c == rgb).map_or(0.0, |(_, s)| *s);
        assert!((share(0x5a96dc) - 0.646).abs() < 0.02, "{found:x?}");
        assert!((share(0x1e1c1a) - 0.333).abs() < 0.02, "{found:x?}");
        assert!(share(0xdc281e) > 0.01, "{found:x?}");
    }

    #[test]
    fn reads_pictures_and_skips_the_rest() {
        let dir = folder("read");
        picture().save(dir.join("a.jpg")).unwrap();
        imageops::rotate90(&picture()).save(dir.join("deep").join("b.PNG")).unwrap();
        fs::write(dir.join("broken.jpg"), "no picture").unwrap();
        fs::write(dir.join("notes.txt"), "x").unwrap();

        // The folder inside is listed twice.
        let files = scan(&[dir.clone(), dir.join("deep")]);
        assert_eq!(files.len(), 3);
        assert_eq!(files, scan(&[dir.clone()]));
        let mut found = HashMap::new();
        read_all(&files, &dir, |f, look| {
            drop(found.insert(Path::new(&f.path).file_name().unwrap().to_owned(), (f.id.clone(), look)))
        });
        let look = |name: &str| &found[std::ffi::OsStr::new(name)].1;
        assert_eq!((look("a.jpg").width, look("a.jpg").height), (1600, 1200));
        assert_eq!((look("b.PNG").width, look("b.PNG").height), (1200, 1600));
        assert_eq!(look("broken.jpg").width, 0);
        let copy = image::open(dir.join(format!("{}.jpg", found[std::ffi::OsStr::new("a.jpg")].0))).unwrap();
        assert_eq!((copy.width(), copy.height()), (480, 360));
        fs::remove_dir_all(dir).unwrap();
    }
}
