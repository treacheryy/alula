use std::{
    collections::hash_map::DefaultHasher,
    fs,
    hash::{Hash, Hasher},
    io::Cursor,
    path::Path,
};

use serde::Serialize;
use tauri::State;
use windows::{
    core::{w, Interface, HSTRING, PCWSTR, PWSTR},
    Win32::{
        Foundation::SIZE,
        Graphics::Gdi::{
            DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER, DIB_RGB_COLORS, HBITMAP,
        },
        Storage::EnhancedStorage::PKEY_Link_TargetParsingPath,
        System::Com::{CoInitializeEx, CoTaskMemFree, COINIT_APARTMENTTHREADED},
        UI::{
            Shell::{
                BHID_EnumItems, FOLDERID_AppsFolder, IEnumShellItems, IShellItem, IShellItem2, IShellItemImageFactory,
                SHCreateItemFromParsingName, SHGetKnownFolderItem, ShellExecuteW, KF_FLAG_DEFAULT, SIGDN_NORMALDISPLAY,
                SIGDN_PARENTRELATIVEPARSING, SIIGBF_ICONONLY, SIIGBF_RESIZETOFIT,
            },
            WindowsAndMessaging::SW_SHOWNORMAL,
        },
    },
};

use crate::store::Store;

#[derive(Serialize)]
pub struct App {
    id: String,
    name: String,
    path: Option<String>,
}

pub fn com() {
    // Fails if the thread is already initialised, that's fine.
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
    }
}

unsafe fn take(s: PWSTR) -> String {
    let text = s.to_string().unwrap_or_default();
    CoTaskMemFree(Some(s.0 as _));
    text
}

fn enumerate() -> windows::core::Result<Vec<App>> {
    com();
    let mut apps = Vec::new();
    unsafe {
        let folder: IShellItem = SHGetKnownFolderItem(&FOLDERID_AppsFolder, KF_FLAG_DEFAULT, None)?;
        let items: IEnumShellItems = folder.BindToHandler(None, &BHID_EnumItems)?;
        loop {
            let mut slot = [None];
            let mut got = 0;
            if items.Next(&mut slot, Some(&mut got)).is_err() || got == 0 {
                break;
            }
            let Some(item) = slot[0].take() else { break };
            let (Ok(name), Ok(id)) = (item.GetDisplayName(SIGDN_NORMALDISPLAY), item.GetDisplayName(SIGDN_PARENTRELATIVEPARSING))
            else {
                continue;
            };
            let path = item
                .cast::<IShellItem2>()
                .and_then(|i| i.GetString(&PKEY_Link_TargetParsingPath))
                .ok()
                .map(|s| take(s))
                .filter(|s| !s.is_empty());
            apps.push(App { id: take(id), name: take(name), path });
        }
    }
    Ok(apps)
}

/// Help files, web links and uninstallers.
fn worth_listing(app: &App) -> bool {
    let target = app.path.as_deref().unwrap_or(&app.id).to_lowercase();
    let junk = [".url", ".txt", ".chm", ".html", ".htm", ".pdf", ".rtf", ".ini"];
    !junk.iter().any(|ext| target.ends_with(ext)) && !app.id.starts_with("http") && !app.name.to_lowercase().contains("uninstall")
}

#[tauri::command(async)]
pub fn apps_list() -> Result<Vec<App>, String> {
    let mut apps = enumerate().map_err(|e| e.message())?;
    apps.retain(worth_listing);
    apps.sort_by_key(|a| (a.name.to_lowercase(), a.path.is_none()));
    // The same program from an installer and from scoop would be two rows that look alike.
    apps.dedup_by_key(|a| a.name.to_lowercase());
    Ok(apps)
}

pub fn shell_open(target: &str, args: Option<&str>, admin: bool) -> Result<(), String> {
    com();
    let args = args.map(HSTRING::from);
    let result = unsafe {
        ShellExecuteW(
            None,
            if admin { w!("runas") } else { PCWSTR::null() },
            &HSTRING::from(target),
            args.as_ref().map_or(PCWSTR::null(), |a| PCWSTR(a.as_ptr())),
            None,
            SW_SHOWNORMAL,
        )
    };
    // Anything above 32 is success.
    if result.0 as isize > 32 {
        Ok(())
    } else {
        Err(format!("Windows could not open {target}"))
    }
}

#[tauri::command(async)]
pub fn open(store: State<Store>, target: String, admin: bool) -> Result<(), String> {
    let target = if target.starts_with('~') { store.full(&target).to_string_lossy().into_owned() } else { target };
    shell_open(&target, None, admin)
}

#[tauri::command(async)]
pub fn reveal(path: String) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err(format!("{path} no longer exists"));
    }
    shell_open("explorer.exe", Some(&format!("/select,\"{path}\"")), false)
}

unsafe fn bitmap_png(bitmap: HBITMAP) -> Option<Vec<u8>> {
    let mut info = BITMAP::default();
    GetObjectW(bitmap.into(), size_of::<BITMAP>() as i32, Some(&mut info as *mut _ as _));
    let (w, h) = (info.bmWidth, info.bmHeight);
    if w <= 0 || h <= 0 {
        return None;
    }
    let mut header = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut px = vec![0u8; (w * h * 4) as usize];
    let dc = GetDC(None);
    let lines = GetDIBits(dc, bitmap, 0, h as u32, Some(px.as_mut_ptr() as _), &mut header, DIB_RGB_COLORS);
    ReleaseDC(None, dc);
    if lines == 0 {
        return None;
    }
    let opaque = px.chunks_exact(4).all(|p| p[3] == 0);
    for p in px.chunks_exact_mut(4) {
        p.swap(0, 2);
        match p[3] {
            _ if opaque => p[3] = 255,
            0 | 255 => {}
            a => p[..3].iter_mut().for_each(|c| *c = (*c as u32 * 255 / a as u32).min(255) as u8),
        }
    }
    png(&px, w as u32, h as u32)
}

pub fn png(rgba: &[u8], w: u32, h: u32) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    image::write_buffer_with_format(
        &mut Cursor::new(&mut out),
        rgba,
        w,
        h,
        image::ExtendedColorType::Rgba8,
        image::ImageFormat::Png,
    )
    .ok()?;
    Some(out)
}

fn extract(parsing_name: &str, thumbnail: bool) -> Option<Vec<u8>> {
    com();
    unsafe {
        let factory: IShellItemImageFactory = SHCreateItemFromParsingName(&HSTRING::from(parsing_name), None).ok()?;
        let size = SIZE { cx: 64, cy: 64 };
        // Programs and plain files have no thumbnail.
        let get = || {
            let bitmap = if thumbnail { factory.GetImage(size, SIIGBF_RESIZETOFIT).ok() } else { None };
            bitmap.or_else(|| factory.GetImage(size, SIIGBF_ICONONLY).ok())
        };
        // Can fail while the shell is still loading the icon.
        let bitmap = (0..5).find_map(|i| {
            std::thread::sleep(std::time::Duration::from_millis(i * 40));
            get()
        })?;
        let out = bitmap_png(bitmap);
        let _ = DeleteObject(bitmap.into());
        out
    }
}

/// Only app icons are cached, thumbnails change with the file.
pub fn icon(store: &Store, kind: &str, id: &str) -> Option<Vec<u8>> {
    if kind == "file" {
        return extract(id, true);
    }
    let mut hash = DefaultHasher::new();
    id.hash(&mut hash);
    let cached = store.data.join("icons").join(format!("{:016x}.png", hash.finish()));
    if let Ok(bytes) = fs::read(&cached) {
        return Some(bytes);
    }
    let bytes = extract(&format!("shell:AppsFolder\\{id}"), false)?;
    let _ = fs::write(cached, &bytes);
    Some(bytes)
}

#[tauri::command(async)]
pub fn icons_reset(store: State<Store>) -> Result<(), String> {
    for entry in fs::read_dir(store.data.join("icons")).map_err(|e| e.to_string())?.flatten() {
        let _ = fs::remove_file(entry.path());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn app(id: &str, name: &str, path: Option<&str>) -> App {
        App { id: id.into(), name: name.into(), path: path.map(Into::into) }
    }

    #[test]
    fn hides_start_menu_junk() {
        assert!(worth_listing(&app("Microsoft.WindowsCalculator_8wekyb3d8bbwe!App", "Calculator", None)));
        assert!(worth_listing(&app("x", "Paint", Some("C:\\p\\mspaint.exe"))));
        assert!(!worth_listing(&app("x", "Read me", Some("C:\\p\\README.txt"))));
        assert!(!worth_listing(&app("x", "Uninstall Foo", Some("C:\\p\\unins000.exe"))));
        assert!(!worth_listing(&app("https://example.com", "Website", None)));
    }
}
