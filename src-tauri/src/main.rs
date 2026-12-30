#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod apps;
mod clips;
mod desk;
mod files;
mod keys;
mod pictures;
mod store;
mod update;

use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Mutex, Once,
    },
    time::{Duration, Instant},
};

use percent_encoding::percent_decode_str;
use serde_json::{json, Value};
use tauri::{
    http::{header, Response},
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow, WindowEvent,
};
use tauri_plugin_notification::NotificationExt;
use webview2_com::{Microsoft::Web::WebView2::Win32::*, ProcessFailedEventHandler};
use windows::{
    core::{w, Interface, HSTRING},
    Win32::System::{
        Recovery::{RegisterApplicationRestart, RESTART_NO_PATCH, RESTART_NO_REBOOT},
        Registry::{RegDeleteKeyValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ},
    },
};

use store::Store;

/// Passed when Windows starts Alula at sign-in.
const QUIET: &str = "--quiet";

#[derive(Default)]
struct Shell {
    backdrop: Mutex<Vec<u8>>,
    rates: Mutex<HashMap<String, f64>>,
    /// What the page asked for, before fitting it to the monitor.
    size: Mutex<(f64, f64)>,
    timers: AtomicUsize,
}

fn main_window(app: &AppHandle) -> WebviewWindow {
    app.get_webview_window("main").expect("main window")
}

/// Share of the free space left of and above the window.
fn spot(place: &Value) -> (f64, f64) {
    let part = |i: usize| place.get(i).and_then(Value::as_f64).unwrap_or(0.5).clamp(0.0, 1.0);
    match place.as_str() {
        _ if place.is_array() => (part(0), part(1)),
        Some("center") => (0.5, 0.5),
        Some("top") => (0.5, 0.0),
        _ => (0.5, 0.3),
    }
}

/// If it's already open the page decides what to do.
fn summon(app: &AppHandle, view: &str) {
    let window = main_window(app);
    desk::remember_foreground();
    if window.is_visible().unwrap_or(false) {
        // It may be on its way out after losing focus.
        let _ = window.set_focus();
        let _ = window.emit("summon", view);
        return;
    }
    let store = app.state::<Store>();
    let nth = |n: u64| Some(*app.available_monitors().ok()?.get(n.checked_sub(1)? as usize)?.position());
    let screen = match store.get("/look/monitor") {
        Value::Number(n) => desk::screen("", n.as_u64().and_then(nth).map(|at| (at.x, at.y))),
        which => desk::screen(which.as_str().unwrap_or(""), None),
    };
    let shot = match store.get("/look/glass").as_f64() {
        Some(glass) if glass > 0.0 => desk::capture(screen.full).unwrap_or_default(),
        _ => Vec::new(),
    };
    let glass = !shot.is_empty();
    *app.state::<Shell>().backdrop.lock().unwrap() = shot;

    // Move first, the target monitor's scaling only applies after that.
    let work = screen.work;
    let _ = window.set_position(PhysicalPosition::new(work.left, work.top));
    let scale = window.scale_factor().unwrap_or(1.0);
    let (width, height) = *app.state::<Shell>().size.lock().unwrap();
    let size = PhysicalSize::new(
        ((width * scale) as i32).min(work.right - work.left),
        ((height * scale) as i32).min(work.bottom - work.top),
    );
    let _ = window.set_size(size);
    let (free_x, free_y) = (work.right - work.left - size.width, work.bottom - work.top - size.height);
    let (across, down) = spot(&store.get("/look/place"));
    let part = |free: i32, share: f64| (free.max(0) as f64 * share) as i32;
    let at = PhysicalPosition::new(work.left + part(free_x, across), work.top + part(free_y, down));
    let _ = window.set_position(at);
    relax(&window, false);
    let _ = window.show();
    let _ = window.set_focus();
    let full = screen.full;
    let _ = window.emit(
        "open",
        json!({
            "view": view, "glass": glass,
            "x": at.x - full.left, "y": at.y - full.top,
            "width": full.right - full.left, "height": full.bottom - full.top,
        }),
    );
    files::refresh(app, false);
}

/// Lets go of caches while hidden. Scripts keep running.
fn relax(window: &WebviewWindow, on: bool) {
    let level = if on { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL };
    let _ = window.with_webview(move |view| unsafe {
        if let Ok(view) = view.controller().CoreWebView2().and_then(|v| v.cast::<ICoreWebView2_19>()) {
            let _ = view.SetMemoryUsageTargetLevel(level);
        }
    });
}

/// Without this a crash of the page leaves an empty window until the next start.
fn recover(app: &AppHandle) {
    let window = main_window(app);
    let app = app.clone();
    let _ = window.clone().with_webview(move |view| unsafe {
        let failed = ProcessFailedEventHandler::create(Box::new(move |view, args| {
            let (Some(view), Some(args)) = (view, args) else { return Ok(()) };
            let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
            args.ProcessFailedKind(&mut kind)?;
            match kind {
                COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED => app.request_restart(),
                COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED => {
                    let _ = window.hide();
                    view.Reload()?;
                }
                // The others come back by themselves.
                _ => {}
            }
            Ok(())
        }));
        if let Ok(view) = view.controller().CoreWebView2() {
            let _ = view.add_ProcessFailed(&failed, &mut 0);
        }
    });
}

/// Test runs leave it alone. Turning it off in Task Manager is stored elsewhere and still counts.
fn autostart(on: bool) {
    let Ok(exe) = std::env::current_exe() else { return };
    if cfg!(debug_assertions) || std::env::var_os("ALULA_HOME").is_some() {
        return;
    }
    let run = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
    let line = HSTRING::from(format!("\"{}\" {QUIET}", exe.display()));
    unsafe {
        let _ = if on {
            let bytes = (line.len() + 1) * 2;
            RegSetKeyValueW(HKEY_CURRENT_USER, run, w!("Alula"), REG_SZ.0, Some(line.as_ptr() as _), bytes as u32)
        } else {
            RegDeleteKeyValueW(HKEY_CURRENT_USER, run, w!("Alula"))
        };
    }
}

pub fn apply_settings(app: &AppHandle) {
    files::refresh(app, false);
    autostart(app.state::<Store>().flag("/general/autostart"));
    // Started by hand, so show something.
    static FIRST: Once = Once::new();
    FIRST.call_once(|| {
        if std::env::args().any(|a| a == QUIET) {
            relax(&main_window(app), true);
        } else {
            summon(app, "search");
        }
    });
}

#[tauri::command]
fn hide(window: WebviewWindow) {
    let _ = window.hide();
    relax(&window, true);
}

#[tauri::command(async)]
fn show(app: AppHandle, view: String) {
    summon(&app, &view);
}

#[tauri::command]
fn resize(window: WebviewWindow, shell: State<Shell>, width: f64, height: f64) {
    *shell.size.lock().unwrap() = (width, height);
    let _ = window.set_size(LogicalSize::new(width, height));
}

#[derive(serde::Serialize)]
struct Answer {
    text: String,
    trivial: bool,
}

struct Rates(HashMap<String, f64>);

impl fend_core::ExchangeRateFnV2 for Rates {
    fn relative_to_base_currency(
        &self,
        currency: &str,
        _: &fend_core::ExchangeRateFnV2Options,
    ) -> Result<f64, Box<dyn std::error::Error + Send + Sync>> {
        self.0.get(currency).copied().ok_or_else(|| "No exchange rate".into())
    }
}

struct Deadline(Instant);

impl fend_core::Interrupt for Deadline {
    fn should_interrupt(&self) -> bool {
        self.0.elapsed() > Duration::from_millis(120)
    }
}

fn evaluate(query: &str, rates: HashMap<String, f64>) -> Option<Answer> {
    let mut context = fend_core::Context::new();
    context.set_exchange_rate_handler_v2(Rates(rates));
    context.disable_rng();
    let result = fend_core::evaluate_with_interrupt(query, &mut context, &Deadline(Instant::now())).ok()?;
    let text = result.get_main_result().trim().to_string();
    let squash = |s: &str| s.chars().filter(|c| !c.is_whitespace()).collect::<String>().to_lowercase();
    let trivial = text.is_empty() || result.output_is_empty() || squash(&text) == squash(query);
    Some(Answer { text, trivial })
}

#[tauri::command(async)]
fn calc(shell: State<Shell>, query: String) -> Option<Answer> {
    let rates = shell.rates.lock().unwrap().clone();
    evaluate(&query, rates)
}

#[tauri::command]
fn set_rates(shell: State<Shell>, rates: HashMap<String, f64>) {
    *shell.rates.lock().unwrap() = rates;
}

// TODO: timers are lost on quit
#[tauri::command]
fn timer(app: AppHandle, seconds: u64, label: String) {
    std::thread::spawn(move || {
        let running = &app.state::<Shell>().timers;
        running.fetch_add(1, Ordering::Relaxed);
        std::thread::sleep(Duration::from_secs(seconds));
        running.fetch_sub(1, Ordering::Relaxed);
        let _ = app.notification().builder().title("Time's up").body(&label).show();
        let _ = app.emit("timer", label);
    });
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}

#[tauri::command]
fn inspect(window: WebviewWindow) {
    window.open_devtools();
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// res://<kind>/<id>
fn resource(app: &AppHandle, path: &str) -> Option<(Vec<u8>, &'static str)> {
    let path = percent_decode_str(path.trim_start_matches('/')).decode_utf8().ok()?;
    let (kind, id) = path.split_once('/')?;
    let store = app.state::<Store>();
    let day = "max-age=86400";
    Some(match kind {
        "app" => (apps::icon(&store, kind, id)?, day),
        "file" => (apps::icon(&store, kind, id)?, "max-age=300"),
        "clip" => (clips::image_bytes(&store, id)?, day),
        "image" => (std::fs::read(store.full(id)).ok()?, "no-cache"),
        "picture" => (pictures::copy(&store, id)?, "max-age=31536000, immutable"),
        "window" => (desk::snapshot(id.parse().ok()?)?, "no-store"),
        "backdrop" => (app.state::<Shell>().backdrop.lock().unwrap().clone(), "no-store"),
        _ => return None,
    })
}

fn mime(bytes: &[u8]) -> &'static str {
    match image::guess_format(bytes) {
        Ok(format) => format.to_mime_type(),
        _ if bytes.trim_ascii_start().starts_with(b"<") => "image/svg+xml",
        _ => "image/png",
    }
}

fn main() {
    tauri::Builder::default()
        // Raw input would switch off the hook in keys.rs while our own window has focus.
        .device_event_filter(tauri::DeviceEventFilter::Always)
        .plugin(tauri_plugin_single_instance::init(|app, _, _| summon(app, "search")))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .register_asynchronous_uri_scheme_protocol("res", |ctx, request, responder| {
            let app = ctx.app_handle().clone();
            std::thread::spawn(move || {
                let response = match resource(&app, request.uri().path()) {
                    Some((bytes, cache)) => Response::builder()
                        .header(header::CONTENT_TYPE, mime(&bytes))
                        .header(header::CACHE_CONTROL, cache)
                        .body(bytes),
                    None => Response::builder().status(404).body(Vec::new()),
                };
                responder.respond(response.expect("static headers"));
            });
        })
        .manage(Shell::default())
        .manage(files::Files::default())
        .manage(pictures::Pictures::default())
        .manage(clips::Recorder::default())
        .setup(|app| {
            let app = app.handle();
            let store = Store::open(app)?;
            let db = clips::open_db(&store.data.join("clips.db"))?;
            app.manage(store);
            app.manage(clips::Clips(Mutex::new(db)));
            store::watch(app.clone());
            clips::watch(app.clone());
            keys::watch(app.clone());
            pictures::watch(app.clone());
            update::watch(app.clone());
            if std::env::args().any(|a| a == update::UPDATED) {
                store::log(app.state(), format!("Updated to {}", app.package_info().version))?;
            }
            recover(app);
            if std::env::var_os("ALULA_HOME").is_none() {
                // Windows starts it again after a crash.
                let _ = unsafe { RegisterApplicationRestart(w!("--quiet"), RESTART_NO_PATCH | RESTART_NO_REBOOT) };
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Focused(false) => drop(window.emit("blur", ())),
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let _ = window.hide();
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            store::apply,
            store::code_list,
            store::config_dir,
            store::edit,
            store::log,
            store::folder_list,
            store::file_read,
            store::file_write,
            apps::apps_list,
            apps::open,
            apps::reveal,
            apps::icons_reset,
            clips::clips_record,
            clips::clips_search,
            clips::clip_text,
            clips::clip_update,
            clips::clip_pin,
            clips::clip_delete,
            clips::clips_clear,
            clips::clip_use,
            clips::copy_text,
            clips::copy_image,
            clips::clipboard_read,
            files::files_search,
            files::files_rescan,
            pictures::pictures_watch,
            pictures::pictures_list,
            pictures::wallpaper_set,
            desk::windows_list,
            desk::wallpaper,
            desk::window_focus,
            desk::window_close,
            desk::window_snap,
            desk::processes_list,
            desk::process_end,
            desk::system,
            desk::exec,
            desk::terminal,
            keys::keys_set,
            keys::keys_send,
            keys::keys_type,
            hide,
            show,
            resize,
            calc,
            set_rates,
            timer,
            notify,
            inspect,
            quit,
        ])
        .run(tauri::generate_context!())
        .expect("Alula could not start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn places_by_name_or_by_share() {
        assert_eq!(spot(&json!("center")), (0.5, 0.5));
        assert_eq!(spot(&json!("top")), (0.5, 0.0));
        assert_eq!(spot(&Value::Null), (0.5, 0.3));
        assert_eq!(spot(&json!([1, 0.25])), (1.0, 0.25));
        assert_eq!(spot(&json!([-3, "x"])), (0.0, 0.5));
    }

    #[test]
    fn calculates_units_and_currency() {
        let rates = HashMap::from([("USD".to_string(), 1.0), ("EUR".to_string(), 0.5)]);
        let text = |q: &str| evaluate(q, rates.clone()).unwrap().text;
        assert_eq!(text("2 + 2 * 3"), "8");
        assert_eq!(text("10 km to m"), "10000 m");
        assert!(text("10 USD to EUR").starts_with('5'));
        assert!(evaluate("42", HashMap::new()).unwrap().trivial);
        assert!(evaluate("spotify", HashMap::new()).is_none());
    }
}
