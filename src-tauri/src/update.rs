//! New versions go in while nobody is at the PC.

use std::{
    sync::atomic::Ordering,
    thread,
    time::{Duration, Instant},
};

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Result, Update, UpdaterExt};
use windows::Win32::{
    System::SystemInformation::GetTickCount,
    UI::{
        Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO},
        Shell::{SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN},
    },
};

use crate::store::{self, Store};

/// Passed by the installer when it starts the new version.
pub const UPDATED: &str = "--updated";

const IDLE: Duration = Duration::from_secs(5 * 60);
const EVERY: Duration = Duration::from_secs(6 * 60 * 60);

/// No keys or mouse for a while, nothing in full screen, no timer that a restart would lose.
fn away(app: &AppHandle) -> bool {
    let mut last = LASTINPUTINFO { cbSize: size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    let idle = unsafe { GetLastInputInfo(&mut last).as_bool().then(|| GetTickCount().wrapping_sub(last.dwTime)) };
    let full = [QUNS_BUSY, QUNS_RUNNING_D3D_FULL_SCREEN, QUNS_PRESENTATION_MODE];
    idle.is_some_and(|ms| u128::from(ms) >= IDLE.as_millis())
        && !unsafe { SHQueryUserNotificationState() }.is_ok_and(|state| full.contains(&state))
        && app.state::<crate::Shell>().timers.load(Ordering::Relaxed) == 0
        && !crate::main_window(app).is_visible().unwrap_or(true)
}

async fn fetch(app: &AppHandle) -> Result<Option<(Update, Vec<u8>)>> {
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(600))
        // The plugin would pass on today's arguments, which may not have --quiet.
        .restart_after_install(false)
        .installer_args(["/R", "/ARGS", crate::QUIET, UPDATED])
        .build()?;
    let Some(update) = updater.check().await? else { return Ok(None) };
    let setup = update.download(|_, _| {}, || {}).await?;
    Ok(Some((update, setup)))
}

pub fn watch(app: AppHandle) {
    // A build that was never installed stays as it is.
    if !std::env::current_exe().is_ok_and(|exe| exe.with_file_name("uninstall.exe").exists()) {
        return;
    }
    thread::spawn(move || {
        let failed = |e| drop(store::log(app.state(), format!("Update: {e}")));
        let mut next = Instant::now();
        let mut ready = None;
        loop {
            thread::sleep(Duration::from_secs(60));
            if !app.state::<Store>().flag("/general/update") || !away(&app) {
                continue;
            }
            if ready.is_none() && Instant::now() >= next {
                next = Instant::now() + EVERY;
                ready = tauri::async_runtime::block_on(fetch(&app)).unwrap_or_else(|e| {
                    failed(e);
                    None
                });
            }
            // The download may have taken long enough for someone to come back.
            if ready.is_some() && away(&app) {
                let (update, setup) = ready.take().unwrap();
                // Ends this process unless something is wrong.
                let _ = update.install(setup).map_err(failed);
            }
        }
    });
}
