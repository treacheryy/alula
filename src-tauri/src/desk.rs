use std::{
    os::windows::process::CommandExt,
    process::Command,
    sync::atomic::{AtomicIsize, Ordering},
    time::Duration,
};

use serde::Serialize;
use sysinfo::{ProcessesToUpdate, System};
use tauri::{AppHandle, Manager};
use windows::{
    core::{w, BOOL, PWSTR},
    Win32::{
        Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT, WPARAM},
        Graphics::{
            Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS},
            Gdi::{
                CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, GetMonitorInfoW, MonitorFromPoint,
                MonitorFromWindow, ReleaseDC, SelectObject, SetStretchBltMode, StretchBlt, BITMAPINFO, BITMAPINFOHEADER,
                DIB_RGB_COLORS, HALFTONE, HDC, HMONITOR, MONITORINFO, MONITOR_DEFAULTTONEAREST, SRCCOPY,
            },
        },
        Storage::Xps::{PrintWindow, PRINT_WINDOW_FLAGS},
        System::{
            DataExchange::GetClipboardOwner,
            Power::SetSuspendState,
            Registry::{RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_DWORD, RRF_RT_REG_DWORD},
            Shutdown::LockWorkStation,
            Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION},
        },
        UI::{
            Input::KeyboardAndMouse::{
                SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, VIRTUAL_KEY,
                VK_CONTROL, VK_LWIN, VK_MEDIA_NEXT_TRACK, VK_MEDIA_PLAY_PAUSE, VK_MEDIA_PREV_TRACK, VK_MENU, VK_SHIFT, VK_V,
                VK_VOLUME_DOWN, VK_VOLUME_MUTE, VK_VOLUME_UP,
            },
            Shell::{SHEmptyRecycleBinW, SHERB_NOCONFIRMATION},
            WindowsAndMessaging::{
                EnumWindows, GetCursorPos, GetForegroundWindow, GetWindow, GetWindowLongPtrW, GetWindowRect, GetWindowTextW,
                GetWindowThreadProcessId, IsHungAppWindow, IsIconic, IsWindow, IsWindowVisible, IsZoomed, PostMessageW,
                SendMessageTimeoutW, SetForegroundWindow, SetWindowPos, ShowWindow, SystemParametersInfoW, GWL_EXSTYLE, GW_OWNER,
                HWND_BROADCAST, PW_RENDERFULLCONTENT, SC_MONITORPOWER, SMTO_ABORTIFHUNG, SPI_GETDESKWALLPAPER, SWP_NOACTIVATE,
                SWP_NOZORDER, SW_MAXIMIZE, SW_MINIMIZE, SW_RESTORE, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS, WM_CLOSE,
                WM_SETTINGCHANGE, WM_SYSCOMMAND, WS_EX_TOOLWINDOW,
            },
        },
    },
};

const NO_WINDOW: u32 = 0x0800_0000;
const NEW_CONSOLE: u32 = 0x0000_0010;

/// In front when the launcher opened.
static PREVIOUS: AtomicIsize = AtomicIsize::new(0);

fn hwnd(raw: isize) -> HWND {
    HWND(raw as _)
}

fn process_of(window: HWND) -> u32 {
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(window, Some(&mut pid)) };
    pid
}

fn process_path(pid: u32) -> String {
    unsafe {
        let Ok(process) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else { return String::new() };
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len).is_ok();
        let _ = CloseHandle(process);
        if ok {
            String::from_utf16_lossy(&buf[..len as usize])
        } else {
            String::new()
        }
    }
}

pub fn clipboard_source() -> String {
    unsafe {
        let owner = GetClipboardOwner().ok().map(process_of).filter(|pid| *pid != 0);
        process_path(owner.unwrap_or_else(|| process_of(GetForegroundWindow())))
    }
}

/// Start and the Windows search share a window.
pub fn is_start(window: HWND) -> bool {
    let path = process_path(process_of(window));
    ["\\SearchHost.exe", "\\StartMenuExperienceHost.exe"].iter().any(|name| path.ends_with(name))
}

pub fn remember(window: HWND) {
    if process_of(window) != std::process::id() && !is_start(window) {
        PREVIOUS.store(window.0 as isize, Ordering::Relaxed);
    }
}

pub fn remember_foreground() {
    remember(unsafe { GetForegroundWindow() });
}

fn key(vk: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: vk, dwFlags: flags, ..Default::default() } } }
}

fn send(keys: &[INPUT]) {
    unsafe { SendInput(keys, size_of::<INPUT>() as i32) };
}

fn tap(vk: VIRTUAL_KEY) {
    send(&[key(vk, KEYBD_EVENT_FLAGS(0)), key(vk, KEYEVENTF_KEYUP)]);
}

pub fn paste() -> Result<(), String> {
    let target = hwnd(PREVIOUS.load(Ordering::Relaxed));
    unsafe {
        if target.is_invalid() || !IsWindow(Some(target)).as_bool() {
            return Err("Copied. There is no window to paste into".into());
        }
        let _ = SetForegroundWindow(target);
        for _ in 0..40 {
            if GetForegroundWindow() == target {
                // The shortcut's modifiers may still be held down.
                let up = KEYEVENTF_KEYUP;
                send(&[key(VK_SHIFT, up), key(VK_MENU, up), key(VK_CONTROL, up), key(VK_LWIN, up)]);
                std::thread::sleep(Duration::from_millis(30));
                let down = KEYBD_EVENT_FLAGS(0);
                send(&[key(VK_CONTROL, down), key(VK_V, down), key(VK_V, up), key(VK_CONTROL, up)]);
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(10));
        }
    }
    Err("Copied. The previous window did not take focus".into())
}

#[derive(Serialize)]
pub struct Open {
    hwnd: isize,
    title: String,
    path: String,
    minimized: bool,
}

unsafe extern "system" fn collect(window: HWND, out: LPARAM) -> BOOL {
    let list = &mut *(out.0 as *mut Vec<Open>);
    let mut cloaked = 0u32;
    let _ = DwmGetWindowAttribute(window, DWMWA_CLOAKED, &mut cloaked as *mut _ as _, 4);
    let tool = GetWindowLongPtrW(window, GWL_EXSTYLE) as u32 & WS_EX_TOOLWINDOW.0 != 0;
    let owned = GetWindow(window, GW_OWNER).is_ok_and(|w| !w.is_invalid());
    if !IsWindowVisible(window).as_bool() || cloaked != 0 || tool || owned {
        return true.into();
    }
    let mut buf = [0u16; 512];
    let len = GetWindowTextW(window, &mut buf) as usize;
    let pid = process_of(window);
    if len > 0 && pid != std::process::id() {
        list.push(Open {
            hwnd: window.0 as isize,
            title: String::from_utf16_lossy(&buf[..len]),
            path: process_path(pid),
            minimized: IsIconic(window).as_bool(),
        });
    }
    true.into()
}

#[tauri::command(async)]
pub fn windows_list() -> Vec<Open> {
    let mut list: Vec<Open> = Vec::new();
    unsafe {
        let _ = EnumWindows(Some(collect), LPARAM(&mut list as *mut _ as isize));
    }
    list.retain(|w| w.title != "Program Manager");
    list
}

#[tauri::command(async)]
pub fn window_focus(hwnd: isize) {
    let window = self::hwnd(hwnd);
    unsafe {
        if IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }
        let _ = SetForegroundWindow(window);
    }
}

#[tauri::command(async)]
pub fn window_close(hwnd: isize) -> Result<(), String> {
    unsafe { PostMessageW(Some(self::hwnd(hwnd)), WM_CLOSE, WPARAM(0), LPARAM(0)) }.map_err(|e| e.message())
}

fn monitor_info(monitor: HMONITOR) -> MONITORINFO {
    let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    unsafe {
        let _ = GetMonitorInfoW(monitor, &mut info);
    }
    info
}

/// A name, or x, y, width and height as fractions of the work area.
fn zone(name: &str) -> Option<(f64, f64, f64, f64)> {
    let third = 1.0 / 3.0;
    Some(match name {
        "left" => (0.0, 0.0, 0.5, 1.0),
        "right" => (0.5, 0.0, 0.5, 1.0),
        "top" => (0.0, 0.0, 1.0, 0.5),
        "bottom" => (0.0, 0.5, 1.0, 0.5),
        "top-left" => (0.0, 0.0, 0.5, 0.5),
        "top-right" => (0.5, 0.0, 0.5, 0.5),
        "bottom-left" => (0.0, 0.5, 0.5, 0.5),
        "bottom-right" => (0.5, 0.5, 0.5, 0.5),
        "first-third" => (0.0, 0.0, third, 1.0),
        "middle-third" => (third, 0.0, third, 1.0),
        "last-third" => (2.0 * third, 0.0, third, 1.0),
        "center" => (0.15, 0.08, 0.7, 0.84),
        _ => {
            let n: Vec<f64> = name.split(',').map(|n| n.trim().parse().ok()).collect::<Option<_>>()?;
            let inside = n.len() == 4 && n.iter().all(|n| (0.0..=1.0).contains(n)) && n[2] > 0.0 && n[3] > 0.0;
            return inside.then(|| (n[0], n[1], n[2], n[3]));
        }
    })
}

fn place(area: RECT, zone: (f64, f64, f64, f64)) -> RECT {
    let (w, h) = ((area.right - area.left) as f64, (area.bottom - area.top) as f64);
    let left = area.left + (zone.0 * w).round() as i32;
    let top = area.top + (zone.1 * h).round() as i32;
    RECT {
        left,
        top,
        right: area.left + ((zone.0 + zone.2) * w).round() as i32,
        bottom: area.top + ((zone.1 + zone.3) * h).round() as i32,
    }
}

#[tauri::command(async)]
pub fn window_snap(to: String) -> Result<(), String> {
    let window = hwnd(PREVIOUS.load(Ordering::Relaxed));
    unsafe {
        if window.is_invalid() || !IsWindow(Some(window)).as_bool() {
            return Err("There is no window to move".into());
        }
        let _ = SetForegroundWindow(window);
        match to.as_str() {
            "maximize" => return Ok(ShowWindow(window, SW_MAXIMIZE)).map(|_| ()),
            "minimize" => return Ok(ShowWindow(window, SW_MINIMIZE)).map(|_| ()),
            _ => {}
        }
        let zone = zone(&to).ok_or("Unknown position")?;
        if IsZoomed(window).as_bool() || IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }
        let goal = place(monitor_info(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST)).rcWork, zone);
        // The invisible resize border has to hang outside the zone.
        let (mut outer, mut inner) = (RECT::default(), RECT::default());
        GetWindowRect(window, &mut outer).map_err(|e| e.message())?;
        if DwmGetWindowAttribute(window, DWMWA_EXTENDED_FRAME_BOUNDS, &mut inner as *mut _ as _, 16).is_err() {
            inner = outer;
        }
        let left = goal.left - (inner.left - outer.left);
        let top = goal.top - (inner.top - outer.top);
        let right = goal.right + (outer.right - inner.right);
        let bottom = goal.bottom + (outer.bottom - inner.bottom);
        SetWindowPos(window, None, left, top, right - left, bottom - top, SWP_NOZORDER | SWP_NOACTIVATE)
            .map_err(|_| "That window runs as administrator and can't be moved".into())
    }
}

#[derive(Serialize)]
pub struct Process {
    pid: u32,
    name: String,
    path: String,
    memory: u64,
}

#[tauri::command(async)]
pub fn processes_list() -> Result<Vec<Process>, String> {
    let mut system = System::new().map_err(|e| e.to_string())?;
    system.refresh_processes(ProcessesToUpdate::All, true);
    let mut list: Vec<Process> = system
        .processes()
        .iter()
        .filter(|(pid, p)| pid.as_u32() > 4 && p.memory() > 0)
        .map(|(pid, p)| Process {
            pid: pid.as_u32(),
            name: p.name().to_string_lossy().into_owned(),
            path: p.exe().map(|e| e.to_string_lossy().into_owned()).unwrap_or_default(),
            memory: p.memory(),
        })
        .collect();
    list.sort_by_key(|p| std::cmp::Reverse(p.memory));
    Ok(list)
}

#[tauri::command(async)]
pub fn process_end(pid: u32) -> Result<(), String> {
    let mut system = System::new().map_err(|e| e.to_string())?;
    let pid = sysinfo::Pid::from_u32(pid);
    system.refresh_processes(ProcessesToUpdate::Some(&[pid]), true);
    match system.process(pid) {
        Some(p) if p.kill() => Ok(()),
        Some(_) => Err("Windows refused to end that process".into()),
        None => Err("That process has already ended".into()),
    }
}

fn dark_mode_toggle() -> Result<(), String> {
    let key = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize");
    unsafe {
        let mut light = 1u32;
        let mut size = 4;
        let _ = RegGetValueW(
            HKEY_CURRENT_USER,
            key,
            w!("AppsUseLightTheme"),
            RRF_RT_REG_DWORD,
            None,
            Some(&mut light as *mut _ as _),
            Some(&mut size),
        );
        let next = u32::from(light == 0);
        for name in [w!("AppsUseLightTheme"), w!("SystemUsesLightTheme")] {
            RegSetKeyValueW(HKEY_CURRENT_USER, key, name, REG_DWORD.0, Some(&next as *const _ as _), 4)
                .ok()
                .map_err(|e| e.message())?;
        }
        let area = w!("ImmersiveColorSet");
        SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            WPARAM(0),
            LPARAM(area.as_ptr() as isize),
            SMTO_ABORTIFHUNG,
            200,
            None,
        );
    }
    Ok(())
}

fn shutdown(flag: &str) -> Result<(), String> {
    let mut command = Command::new("shutdown");
    command.arg(flag).creation_flags(NO_WINDOW);
    if flag != "/l" {
        command.args(["/t", "0"]);
    }
    command.spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn system(action: String) -> Result<(), String> {
    let failed = |e: windows::core::Error| e.message();
    unsafe {
        match action.as_str() {
            "lock" => LockWorkStation().map_err(failed)?,
            "sleep" => {
                SetSuspendState(false, false, false);
            }
            "restart" => shutdown("/r")?,
            "shutdown" => shutdown("/s")?,
            "signout" => shutdown("/l")?,
            "screen-off" => {
                PostMessageW(Some(HWND_BROADCAST), WM_SYSCOMMAND, WPARAM(SC_MONITORPOWER as usize), LPARAM(2)).map_err(failed)?
            }
            // Also fails when the bin is empty.
            "empty-bin" => {
                let _ = SHEmptyRecycleBinW(None, None, SHERB_NOCONFIRMATION);
            }
            "dark-mode" => dark_mode_toggle()?,
            "volume-up" => (0..5).for_each(|_| tap(VK_VOLUME_UP)),
            "volume-down" => (0..5).for_each(|_| tap(VK_VOLUME_DOWN)),
            "mute" => tap(VK_VOLUME_MUTE),
            "play" => tap(VK_MEDIA_PLAY_PAUSE),
            "next" => tap(VK_MEDIA_NEXT_TRACK),
            "previous" => tap(VK_MEDIA_PREV_TRACK),
            _ => return Err(format!("Unknown action {action}")),
        }
    }
    Ok(())
}

#[derive(Serialize)]
pub struct Output {
    code: Option<i32>,
    stdout: String,
    stderr: String,
}

#[tauri::command(async)]
pub fn exec(program: String, args: Vec<String>, cwd: Option<String>) -> Result<Output, String> {
    let mut command = Command::new(&program);
    command.args(args).creation_flags(NO_WINDOW);
    if let Some(dir) = cwd {
        command.current_dir(dir);
    }
    let out = command.output().map_err(|e| format!("{program}: {e}"))?;
    Ok(Output {
        code: out.status.code(),
        stdout: String::from_utf8_lossy(&out.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
    })
}

#[tauri::command(async)]
pub fn terminal(app: AppHandle, command: String) -> Result<(), String> {
    let shell = app.state::<crate::store::Store>().get("/general/shell");
    let shell = shell.as_str().unwrap_or("powershell");
    let mut process = Command::new(shell);
    if shell == "cmd" {
        process.raw_arg(format!("/k {command}"));
    } else {
        process.args(["-NoExit", "-Command", &command]);
    }
    if let Ok(home) = app.path().home_dir() {
        process.current_dir(home);
    }
    process.creation_flags(NEW_CONSOLE).spawn().map(|_| ()).map_err(|e| format!("{shell}: {e}"))
}

pub struct Screen {
    pub full: RECT,
    pub work: RECT,
}

/// `at` is a point on the wanted monitor. Without one it's the monitor with the cursor.
pub fn screen(which: &str, at: Option<(i32, i32)>) -> Screen {
    let info = unsafe {
        monitor_info(match (which, at) {
            (_, Some((x, y))) => MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONEAREST),
            // The primary monitor always starts at 0, 0.
            ("primary", _) => MonitorFromPoint(POINT::default(), MONITOR_DEFAULTTONEAREST),
            ("active", _) => MonitorFromWindow(GetForegroundWindow(), MONITOR_DEFAULTTONEAREST),
            _ => {
                let mut at = POINT::default();
                let _ = GetCursorPos(&mut at);
                MonitorFromPoint(at, MONITOR_DEFAULTTONEAREST)
            }
        })
    };
    Screen { full: info.rcMonitor, work: info.rcWork }
}

/// Returns RGBA.
fn drawn(w: i32, h: i32, draw: impl FnOnce(HDC) -> bool) -> Option<Vec<u8>> {
    if w <= 0 || h <= 0 {
        return None;
    }
    let info = BITMAPINFO {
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
    unsafe {
        let screen = GetDC(None);
        let dc = CreateCompatibleDC(Some(screen));
        let mut bits = std::ptr::null_mut();
        let mut out = None;
        if let Ok(bitmap) = CreateDIBSection(Some(dc), &info, DIB_RGB_COLORS, &mut bits, None, 0) {
            let old = SelectObject(dc, bitmap.into());
            if draw(dc) {
                let mut px = std::slice::from_raw_parts(bits as *const u8, w as usize * h as usize * 4).to_vec();
                for p in px.chunks_exact_mut(4) {
                    p.swap(0, 2);
                    p[3] = 255;
                }
                out = Some(px);
            }
            SelectObject(dc, old);
            let _ = DeleteObject(bitmap.into());
        }
        let _ = DeleteDC(dc);
        ReleaseDC(None, screen);
        out
    }
}

/// 1/8 scale screenshot for the glass blur.
pub fn capture(area: RECT) -> Option<Vec<u8>> {
    let (w, h) = (area.right - area.left, area.bottom - area.top);
    let (sw, sh) = (w / 8, h / 8);
    let px = drawn(sw, sh, |dc| unsafe {
        let screen = GetDC(None);
        SetStretchBltMode(dc, HALFTONE);
        let ok = StretchBlt(dc, 0, 0, sw, sh, Some(screen), area.left, area.top, w, h, SRCCOPY).as_bool();
        ReleaseDC(None, screen);
        ok
    })?;
    crate::apps::png(&px, sw as u32, sh as u32)
}

/// Works for covered windows too.
pub fn snapshot(raw: isize) -> Option<Vec<u8>> {
    let window = hwnd(raw);
    let (mut outer, mut inner) = (RECT::default(), RECT::default());
    unsafe {
        // PrintWindow blocks until the window answers.
        if IsIconic(window).as_bool() || IsHungAppWindow(window).as_bool() {
            return None;
        }
        GetWindowRect(window, &mut outer).ok()?;
        if DwmGetWindowAttribute(window, DWMWA_EXTENDED_FRAME_BOUNDS, &mut inner as *mut _ as _, 16).is_err() {
            inner = outer;
        }
    }
    let (w, h) = (outer.right - outer.left, outer.bottom - outer.top);
    let px = drawn(w, h, |dc| unsafe { PrintWindow(window, dc, PRINT_WINDOW_FLAGS(PW_RENDERFULLCONTENT)).as_bool() })?;
    let full = image::RgbaImage::from_raw(w as u32, h as u32, px)?;
    // Cut off the invisible border, it comes out black.
    let (x, y) = ((inner.left - outer.left).max(0) as u32, (inner.top - outer.top).max(0) as u32);
    let (iw, ih) = ((inner.right - inner.left).max(1) as u32, (inner.bottom - inner.top).max(1) as u32);
    let part = image::imageops::crop_imm(&full, x, y, iw, ih).to_image();
    let small = image::imageops::thumbnail(&part, 480, (480 * part.height() / part.width().max(1)).clamp(1, 960));
    crate::apps::png(&small, small.width(), small.height())
}

#[derive(Serialize)]
pub struct Wallpaper {
    stamp: u64,
    pixels: Vec<u32>,
}

/// None if it hasn't changed since `known`.
#[tauri::command(async)]
pub fn wallpaper(app: AppHandle, known: u64) -> Option<Wallpaper> {
    let mut path = [0u16; 260];
    unsafe {
        SystemParametersInfoW(
            SPI_GETDESKWALLPAPER,
            path.len() as u32,
            Some(path.as_mut_ptr() as _),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
        .ok()?;
    }
    // Empty for a plain colour.
    if path[0] == 0 {
        return None;
    }
    // Windows' copy of the current wallpaper, whatever format the original has.
    let file = app.path().config_dir().ok()?.join("Microsoft\\Windows\\Themes\\TranscodedWallpaper");
    let changed = file.metadata().ok()?.modified().ok()?;
    let stamp = changed.duration_since(std::time::UNIX_EPOCH).ok()?.as_secs();
    if stamp == known {
        return Some(Wallpaper { stamp, pixels: Vec::new() });
    }
    let small = image::load_from_memory(&std::fs::read(file).ok()?).ok()?.thumbnail(128, 128).to_rgb8();
    let pixels = small.pixels().map(|p| u32::from_be_bytes([0, p[0], p[1], p[2]])).collect();
    Some(Wallpaper { stamp, pixels })
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::{
        core::w,
        Win32::UI::WindowsAndMessaging::{
            CreateWindowExW, DestroyWindow, PeekMessageW, MSG, PM_REMOVE, WINDOW_EX_STYLE, WM_KEYDOWN, WS_POPUP, WS_VISIBLE,
        },
    };

    #[test]
    fn thirds_tile_without_gaps() {
        let area = RECT { left: 100, top: 0, right: 2020, bottom: 1040 };
        let at = |n| place(area, zone(n).unwrap());
        assert_eq!(at("first-third").left, 100);
        assert_eq!(at("first-third").right, at("middle-third").left);
        assert_eq!(at("middle-third").right, at("last-third").left);
        assert_eq!(at("last-third").right, 2020);
        assert_eq!(at("bottom-right"), RECT { left: 1060, top: 520, right: 2020, bottom: 1040 });
        assert_eq!(at("0, 0, .25, 1").right, 580);
        for bad in ["sideways", "0,0,1", "0,0,2,1", "0,0,0,1", "a,b,c,d"] {
            assert!(zone(bad).is_none(), "{bad}");
        }
    }

    /// Steals focus, so: cargo test -- --ignored
    #[test]
    #[ignore]
    fn paste_presses_ctrl_v_in_the_previous_window() {
        unsafe {
            let open = || {
                CreateWindowExW(
                    WINDOW_EX_STYLE(0),
                    w!("STATIC"),
                    w!("paste test"),
                    WS_POPUP | WS_VISIBLE,
                    0,
                    0,
                    90,
                    30,
                    None,
                    None,
                    None,
                    None,
                )
                .unwrap()
            };
            let (before, launcher) = (open(), open());
            // A process may take focus after sending input. A default INPUT is a mouse move by zero.
            send(&[INPUT::default()]);
            let _ = SetForegroundWindow(launcher);
            assert_eq!(GetForegroundWindow(), launcher, "this process may not take focus right now");
            PREVIOUS.store(before.0 as isize, Ordering::Relaxed);
            paste().unwrap();
            let mut keys = Vec::new();
            for _ in 0..50 {
                let mut msg = MSG::default();
                while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
                    if msg.message == WM_KEYDOWN {
                        keys.push((msg.hwnd, msg.wParam.0 as u16));
                    }
                }
                std::thread::sleep(Duration::from_millis(5));
            }
            for window in [before, launcher] {
                let _ = DestroyWindow(window);
            }
            assert_eq!(keys, [(before, VK_CONTROL.0), (before, VK_V.0)]);
        }
    }
}
