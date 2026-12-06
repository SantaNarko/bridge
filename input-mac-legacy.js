// Senesniems Mac (macOS 10.13–13): valdymas per sistemos Python + Quartz
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// KeyboardEvent.code -> macOS virtual keycode
const MAC = {
  KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyH: 4, KeyG: 5, KeyZ: 6, KeyX: 7, KeyC: 8, KeyV: 9,
  IntlBackslash: 10, KeyB: 11, KeyQ: 12, KeyW: 13, KeyE: 14, KeyR: 15, KeyY: 16, KeyT: 17,
  Digit1: 18, Digit2: 19, Digit3: 20, Digit4: 21, Digit6: 22, Digit5: 23, Equal: 24, Digit9: 25,
  Digit7: 26, Minus: 27, Digit8: 28, Digit0: 29, BracketRight: 30, KeyO: 31, KeyU: 32,
  BracketLeft: 33, KeyI: 34, KeyP: 35, Enter: 36, KeyL: 37, KeyJ: 38, Quote: 39, KeyK: 40,
  Semicolon: 41, Backslash: 42, Comma: 43, Slash: 44, KeyN: 45, KeyM: 46, Period: 47, Tab: 48,
  Space: 49, Backquote: 50, Backspace: 51, Escape: 53, MetaRight: 54, MetaLeft: 55, ShiftLeft: 56,
  CapsLock: 57, AltLeft: 58, ControlLeft: 59, ShiftRight: 60, AltRight: 61, ControlRight: 62,
  F17: 64, NumpadDecimal: 65, NumpadMultiply: 67, NumpadAdd: 69, NumLock: 71, AudioVolumeUp: 72,
  AudioVolumeDown: 73, AudioVolumeMute: 74, NumpadDivide: 75, NumpadEnter: 76, NumpadSubtract: 78,
  F18: 79, F19: 80, NumpadEqual: 81, Numpad0: 82, Numpad1: 83, Numpad2: 84, Numpad3: 85,
  Numpad4: 86, Numpad5: 87, Numpad6: 88, Numpad7: 89, F20: 90, Numpad8: 91, Numpad9: 92,
  F5: 96, F6: 97, F7: 98, F3: 99, F8: 100, F9: 101, F11: 103, F13: 105, F16: 106, F14: 107,
  F10: 109, ContextMenu: 110, F12: 111, F15: 113, Insert: 114, Help: 114, Home: 115, PageUp: 116,
  Delete: 117, F4: 118, End: 119, F2: 120, PageDown: 121, F1: 122, ArrowLeft: 123,
  ArrowRight: 124, ArrowDown: 125, ArrowUp: 126,
};
const BTN = { left: 0, right: 1, middle: 2 };

let proc = null;
function helper() {
  if (proc && proc.exitCode === null && !proc.killed) return proc;
  let script = path.join(__dirname, 'mac_input.py');
  script = script.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
  const py = ['/usr/bin/python', '/usr/bin/python2.7'].find((p) => fs.existsSync(p)) || 'python';
  proc = spawn(py, [script], { stdio: ['pipe', 'ignore', 'pipe'] });
  proc.stderr.on('data', (d) => console.error('mac_input:', String(d).trim()));
  proc.on('error', (e) => { console.error('mac_input start:', e.message); proc = null; });
  proc.on('exit', () => { proc = null; });
  return proc;
}
function send(line) {
  const p = helper();
  if (p && p.stdin.writable) p.stdin.write(line + '\n');
}

function mapKey(code, viewerPlatform) {
  // When a Windows/Linux computer controls a Mac, Ctrl acts as Cmd (Ctrl+C = copy)
  if (viewerPlatform !== 'darwin') {
    if (code === 'ControlLeft') code = 'MetaLeft';
    else if (code === 'ControlRight') code = 'MetaRight';
    else if (code === 'MetaLeft') code = 'ControlLeft';
    else if (code === 'MetaRight') code = 'ControlRight';
  }
  return MAC[code] === undefined ? null : MAC[code];
}

function handle(ev) {
  if (!ev || typeof ev.t !== 'string') return Promise.resolve(false);
  switch (ev.t) {
    case 'm': send(`m ${(+ev.x).toFixed(5)} ${(+ev.y).toFixed(5)}`); break;
    case 'd': case 'u': if (BTN[ev.b] !== undefined) send(`${ev.t} ${BTN[ev.b]}`); break;
    case 'w': {
      const sy = Math.max(1, Math.min(15, Math.round(Math.abs(ev.dy || 0) / 40)));
      const sx = Math.max(1, Math.min(15, Math.round(Math.abs(ev.dx || 0) / 40)));
      send(`w ${Math.sign(ev.dy || 0) * sy} ${Math.sign(ev.dx || 0) * sx}`);
      break;
    }
    case 'kd': case 'ku': {
      const k = mapKey(ev.code, ev.p);
      if (k !== null) send(`k ${k} ${ev.t === 'kd' ? 1 : 0}`);
      break;
    }
    case 'release': send('r'); break;
    case 'reset-size': send('s'); break;
    default: return Promise.resolve(false);
  }
  return Promise.resolve(true);
}

module.exports = { handle, mapKey };
