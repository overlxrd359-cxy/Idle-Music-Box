<div align="center">

<img src="./docs/icon.png" alt="Idle Music Box Icon" width="112" height="112" />

# Idle Music Box

**An ultra-lightweight, avant-garde minimalist NetEase Cloud Music desktop player engineered for Windows gaming and high-load workflows.**

[English](./README.md) · [简体中文](./README_zh.md)

![Release](https://img.shields.io/badge/Release-v1.3.1-10B981?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square)
![Tauri 2](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-Native%20Audio%20%26%20API-DEA584?style=flat-square&logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20%7C%20macOS-0078D6?style=flat-square&logo=windows&logoColor=white)

</div>

---

## Interface Showcase

<div align="center">

### Home — Volumetric WebGL2 Arctic Aurora & Multi-Colored Meteor Shower
![Idle Music Box Home](./docs/screenshots/home.png)

### Fullscreen Immersive Lyrics Stage — Bilingual Synced Lyrics & Click-to-Seek
![Idle Music Box Fullscreen Lyrics](./docs/screenshots/lyrics.png)

</div>

---

## Why Idle Music Box?

Have you ever wanted to listen to your favorite NetEase Cloud Music playlists while gaming, compiling code, or rendering video—only to find that official music clients (or Electron-based third-party wrappers) quietly devour **300–600 MB of RAM**, spawn a dozen Chromium helper processes, and compete for your GPU?

**Idle Music Box** was created to end the compromise between **visual beauty** and **zero-lag gaming performance**:

| Metric | Official / Electron Clients | Idle Music Box (Interactive) | Idle Music Box (Stealth / Gaming Mode) |
| :--- | :--- | :--- | :--- |
| **Background RAM** | ~350–650 MB | ~50–80 MB | **~10–15 MB*** (WebView2 destroyed) |
| **Background GPU** | 2%–10% continuous | Auto-freezes to **0fps** on blur | **0%** (no browser process alive) |
| **Node.js Sidecar** | Required (~50+ MB extra) | **None** (100% Pure Rust API) | **None** |
| **Listening Time Sync** | Yes | Yes | **Yes** (runs natively in Rust) |

*\*Typical Stealth Mode footprint observed during local/cached MP3 playback after destroying the WebView. Actual RSS varies by OS allocator, audio codec, and cache activity—measure on your own machine with [`scripts/bench-stealth.ps1`](./scripts/bench-stealth.ps1) (Windows) or [`scripts/bench-stealth.sh`](./scripts/bench-stealth.sh) (macOS).*

---

## What Can It Do?

### 1. Extreme Gaming Optimization & Auto-Stealth
- **WebView Destroy & Instant Hydration**: Closing the window or clicking **Stealth (潜行)** completely destroys the WebView2 rendering process while the Rust audio engine continues playing smoothly in the background. Clicking the system tray icon recreates the UI in a split second and restores your exact queue and playback progress.
- **Windows Auto-Stealth Game Guard**: Automatically detects fullscreen Direct3D games (`SHQueryUserNotificationState`) as well as customizable windowed game processes (League of Legends, VALORANT, CS2, Cyberpunk 2077, Genshin Impact, Black Myth: Wukong, etc.) and silently drops the UI to Stealth Mode so your FPS never stutters.
- **0fps Blur Freeze & 3 Visual Modes**: Even when open, losing window focus immediately freezes all WebGL2/Canvas animations to 0fps. Switch freely between **Aurora Full**, **Static Night Sky**, and **Lite Pure Black** in Settings.

### 2. Pure Rust Dual-Deck Audio Engine
- Built from scratch on `symphonia` + `cpal` + lock-free `ringbuf` with a custom Catmull-Rom stereo resampler:
  - Plays **MP3, FLAC, WAV, OGG, M4A, AAC** seamlessly without external codecs.
  - **0ms Gapless Playback** & **Equal-Power Crossfade** transitions (configurable 0–8s).
  - **Streaming Chunked 500 MB LRU Cache & Lossless FLAC / Hi-Res**: 64 KB chunked disk streaming eliminates memory spikes on large lossless tracks, with a 4-tier quality toggle (`Standard` / `ExHigh` / `Lossless FLAC` / `Hi-Res`) and instant millisecond seek.
  - **Hot-Switch Audio Output Devices, Auto-Reconnect & Local Metadata**: Switch speakers/headsets/DACs live with automatic disconnect recovery, Stealth-safe **Sleep Timer** (with 3s fade-out), and native **ID3/FLAC/M4A tag + lazy embedded artwork** parsing for your local library.
  - **OS Media Controls & Custom Global Shortcuts**: Native **Windows SMTC / macOS Now Playing** integration (survives Stealth Mode, with privacy toggle) and interactive customizable global hotkey recording.

### 3. Native NetEase Cloud Music Integration (Zero Node.js)
- **QR Code Login**: Pure Rust `weapi` encryption (`AES-128-CBC` + `RSA-1024`) with OS-protected local session encryption (**Windows DPAPI** / **macOS Keychain + AES-256-CBC-EtM**, falling back to `0o600` atomic files)—no Node.js proxy required.
- **Complete Music Ecosystem**:
  - **Home**: Personalized `Welcome, {Username}`, Daily Tracks (full 30-song view), Personal FM, Recommended Playlists.
  - **Explore**: Category-filtered curated playlists.
  - **Albums**: Dedicated subscribed albums page + full Album Detail views.
  - **Artist Profiles**: Click any artist anywhere (including multi-artist collaborations) to view bio, Top 50 Hot Songs, and full discography.
  - **Multi-Dimension Search**: Search **Artists, Albums, Playlists, and Songs** simultaneously.
  - **Library & Actions**: Liked songs, custom playlists, create/collect tracks, weekly listening charts, bilingual synced lyrics (with translation toggle, font sizing, and click-to-seek), right-click context menus (Play Next / Enqueue), and opt-in local breakpoint resume.
  - **Native NetEase "Listen Together"**: Pure Rust `eapi` room creation, invite-link joining, and mobile session attach—stays synced even in Stealth/Gaming mode with zero idle polling and zero private-message access.
  - **Frameless Unified Chrome**: Native-feeling frameless top bar on Windows & Overlay titlebar on macOS, sleek VIP crown badge, compact stealth hover icon, and vertical popover volume slider.
- **Stealth-Safe Listening Time Sync (Scrobble)**: Accurately counts genuine listening time in Rust and reports valid plays (≥ 60s or ≥ 2/3 duration) to NetEase Cloud Music—even while you're in a fullscreen game with the UI destroyed!

### 4. Avant-Garde Visual Craft & Theme Workshop
- **5 Built-in Themes & Local Static Wallpaper DIY**: Switch between **Arctic Aurora**, **Vinyl Obsidian**, **Album Glow**, **Matte Slate**, and **Custom Static Wallpaper**—with pure-Rust `≤ 1920px` downscaling, automatic EXIF metadata stripping, contrast-safe dominant color extraction, and dim/blur/accent sliders.
- **Volumetric WebGL2 Arctic Aurora Sky**: 24-layer GLSL aurora curtain shader with distant polar ridge silhouette and an optional bass-reactive toggle (off by default for calm visuals).
- **5-Archetype Multi-Colored Meteor Shower**: Cascading waves of 4–8 distinct shooting stars (Glacier Starburst, Solar Ember, Aurora Ribbon, Prism Comet, Silver Lance) rendered with additive optical glow and particle sparks.
- **YesPlayMusic-Inspired Minimalism & 3D Coverflow**: Borderless high-res artwork with cover-colored ambient shadows, optical dark frosted glass, and GPU-composited 3D Coverflow browsing.

---

## Keyboard Shortcuts

| Scope | Shortcut | Action |
| :--- | :--- | :--- |
| **Global (Works in Fullscreen Games & Stealth Mode)** | `Alt + Shift + P` / `Media Play/Pause` | Play / Pause |
| **Global (Works in Fullscreen Games & Stealth Mode)** | `Alt + Shift + →` / `Media Next` | Next Track (with Crossfade) |
| **Global (Works in Fullscreen Games & Stealth Mode)** | `Alt + Shift + ←` / `Media Prev` | Previous Track |
| **Global (Works in Fullscreen Games & Stealth Mode)** | `Alt + Shift + H` | Toggle Stealth Mode / Show Window |
| **In-Window** | `Space` | Play / Pause |
| **In-Window** | `←` / `→` | Rewind / Fast-Forward 5s |
| **In-Window** | `Ctrl + K` / `Cmd + K` | Focus Search Bar |
| **In-Window** | `Esc` | Close Modals & Overlays |

---

## Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────────────────┐
│  Frontend Layer (React 19 + TS + Tailwind v4 + WebGL2 Aurora)      │
│  Destroyed in Stealth / Gaming Mode -> 0% GPU, ~0 MB Browser RAM   │
└───────────────────────────────▲────────────────────────────────────┘
                                │ Tauri IPC + Event Hydration
┌───────────────────────────────▼────────────────────────────────────┐
│  Always-On Rust Core (~10–15 MB RAM, < 1% CPU)                     │
│  ├── Dual-Deck Audio Engine (symphonia + cpal + ringbuf + fade)    │
│  ├── Native NetEase Client (weapi AES/RSA + 500MB LRU Audio Cache) │
│  ├── Background Scrobble Listening-Time Tracker                    │
│  ├── Windows Game Guard (Fullscreen + Game Process Auto-Stealth)   │
│  └── System Tray + Global Shortcuts + Hardware Media Keys          │
└────────────────────────────────────────────────────────────────────┘
```

---

## Getting Started

### Prerequisites
- **Node.js** >= 20 & **pnpm** >= 10
- **Rust** (stable toolchain)
- **Windows**: Visual Studio C++ Build Tools & WebView2 Runtime (pre-installed on Windows 10/11)
- **macOS**: Xcode Command Line Tools

### Run Locally
```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install
pnpm tauri dev
```

### Build Installer
```bash
pnpm tauri build
```
*(Pushing a `v*` tag also triggers `.github/workflows/release.yml`—gated by CI checks—to automatically build Windows NSIS `.exe` / `.msi` and macOS Universal `.dmg` installers on GitHub Actions.)*

---

## License

Licensed under the [MIT License](./LICENSE).

---

## Disclaimer

Idle Music Box is built strictly for personal learning, technical research, and lightweight audio playback. All NetEase Cloud Music features strictly honor your own account permissions and VIP entitlements. This project is not affiliated with NetEase Cloud Music.
