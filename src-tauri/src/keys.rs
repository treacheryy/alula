//! Global shortcuts and sent keys. RegisterHotKey comes first. What it refuses, like Win+V or a combination another
//! program has, goes through a low-level keyboard hook. The hook gets nothing while a window that runs as administrator
//! is in front, so Start still opens there. `front` catches that.

use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicU32, Ordering},
        mpsc, Mutex,
    },
    time::{Duration, Instant},
};

use tauri::{AppHandle, Emitter};
use windows::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    System::Threading::{GetCurrentThread, GetCurrentThreadId, SetThreadPriority, THREAD_PRIORITY_TIME_CRITICAL},
    UI::{
        Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK},
        Input::KeyboardAndMouse::{
            GetAsyncKeyState, MapVirtualKeyW, RegisterHotKey, SendInput, UnregisterHotKey, HOT_KEY_MODIFIERS, INPUT, INPUT_0,
            INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE,
            MAPVK_VK_TO_VSC, MOD_NOREPEAT, VIRTUAL_KEY,
        },
        WindowsAndMessaging::{
            CallNextHookEx, GetMessageW, PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, EVENT_SYSTEM_FOREGROUND,
            HHOOK, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL, WINEVENT_OUTOFCONTEXT, WM_APP, WM_HOTKEY, WM_KEYDOWN, WM_SYSKEYDOWN,
        },
    },
};

/// Same bits as MOD_* for RegisterHotKey.
const ALT: u8 = 1;
const CTRL: u8 = 2;
const SHIFT: u8 = 4;
const SUPER: u8 = 8;

/// dwExtraInfo of our own input, the hook lets it through.
const MARK: usize = 0x616c_756c;
/// A tap of the Win key.
const TAP: Combo = Combo { mods: SUPER, vk: 0 };
/// Unassigned key. Sent while Win or Alt is down so Start and menu bars stay closed.
const BLANK: u16 = 0xE8;
const RENEW: u32 = WM_APP + 1;

const MODIFIERS: [(u8, [u16; 2]); 4] = [(CTRL, [0xA2, 0xA3]), (ALT, [0xA4, 0xA5]), (SHIFT, [0xA0, 0xA1]), (SUPER, [0x5B, 0x5C])];

const NAMES: &[(&str, u16)] = &[
    ("Space", 0x20),
    ("Enter", 0x0D),
    ("Return", 0x0D),
    ("Tab", 0x09),
    ("Escape", 0x1B),
    ("Esc", 0x1B),
    ("Backspace", 0x08),
    ("Delete", 0x2E),
    ("Del", 0x2E),
    ("Insert", 0x2D),
    ("Home", 0x24),
    ("End", 0x23),
    ("PageUp", 0x21),
    ("PageDown", 0x22),
    ("Up", 0x26),
    ("Down", 0x28),
    ("Left", 0x25),
    ("Right", 0x27),
    ("ArrowUp", 0x26),
    ("ArrowDown", 0x28),
    ("ArrowLeft", 0x25),
    ("ArrowRight", 0x27),
    ("CapsLock", 0x14),
    ("NumLock", 0x90),
    ("ScrollLock", 0x91),
    ("PrintScreen", 0x2C),
    ("Pause", 0x13),
    ("Menu", 0x5D),
    ("Period", 0xBE),
    (".", 0xBE),
    ("Comma", 0xBC),
    (",", 0xBC),
    ("Slash", 0xBF),
    ("/", 0xBF),
    ("Semicolon", 0xBA),
    (";", 0xBA),
    ("Quote", 0xDE),
    ("'", 0xDE),
    ("BracketLeft", 0xDB),
    ("[", 0xDB),
    ("BracketRight", 0xDD),
    ("]", 0xDD),
    ("Backslash", 0xDC),
    ("\\", 0xDC),
    ("Backquote", 0xC0),
    ("`", 0xC0),
    ("Minus", 0xBD),
    ("-", 0xBD),
    ("Equal", 0xBB),
    ("=", 0xBB),
    ("NumAdd", 0x6B),
    ("NumSubtract", 0x6D),
    ("NumMultiply", 0x6A),
    ("NumDivide", 0x6F),
    ("NumDecimal", 0x6E),
    ("VolumeUp", 0xAF),
    ("VolumeDown", 0xAE),
    ("VolumeMute", 0xAD),
    ("MediaNext", 0xB0),
    ("MediaPrevious", 0xB1),
    ("MediaStop", 0xB2),
    ("MediaPlayPause", 0xB3),
    ("BrowserBack", 0xA6),
    ("BrowserForward", 0xA7),
    ("BrowserSearch", 0xAA),
    ("BrowserHome", 0xAC),
    ("LaunchMail", 0xB4),
    ("LaunchApp1", 0xB6),
    ("LaunchApp2", 0xB7),
];

/// `vk` is 0 for a tap of a modifier alone.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
struct Combo {
    mods: u8,
    vk: u16,
}

fn key_code(name: &str) -> Option<u16> {
    let upper = name.to_ascii_uppercase();
    let one = |s: &str| s.len() == 1 && s.as_bytes()[0].is_ascii_alphanumeric();
    if one(&upper) {
        return Some(upper.as_bytes()[0] as u16);
    }
    if let Some(n) = upper.strip_prefix("NUM").and_then(|n| n.parse::<u16>().ok()).filter(|n| *n < 10) {
        return Some(0x60 + n);
    }
    if let Some(n) = upper.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()).filter(|n| (1..=24).contains(n)) {
        return Some(0x6F + n);
    }
    NAMES.iter().find(|(n, _)| n.eq_ignore_ascii_case(name)).map(|(_, vk)| *vk)
}

fn parse(text: &str) -> Option<Combo> {
    let mut combo = Combo { mods: 0, vk: 0 };
    let parts: Vec<&str> = text.split('+').map(str::trim).collect();
    for (i, part) in parts.iter().enumerate() {
        match part.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => combo.mods |= CTRL,
            "alt" => combo.mods |= ALT,
            "shift" => combo.mods |= SHIFT,
            "super" | "win" | "windows" | "meta" => combo.mods |= SUPER,
            _ if i == parts.len() - 1 => combo.vk = key_code(part)?,
            _ => return None,
        }
    }
    // Two modifiers without a key can't be a shortcut.
    (combo.vk != 0 || combo.mods.count_ones() == 1).then_some(combo)
}

fn modifier(vk: u16) -> u8 {
    MODIFIERS.iter().find(|(_, keys)| keys.contains(&vk)).map_or(0, |(bit, _)| *bit)
}

fn is_down(vk: u16) -> bool {
    unsafe { GetAsyncKeyState(vk as i32) < 0 }
}

fn held() -> u8 {
    MODIFIERS.iter().filter(|(_, keys)| keys.iter().any(|k| is_down(*k))).map(|(bit, _)| bit).sum()
}

struct Bind {
    keys: String,
    action: String,
}

#[derive(Default)]
struct Table {
    wanted: Vec<(Combo, Bind)>,
    /// Index into `wanted` for what RegisterHotKey refused.
    hooked: HashMap<Combo, usize>,
    /// Swallowed key, until it's released.
    down: Option<u16>,
    /// Modifier held with nothing else pressed yet.
    alone: Option<(u8, Instant)>,
}

static TABLE: Mutex<Option<Table>> = Mutex::new(None);
static THREAD: AtomicU32 = AtomicU32::new(0);
static FIRED: Mutex<Option<mpsc::Sender<usize>>> = Mutex::new(None);

fn table<T>(work: impl FnOnce(&mut Table) -> T) -> T {
    work(TABLE.lock().unwrap().get_or_insert_default())
}

fn fire(at: usize) {
    if let Some(tx) = FIRED.lock().unwrap().as_ref() {
        let _ = tx.send(at);
    }
}

#[derive(Default, Debug, PartialEq)]
struct Verdict {
    swallow: bool,
    /// Send BLANK so Windows doesn't see a lone Win or Alt.
    blank: bool,
    fire: Option<usize>,
}

impl Table {
    fn judge(&mut self, vk: u16, down: bool, mods: u8) -> Verdict {
        let bit = modifier(vk);
        if bit != 0 {
            if down {
                let repeat = self.alone.is_some_and(|(b, _)| b == bit);
                if !repeat {
                    self.alone = (mods & !bit == 0).then(|| (bit, Instant::now()));
                }
                return Verdict::default();
            }
            // Never a bare release of Win if its tap is ours, whatever came before it.
            let ours = bit == SUPER && self.hooked.contains_key(&TAP);
            let Some((_, since)) = self.alone.take().filter(|(b, _)| *b == bit) else {
                return Verdict { swallow: ours, blank: ours, fire: None };
            };
            // Shift or Ctrl held longer usually belongs to a mouse click.
            if bit != SUPER && since.elapsed() > Duration::from_millis(400) {
                return Verdict::default();
            }
            let fire = self.hooked.get(&Combo { mods: bit, vk: 0 }).copied();
            return Verdict { swallow: fire.is_some(), blank: fire.is_some(), fire };
        }
        if !down {
            let ours = self.down == Some(vk);
            if ours {
                self.down = None;
            }
            return Verdict { swallow: ours, ..Default::default() };
        }
        self.alone = None;
        let blank = mods & (SUPER | ALT) != 0;
        let repeat = self.down == Some(vk);
        match self.hooked.get(&Combo { mods, vk }).copied() {
            Some(at) => {
                self.down = Some(vk);
                // send: repeats like the real key would.
                let again = !repeat || self.wanted[at].1.action.starts_with("send:");
                Verdict { swallow: true, blank, fire: again.then_some(at) }
            }
            None => Verdict { swallow: repeat, ..Default::default() },
        }
    }
}

unsafe extern "system" fn hook(code: i32, kind: WPARAM, data: LPARAM) -> LRESULT {
    let info = &*(data.0 as *const KBDLLHOOKSTRUCT);
    if code == 0 && info.dwExtraInfo != MARK {
        let vk = info.vkCode as u16;
        let down = matches!(kind.0 as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
        let verdict = table(|t| t.judge(vk, down, held()));
        if verdict.blank {
            let mut keys = vec![event(BLANK, true), event(BLANK, false)];
            // We swallowed the release, so send it after the blank key.
            if modifier(vk) != 0 {
                keys.push(event(vk, false));
            }
            post(&keys);
        }
        if let Some(at) = verdict.fire {
            fire(at);
        }
        if verdict.swallow {
            return LRESULT(1);
        }
    }
    CallNextHookEx(None, code, kind, data)
}

/// Start came up although its key is ours, so go in front of it. Ctrl+Esc and Win+S still get there.
unsafe extern "system" fn front(_: HWINEVENTHOOK, _: u32, window: HWND, _: i32, _: i32, _: u32, _: u32) {
    let _ = PostThreadMessageW(GetCurrentThreadId(), RENEW, WPARAM(0), LPARAM(0));
    if !crate::desk::is_start(window) {
        crate::desk::remember(window);
    } else if held() & (CTRL | SUPER) == 0 {
        if let Some(at) = table(|t| t.hooked.get(&TAP).copied()) {
            fire(at);
        }
    }
}

/// Watches which window is in front while there is a hook.
fn guard(now: &mut Option<HWINEVENTHOOK>) {
    let need = table(|t| !t.hooked.is_empty());
    unsafe {
        if need && now.is_none() {
            let event = EVENT_SYSTEM_FOREGROUND;
            *now =
                Some(SetWinEventHook(event, event, None, Some(front), 0, 0, WINEVENT_OUTOFCONTEXT)).filter(|h| !h.is_invalid());
        } else if !need {
            if let Some(old) = now.take() {
                let _ = UnhookWinEvent(old);
            }
        }
    }
}

fn arrange(registered: &mut usize, hook_now: &mut Option<HHOOK>) {
    unsafe {
        for id in 0..*registered {
            let _ = UnregisterHotKey(None, id as i32 + 1);
        }
        table(|t| {
            *registered = t.wanted.len();
            t.hooked = t
                .wanted
                .iter()
                .enumerate()
                .filter(|(i, (combo, bind))| {
                    // Some Win combinations register fine and Windows still acts on them.
                    let plain = combo.vk != 0 && combo.mods & SUPER == 0;
                    let repeat = if bind.action.starts_with("send:") { 0 } else { MOD_NOREPEAT.0 };
                    let mods = HOT_KEY_MODIFIERS(combo.mods as u32 | repeat);
                    !(plain && RegisterHotKey(None, *i as i32 + 1, mods, combo.vk as u32).is_ok())
                })
                .map(|(i, (combo, _))| (*combo, i))
                .collect();
        });
    }
    renew(hook_now);
}

/// Windows asks the newest hook first, and drops one that was late too often.
fn renew(now: &mut Option<HHOOK>) {
    unsafe {
        if let Some(old) = now.take() {
            let _ = UnhookWindowsHookEx(old);
        }
        if table(|t| !t.hooked.is_empty()) {
            *now = SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook), None, 0).ok();
        }
    }
}

fn rearrange() {
    unsafe {
        let _ = PostThreadMessageW(THREAD.load(Ordering::Acquire), WM_APP, WPARAM(0), LPARAM(0));
    }
}

pub fn watch(app: AppHandle) {
    let (tx, rx) = mpsc::channel();
    *FIRED.lock().unwrap() = Some(tx);
    std::thread::spawn(move || unsafe {
        let mut msg = MSG::default();
        let (mut registered, mut hook_now, mut guard_now) = (0, None, None);
        // Windows drops a hook that answers late.
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);
        THREAD.store(GetCurrentThreadId(), Ordering::Release);
        arrange(&mut registered, &mut hook_now);
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            match msg.message {
                WM_APP => {
                    arrange(&mut registered, &mut hook_now);
                    guard(&mut guard_now);
                }
                RENEW => renew(&mut hook_now),
                WM_HOTKEY => fire(msg.wParam.0 - 1),
                _ => {}
            }
        }
    });
    std::thread::spawn(move || {
        while let Ok(at) = rx.recv() {
            let Some((keys, action)) = table(|t| t.wanted.get(at).map(|(_, b)| (b.keys.clone(), b.action.clone()))) else {
                continue;
            };
            match action.split_once(':') {
                Some(("send", keys)) => drop(send(keys)),
                Some(("type", text)) => type_text(text),
                Some(("show", view)) => crate::summon(&app, view),
                _ if action.is_empty() => {}
                _ => {
                    crate::desk::remember_foreground();
                    let _ = app.emit_to("main", "hotkey", keys);
                }
            }
        }
    });
}

/// Replaces all shortcuts. None gives one back to Windows. Returns the ones that didn't parse.
#[tauri::command(async)]
pub fn keys_set(binds: Vec<(String, Option<String>)>) -> Vec<String> {
    let mut bad = Vec::new();
    let mut wanted: Vec<(Combo, Bind)> = Vec::new();
    for (keys, action) in binds {
        let sends = action.as_ref().and_then(|a| a.strip_prefix("send:")).is_none_or(|s| sequence(s).is_ok());
        let Some(combo) = parse(&keys).filter(|_| sends) else {
            bad.push(keys);
            continue;
        };
        // Win+V and Super+V are the same, last one wins.
        wanted.retain(|(c, _)| *c != combo);
        if let Some(action) = action {
            wanted.push((combo, Bind { keys, action }));
        }
    }
    table(|t| t.wanted = wanted);
    rearrange();
    bad
}

fn input(vk: u16, scan: u16, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    let ki = KEYBDINPUT { wVk: VIRTUAL_KEY(vk), wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: MARK };
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki } }
}

fn event(vk: u16, down: bool) -> INPUT {
    let mut flags = if down { KEYBD_EVENT_FLAGS(0) } else { KEYEVENTF_KEYUP };
    // Arrows and the block above, Win, right-hand modifiers, media keys.
    if matches!(vk, 0x21..=0x28 | 0x2C..=0x2E | 0x5B..=0x5D | 0x6F | 0x90 | 0xA3 | 0xA5 | 0xA6..=0xB7) {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    input(vk, unsafe { MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) } as u16, flags)
}

fn post(keys: &[INPUT]) {
    unsafe { SendInput(keys, size_of::<INPUT>() as i32) };
}

fn sequence(keys: &str) -> Result<Vec<Combo>, String> {
    keys.split_whitespace().map(|k| parse(k).ok_or_else(|| format!("{k} is not a key"))).collect()
}

/// Works no matter which modifiers are held.
pub fn send(keys: &str) -> Result<(), String> {
    let combos = sequence(keys)?;
    let holding: Vec<u16> = MODIFIERS.iter().flat_map(|(_, k)| *k).filter(|k| is_down(*k)).collect();
    let blank = [event(BLANK, true), event(BLANK, false)];
    let mut out = Vec::new();
    if !holding.is_empty() {
        out.extend(blank);
        out.extend(holding.iter().map(|k| event(*k, false)));
    }
    for combo in combos {
        let mods: Vec<u16> = MODIFIERS.iter().filter(|(bit, _)| combo.mods & bit != 0).map(|(_, k)| k[0]).collect();
        out.extend(mods.iter().map(|k| event(*k, true)));
        if combo.vk != 0 {
            out.extend([event(combo.vk, true), event(combo.vk, false)]);
        }
        out.extend(mods.iter().rev().map(|k| event(*k, false)));
    }
    if !holding.is_empty() {
        out.extend(holding.iter().map(|k| event(*k, true)));
        out.extend(blank);
    }
    post(&out);
    Ok(())
}

fn type_text(text: &str) {
    let keys: Vec<INPUT> = text
        .encode_utf16()
        .flat_map(|unit| [input(0, unit, KEYEVENTF_UNICODE), input(0, unit, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)])
        .collect();
    post(&keys);
}

#[tauri::command(async)]
pub fn keys_send(keys: String) -> Result<(), String> {
    send(&keys)
}

#[tauri::command(async)]
pub fn keys_type(text: String) {
    type_text(&text);
}

#[cfg(test)]
mod tests {
    use super::*;

    const V: u16 = 0x56;
    const WIN: u16 = 0x5B;

    fn with(binds: &[(&str, &str)]) -> Table {
        let wanted: Vec<_> =
            binds.iter().map(|(k, a)| (parse(k).unwrap(), Bind { keys: k.to_string(), action: a.to_string() })).collect();
        let hooked = wanted.iter().enumerate().map(|(i, (c, _))| (*c, i)).collect();
        Table { wanted, hooked, ..Default::default() }
    }

    #[test]
    fn reads_combinations() {
        for (text, mods, vk) in [
            ("Super+V", SUPER, V),
            ("Ctrl+Alt+Shift+F13", CTRL | ALT | SHIFT, 0x7C),
            ("Super", SUPER, 0),
            ("CapsLock", 0, 0x14),
            ("Ctrl+Num5", CTRL, 0x65),
            ("win + .", SUPER, 0xBE),
        ] {
            assert_eq!(parse(text), Some(Combo { mods, vk }), "{text}");
        }
        for bad in ["", "Ctrl+Alt", "V+Ctrl", "Ctrl+Nope", "F25"] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }

    #[test]
    fn swallows_the_whole_press_and_fires_once() {
        let mut t = with(&[("Super+V", "show:clipboard")]);
        assert_eq!(t.judge(WIN, true, 0), Verdict::default());
        assert_eq!(t.judge(V, true, SUPER), Verdict { swallow: true, blank: true, fire: Some(0) });
        assert_eq!(t.judge(V, true, SUPER), Verdict { swallow: true, blank: true, fire: None });
        // Win may be let go first.
        assert_eq!(t.judge(WIN, false, SUPER), Verdict::default());
        assert!(t.judge(V, false, 0).swallow);
        assert_eq!(t.judge(V, true, 0), Verdict::default());
        assert_eq!(t.judge(V, false, 0), Verdict::default());
    }

    #[test]
    fn a_modifier_counts_only_by_itself() {
        let mut t = with(&[("Super", "show:search")]);
        t.judge(WIN, true, 0);
        assert_eq!(t.judge(WIN, false, SUPER).fire, Some(0));
        t.judge(WIN, true, 0);
        t.judge(V, true, SUPER);
        t.judge(V, false, SUPER);
        // Still not a bare release, or Start opens.
        assert_eq!(t.judge(WIN, false, SUPER), Verdict { swallow: true, blank: true, fire: None });
    }

    #[test]
    fn a_missed_release_does_not_break_the_tap() {
        let mut t = with(&[("Super+V", "show:clipboard"), ("Super", "show:search")]);
        t.judge(WIN, true, 0);
        t.judge(V, true, SUPER);
        t.judge(WIN, false, SUPER);
        // V was let go over a window that runs as administrator.
        t.judge(WIN, true, 0);
        assert_eq!(t.judge(WIN, false, SUPER).fire, Some(1));
    }

    #[test]
    fn sent_keys_repeat() {
        let mut t = with(&[("Alt+J", "send:Down")]);
        assert_eq!(t.judge(0x4A, true, ALT).fire, Some(0));
        assert_eq!(t.judge(0x4A, true, ALT).fire, Some(0));
    }
}
