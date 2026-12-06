// Pelės ir klaviatūros veiksmų vykdymas host kompiuteryje
const os = require('os');
// Senesni Mac (iki macOS 13, Darwin < 23): nut-js modulis jiems nesukompiliuotas
if (process.platform === 'darwin' && parseInt(os.release(), 10) < 23) {
  module.exports = require('./input-mac-legacy');
  return;
}
const { mouse, keyboard, screen, Key, Button, Point } = require('@nut-tree-fork/nut-js');

mouse.config.autoDelayMs = 0;
mouse.config.mouseSpeed = 100000;
keyboard.config.autoDelayMs = 0;

// KeyboardEvent.code -> nut-js Key
const CODE_MAP = {
  Escape: 'Escape', Backquote: 'Grave', Minus: 'Minus', Equal: 'Equal', Backspace: 'Backspace',
  Tab: 'Tab', BracketLeft: 'LeftBracket', BracketRight: 'RightBracket', Backslash: 'Backslash',
  CapsLock: 'CapsLock', Semicolon: 'Semicolon', Quote: 'Quote', Enter: 'Enter',
  ShiftLeft: 'LeftShift', ShiftRight: 'RightShift', Comma: 'Comma', Period: 'Period', Slash: 'Slash',
  ControlLeft: 'LeftControl', ControlRight: 'RightControl', AltLeft: 'LeftAlt', AltRight: 'RightAlt',
  MetaLeft: 'LeftSuper', MetaRight: 'RightSuper', Space: 'Space', ContextMenu: 'Menu',
  Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  PrintScreen: 'Print', ScrollLock: 'ScrollLock', Pause: 'Pause', NumLock: 'NumLock',
  NumpadDivide: 'Divide', NumpadMultiply: 'Multiply', NumpadSubtract: 'Subtract', NumpadAdd: 'Add',
  NumpadEnter: 'Enter', NumpadDecimal: 'Decimal', NumpadEqual: 'NumPadEqual', IntlBackslash: 'Backslash',
  AudioVolumeMute: 'AudioMute', AudioVolumeDown: 'AudioVolDown', AudioVolumeUp: 'AudioVolUp',
  MediaPlayPause: 'AudioPlay', MediaTrackNext: 'AudioNext', MediaTrackPrevious: 'AudioPrev',
};
for (let i = 0; i <= 9; i++) { CODE_MAP['Digit' + i] = 'Num' + i; CODE_MAP['Numpad' + i] = 'NumPad' + i; }
for (let i = 1; i <= 24; i++) CODE_MAP['F' + i] = 'F' + i;
for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') CODE_MAP['Key' + c] = c;

const BUTTONS = { left: Button.LEFT, right: Button.RIGHT, middle: Button.MIDDLE };

let size = null;
const pressedKeys = new Set();
const pressedButtons = new Set();
let queue = Promise.resolve();

async function screenSize() {
  if (!size) size = { w: await screen.width(), h: await screen.height() };
  return size;
}

function mapKey(code, viewerPlatform) {
  let name = CODE_MAP[code];
  if (!name) return null;
  // Mac'o Cmd valdant Windows/Linux kompiuterį veikia kaip Ctrl (Cmd+C = kopijuoti)
  if (viewerPlatform === 'darwin' && process.platform !== 'darwin') {
    if (name === 'LeftSuper') name = 'LeftControl';
    if (name === 'RightSuper') name = 'RightControl';
  }
  // Windows/Linux Ctrl valdant Mac'ą veikia kaip Cmd
  if (viewerPlatform !== 'darwin' && process.platform === 'darwin') {
    if (name === 'LeftControl') name = 'LeftSuper';
    if (name === 'RightControl') name = 'RightSuper';
  }
  return Key[name] !== undefined ? Key[name] : null;
}

async function run(ev) {
  switch (ev.t) {
    case 'm': { // judesys, x/y 0..1
      const s = await screenSize();
      const x = Math.max(0, Math.min(s.w - 1, Math.round(ev.x * s.w)));
      const y = Math.max(0, Math.min(s.h - 1, Math.round(ev.y * s.h)));
      await mouse.setPosition(new Point(x, y));
      break;
    }
    case 'd': case 'u': { // pelės mygtukas
      const b = BUTTONS[ev.b];
      if (b === undefined) return;
      if (ev.t === 'd') { await mouse.pressButton(b); pressedButtons.add(b); }
      else { await mouse.releaseButton(b); pressedButtons.delete(b); }
      break;
    }
    case 'w': { // ratukas
      const steps = Math.max(1, Math.min(15, Math.round(Math.abs(ev.dy) / 40)));
      if (ev.dy > 0) await mouse.scrollDown(steps); else if (ev.dy < 0) await mouse.scrollUp(steps);
      if (ev.dx > 0) await mouse.scrollRight(steps); else if (ev.dx < 0) await mouse.scrollLeft(steps);
      break;
    }
    case 'kd': case 'ku': { // klavišas
      const k = mapKey(ev.code, ev.p);
      if (k === null) return;
      if (ev.t === 'kd') { await keyboard.pressKey(k); pressedKeys.add(k); }
      else { await keyboard.releaseKey(k); pressedKeys.delete(k); }
      break;
    }
    case 'release': // atsijungus — atleisti viską, kad neliktų „užstrigusių“ klavišų
      for (const k of pressedKeys) await keyboard.releaseKey(k).catch(() => {});
      for (const b of pressedButtons) await mouse.releaseButton(b).catch(() => {});
      pressedKeys.clear(); pressedButtons.clear();
      break;
    case 'reset-size':
      size = null;
      break;
    default:
  }
}

// Veiksmai vykdomi griežta eile, kad paspaudimai nesusimaišytų
function handle(ev) {
  if (!ev || typeof ev.t !== 'string') return Promise.resolve(false);
  queue = queue.then(() => run(ev)).then(() => true, (err) => { console.error('input', ev.t, err && err.message); return false; });
  return queue;
}

module.exports = { handle, mapKey };
