# Bridge

**Share your screen and control your computer over the internet — from another computer.**

Bridge is a free, open-source remote desktop app for Windows and Mac. Install the same app on both computers: one shows an ID and a password, the other enters them and sees the screen, with full mouse and keyboard control.

<p align="center"><img src="docs/home.png" width="720" alt="Bridge home screen"></p>

## Download

Get the latest version from **[Releases](../../releases/latest)**:

| Computer | File |
|---|---|
| Windows 10 / 11 (installer) | `Bridge-Setup-x.y.z.exe` |
| Windows (portable, no install) | `Bridge-x.y.z-portable.exe` |
| Mac with Apple chip (M1–M4), macOS 10.15+ | `Bridge-x.y.z-mac-arm64.dmg` |
| Mac with Intel chip, macOS 10.15+ | `Bridge-x.y.z-mac-x64.dmg` |
| Older Intel Mac: macOS 10.13 High Sierra, 10.14 Mojave | `Bridge-x.y.z-mac-legacy-x64.dmg` |
| Linux (any distribution, X11) | `Bridge-x.y.z-linux-x64.AppImage` (make it executable, then run) |
| Linux (Ubuntu, Debian, Mint) | `Bridge-x.y.z-linux-amd64.deb` |

The app is in English, or in Lithuanian if your computer's language is Lithuanian.

## How to use

1. Open Bridge on **both** computers.
2. On the computer you want to control, note the **ID** (9 digits) and the **password**.
3. On the other computer, type them under **Connect to another computer** and press **Connect**.
4. You now see the remote screen. Use the mouse and keyboard as if you were sitting there. **Full screen** and **Disconnect** are at the top.

### While connected

- **💬 Chat** — send messages both ways. A small badge shows unread messages.
- **📁 Send files** — click the folder button, or just drag files onto the remote screen. Files arrive in `Downloads/Bridge` (up to 500 MB each).
- **📋 Clipboard** — send your clipboard to the other computer, or **📥 fetch** theirs, then paste as usual.
- **Picture quality** — choose *Speed*, *Balanced* or *Quality* in the top bar. Ping, frames per second and speed are shown next to it.
- **Address book** — recent computers are listed on the start screen. Tick **Remember the password on this computer** to connect later with one click (the password is encrypted by your system: Windows DPAPI / macOS Keychain).

The person being controlled sees the same chat, file and clipboard buttons. When they turn off mouse/keyboard control, Bridge also stops accepting files and clipboard from you.

**Unattended access:** turn on **Permanent password** and **Start with the computer**. Bridge then stays in the tray (Windows) / menu bar (Mac) and you can connect at any time.

## First launch

**Windows:** if you see "Windows protected your PC", choose **More info → Run anyway** (the app is not code-signed).

**Mac:** the app is not signed by Apple, so the first time right-click (or Ctrl-click) Bridge → **Open** → **Open**. To be controlled, allow Bridge in **System Settings → Privacy & Security**:
- **Screen Recording** (macOS 10.15 and newer) — to show the screen
- **Accessibility** — to move the mouse and type

Then quit and reopen Bridge.

## Security

- The picture and the input go **directly between the two computers** over WebRTC and are encrypted. The signalling server ([PeerJS](https://peerjs.com)) only helps the computers find each other.
- A new random password is created after every session. A permanent password is stored only as a SHA-256 hash.
- After 5 wrong passwords in a row, connections are blocked for 1 minute.
- You can turn off mouse/keyboard control at any time (view only) or disconnect the other person.

Only share your ID and password with people you trust.

## Build from source

Requires [Node.js](https://nodejs.org) 18+.

```bash
npm install
npm start                                 # run the app
npx electron-builder --win --x64          # Windows installer + portable .exe
npx electron-builder --mac                # Mac .dmg (on a Mac)
```

Releases are built automatically by GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) when a `v*` tag is pushed.

## How it works

- [Electron](https://www.electronjs.org) app; screen capture with `desktopCapturer`.
- [PeerJS](https://peerjs.com) / WebRTC for video and the data channel.
- Mouse and keyboard: [nut.js](https://github.com/nut-tree/nut.js). On older Macs (macOS 10.13–13) `mac_input.py` uses the built-in Python and Quartz instead.


## Windows installer

The Windows installer is made with [Nova Setup](https://github.com/Vakajank-cy/nova-setup). It needs no administrator rights, replaces an older Bridge installation, and adds Bridge to **Settings → Apps** with an uninstaller. If Windows SmartScreen warns you, choose **More info → Run anyway**. See the [code signing policy](CODE_SIGNING.md).

## License

[MIT](LICENSE) © 2026 Vakaris Jonas Jankauskas
