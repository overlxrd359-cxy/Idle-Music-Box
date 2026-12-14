<div align="center">

# Idle Music Box

**An ultra-lightweight, avant-garde minimalist music player engineered for Windows gaming and high-load workflows.**

[English](./README.md) · [简体中文](./README_zh.md)

![Tauri 2](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-Pure%20Audio%20Engine-DEA584?style=flat-square&logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Platform](https://img.shields.io/badge/Target-Windows%2010%2F11-0078D6?style=flat-square&logo=windows&logoColor=white)

</div>

---

## Why Idle Music Box?

Official desktop music clients often bundle heavy Chromium instances, social feeds, ads, and background processes that consume **300–600 MB of RAM** and compete for GPU/CPU cycles while you are gaming or working.

**Idle Music Box** decouples the UI rendering layer from the audio core:
- **Interactive Mode**: Enjoy a YesPlayMusic-inspired minimalist layout dressed in an Obsidian Kinetic aesthetic — translucent dark frosted glass, dynamic album-colored aurora gradients, 3D Coverflow, and audio-reactive particles.
- **Stealth / Gaming Mode**: When minimized to tray or when a fullscreen game is detected, Idle Music Box **completely destroys the WebView2 process**, reclaiming browser RAM and dropping GPU usage to **0%** while the pure Rust audio engine continues playing smoothly in the background (~10–15 MB RAM, < 1% CPU).

---

## Core Architecture & Features

- **Pure Rust Dual-Deck Audio Engine** (`symphonia` + `cpal` + `ringbuf`):
  - Lock-free real-time audio callback immune to gaming CPU spikes.
  - Supports MP3, FLAC, WAV, OGG, M4A/AAC with stateful Catmull-Rom resampling.
  - Accurate millisecond seeking (fast-forward / rewind).
  - **0ms Gapless Playback** & **Equal-Power Crossfade** transitions (0–8s configurable).
  - Ultra-low-overhead bass / RMS / peak energy extraction for audio-reactive UI particles (auto-suspended when window is destroyed).
- **WebView Destroy & Instant Hydration**:
  - Closing the window or entering Stealth Mode destroys the WebView process while Rust keeps playing and holds the single source of truth.
  - Clicking the system tray icon recreates the window and immediately hydrates playback progress, queue, and settings.
- **Planned / In-Progress Roadmap**:
  - [x] **Phase 1**: Tauri 2 + React 19 scaffold, pure Rust dual-deck audio engine, Gapless/Crossfade, WebView destroy/recreate tray lifecycle, Windows CI workflow.
  - [x] **Phase 2 & 2.5**: Full YesPlayMusic-inspired borderless UI (Home, Explore, Library, Playlist Detail, PlayerBar, Fullscreen Lyrics Stage, 3D Coverflow) + native WebGL2 Arctic Aurora Borealis curtain shader & 5-archetype multi-colored meteor shower (auto-freezes to 0fps on blur).
  - [x] **Phase 3**: Native Rust NetEase Cloud Music integration (zero Node.js process — `weapi` crypto, QR login, playlists, daily tracks, Personal FM, search, favorites, real HD artwork, bilingual synced lyrics, 500MB LRU audio cache, and stealth-safe **listening time / Scrobble sync**).
  - [ ] **Phase 4**: Windows gaming optimizations (Win32 fullscreen game auto-detection, custom game process list, global hotkeys, Windows SMTC media controls).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Desktop Shell** | Tauri 2 (Rust + Windows WebView2) |
| **Audio Pipeline** | `symphonia` (decode) + `cpal` (output) + `ringbuf` (lock-free SPSC) + custom Catmull-Rom resampler & equal-power dual-deck mixer |
| **Frontend** | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Zustand |
| **CI / Packaging** | GitHub Actions (`windows-latest` NSIS `.exe` & `.msi`) |

---

## Getting Started

### Prerequisites

- **Node.js** >= 20 & **pnpm** >= 10
- **Rust** (stable toolchain)
- **Windows**: Microsoft Visual Studio C++ Build Tools & WebView2 Runtime (built into Windows 10/11)
- **macOS** (for cross-platform dev preview): Xcode Command Line Tools

### Run in Development Mode

```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install
pnpm tauri dev
```

### Build Production Bundle

```bash
pnpm tauri build
```

---

## Disclaimer

This project is intended solely for personal learning, technical research, and lightweight audio playback. All third-party music service integrations (planned in Phase 3+) strictly respect user account permissions and are not affiliated with any official music platform.
