<div align="center">

<img src="./docs/icon.png" alt="Idle Music Box Icon" width="108" height="108" />

# Idle Music Box

**Zero-lag gaming music. ~12 MB RAM & 0% GPU in Stealth Mode — powered by Pure Rust.**

**English** · [简体中文](./README_zh.md)

<p>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/actions/workflows/ci.yml">
    <img src="https://github.com/overlxrd359-cxy/Idle-Music-Box/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest">
    <img src="https://img.shields.io/badge/Release-v1.7.1-10B981?style=flat-square" alt="Release v1.7.1" />
  </a>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases">
    <img src="https://img.shields.io/github/downloads/overlxrd359-cxy/Idle-Music-Box/total?style=flat-square&color=38BDF8&label=Downloads" alt="Downloads" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Rust-Native%20Audio%20%26%20API-DEA584?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20%7C%20macOS-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows & macOS" />
</p>

<p>
  <a href="https://idlemusicbox.overlxrd.xyz/"><strong>🌐 Official Website</strong></a>
  &nbsp;·&nbsp;
  <a href="#-fast-download--install"><strong>⬇ Download</strong></a>
  &nbsp;·&nbsp;
  <a href="#-core-capabilities"><strong>✨ Features</strong></a>
  &nbsp;·&nbsp;
  <a href="#-stealth-mode-benchmarks"><strong>👻 Benchmarks</strong></a>
  &nbsp;·&nbsp;
  <a href="#-architecture"><strong>🏗️ Architecture</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases"><strong>📦 Releases</strong></a>
</p>

</div>

---

<table>
  <tr>
    <td align="center" width="25%"><strong><code>~10–15 MB</code></strong><br /><sub>Stealth Mode RAM</sub></td>
    <td align="center" width="25%"><strong><code>0% GPU</code></strong><br /><sub>Background Gaming GPU</sub></td>
    <td align="center" width="25%"><strong><code>FLAC / Hi-Res</code></strong><br /><sub>64 KB Buffered Streaming</sub></td>
    <td align="center" width="25%"><strong><code>0 Node.js</code></strong><br /><sub>Pure Rust · Zero Telemetry</sub></td>
  </tr>
</table>

<br />

## 🖼️ Interface Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/home.png" alt="Idle Music Box Home — Arctic Aurora" />
      <br />
      <strong>Home — WebGL2 Arctic Aurora · 3D Coverflow · 5-Theme Workshop</strong>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/lyrics.png" alt="Idle Music Box Fullscreen Lyrics Stage" />
      <br />
      <strong>Lyrics Stage — Bilingual Click-to-Seek · Full Controls · Sleep Timer</strong>
    </td>
  </tr>
</table>

---

## ⬇ Fast Download & Install

> [!TIP]
> **Edge-accelerated direct downloads via our official website** deliver full speed globally. Installing a newer version over an existing one automatically preserves your login session, cache, wallpaper, and custom hotkeys.

| Platform | Official Edge CDN (Recommended) | GitHub Releases Mirror | Requirements |
| :--- | :--- | :--- | :--- |
| **Windows** | [**⬇ Download Windows Installer (.exe)**](https://idlemusicbox.overlxrd.xyz/download/win) | [GitHub Releases](https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest) | Windows 10 / 11 (x64) |
| **macOS** | [**⬇ Download macOS Universal (.dmg)**](https://idlemusicbox.overlxrd.xyz/download/mac) | [GitHub Releases](https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest) | macOS 12+ (Apple Silicon & Intel) |

<details>
<summary><strong>First-Launch & Seamless Upgrade Notes (Windows SmartScreen / macOS Quarantine)</strong></summary>

- **Lossless Upgrade**: Quit the running tray icon first, then install the latest release right over it (or replace the app bundle on macOS). All login tokens, themes, and settings remain intact.
- **Windows First Launch**: Because this open-source project is not commercially EV code-signed, click **More info → Run anyway** if SmartScreen prompts.
- **macOS First Launch**: After moving the app to `/Applications`, clear the quarantine attribute if macOS reports an unverified developer:
  ```bash
  xattr -cr "/Applications/Idle Music Box.app"
  ```

</details>

---

## 👻 Stealth Mode Benchmarks

Mainstream music clients and Electron wrappers keep an entire Chromium browser alive in the background, eating **350–650 MB of RAM** and competing for GPU frames while you play. **Idle Music Box** physically **destroys its WebView process** (Windows `WebView2` / macOS `WKWebView`) when entering Stealth or Gaming Mode—leaving only the pure-Rust audio and protocol core running:

| Metric | Official / Electron Clients | Idle Music Box (Interactive) | Idle Music Box (Stealth / Gaming Mode) |
| :--- | :--- | :--- | :--- |
| **Background RAM** | ~350–650 MB | ~50–80 MB | **~10–15 MB\*** (`WebView2` / `WKWebView` destroyed) |
| **Background GPU** | 2%–10% continuous | Auto-freezes to **0fps** on blur | **0%** (zero browser processes alive) |
| **Node.js Sidecar** | Required (~50+ MB extra) | **None** (100% Pure Rust API) | **None** |
| **OS Media Controls & Scrobble** | Supported | Full support | **Full support** (SMTC / Scrobble / Listen Together stay live) |

<sub>* Typical Stealth Mode footprint measured during cached/local playback after destroying the WebView. Both benchmark scripts use the same cumulative CPU-time delta methodology (`cpuDelta / (elapsed × logicalCores)` for total-machine % plus single-core %) alongside resident memory (`WorkingSet64` / `RSS`).</sub>

<details>
<summary><strong>📊 Reproduce 60-Second Stealth RAM / CPU Benchmarks Locally</strong></summary>

- **Windows (PowerShell)**:
  ```powershell
  .\scripts\bench-stealth.ps1 -DurationSeconds 60
  ```
- **macOS (Bash / Zsh)**:
  ```bash
  ./scripts/bench-stealth.sh 60
  ```

</details>

---

## ✨ Core Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>👻 Auto-Stealth & OS Media Fusion</h3>
      <ul>
        <li><strong>Destroy UI, Keep Music Flowing</strong>: Closing the window or toggling Stealth destroys the WebView to reclaim browser RAM/GPU; tray click or single-instance shortcut recall brings it back in milliseconds.</li>
        <li><strong>Windows Game Guard</strong>: Detects fullscreen Direct3D games and custom game process lists automatically, while honoring manual window wakes for the current game session.</li>
        <li><strong>Windows SMTC & macOS Now Playing</strong>: Native taskbar, lock screen, and Xbox Game Bar media controls (anchored to a zero-UI <code>HWND_MESSAGE</code> on Windows so SMTC survives Stealth Mode, with a privacy toggle).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎧 Pure-Rust Dual-Deck Audio & Lossless FLAC</h3>
      <ul>
        <li><strong>Custom Dual-Deck Engine</strong>: Built on <code>symphonia</code> + <code>cpal</code> + lock-free <code>ringbuf</code> with a Catmull-Rom resampler for 0ms Gapless and equal-power Crossfade (0–8s).</li>
        <li><strong>Streaming Lossless Cache</strong>: 64 KB buffered disk streaming (<code>BufWriter</code>) with a 500 MB quality-keyed true LRU cache and backup-safe Windows file replacement—supports Standard / ExHigh / Lossless FLAC / Hi-Res with instant seek and zero RAM spikes.</li>
        <li><strong>Device Hot-Switch & Local Tags</strong>: Switch speakers/headsets/DACs live with automatic disconnect recovery; native zero-dep ID3/FLAC/M4A tag parsing and lazy embedded album art thumbnails.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>☁️ Native NetEase & QQ Music (Zero Node.js)</h3>
      <ul>
        <li><strong>Dual-Platform Engine & Global Switcher</strong>: Pure-Rust native clients for both <strong>NetEase Cloud Music</strong> and <strong>QQ Music</strong> (zero extra dependencies, native <code>zzc</code> signing); switch workspaces in one click from the topbar without interrupting playback, and freely mix Local + NetEase + QQ tracks in one Crossfade queue.</li>
        <li><strong>Zero-Popup Encrypted Sessions</strong>: Independent QR logins (NetEase + Mobile QQ + WeChat) saved to isolated encrypted files (<code>netease_session.enc</code> / <code>qq_session.enc</code>) via <strong>Windows DPAPI</strong> or per-user <code>0o600</code> <strong>AES-256-CBC + RFC 2104 HMAC-SHA256</strong> (<code>IMB_FK_V2</code>, backward-compatible with <code>IMB_FK_V1</code>)—zero macOS Keychain prompts.</li>
        <li><strong>Complete Ecosystems</strong>: NetEase Daily 30, Personal FM (auto-refill + trash), Listen Together named-enum FSM & Stealth Scrobble (<code>[25, 60]s</code> threshold with bounded retry); QQ Music 5-Tab search, Artist pages, Official Toplists, Cloud Red-Heart Sync, Dual-Platform Add-to-Playlist, 72h local expiry guard, and bilingual lyrics (strictly authorized unencrypted streams, zero DRM cracking).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Visual Theme Workshop & Ergonomics</h3>
      <ul>
        <li><strong>5 Themes + Wallpaper DIY + Nordic Christmas Edition</strong>: Arctic Aurora, Vinyl Obsidian, Album Glow, Matte Slate, and Custom Static Wallpaper (<code>≤1920px</code> EXIF-stripped downscaling + contrast-safe accent extraction), plus the zero-dependency <strong>v1.5.0 Nordic Aurora Christmas Edition</strong> (topbar fairy lights, ≤54-particle two-layer snowfall with 0fps blur freeze, frosted PlayerBar snow cap, clickable Christmas tree Easter egg, snowman/gingerbread charms, Santa hats, and offline Auto/Always/Off controls).</li>
        <li><strong>Calm, Intentional Visuals</strong>: Volumetric WebGL2 Aurora & 5-archetype meteor shower with opt-in bass reactivity (off by default); auto-syncing 3D Coverflow with wheel scroll trapping.</li>
        <li><strong>Custom Hotkeys & Sleep Timer</strong>: Interactive global shortcut recorder with conflict validation; Stealth-safe sleep timer with 3-second fade-out or stop-after-current-track.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph UI["Interactive UI Layer · React 19 + TypeScript + Tailwind v4 + WebGL2"]
        direction LR
        Theme["5-Theme Workshop / Aurora Meteors / Wallpaper DIY"]
        Views["Global NetEase / QQ Switcher · Playlists / Albums / Lyrics / 3D Coverflow"]
        Controls["0ms Optimistic Controls / Hybrid Mixed Queue / Shortcut Recorder / Sleep Timer"]
    end

    UI <==>|"Tauri IPC (Typed AppError + Lightweight Progress Ticks)"| Core
    NoteStealth["👻 Stealth / Gaming Mode: WebView2 / WKWebView destroyed -> 0% GPU, ~0 MB browser RAM"] -.-> UI

    subgraph Core["Always-On Pure-Rust Core · Typical ~10–15 MB RAM* · < 1% CPU*"]
        direction TB
        Audio["Dual-Deck Audio Engine (symphonia + cpal + ringbuf + Output Hot-Switch/Reconnect)"]
        Providers["Native NetEase (weapi/eapi) & QQ Music (zzc + OAuth) Clients + TrackSource Orchestrator"]
        Storage["Shared Storage (Isolated DPAPI / AES-EtM Sessions + 500 MB Multi-Source LRU Cache)"]
        SMTC["OS Media Controls Bridge (Windows SMTC HWND_MESSAGE / macOS Now Playing)"]
        Guard["Zero-Wakeup Stealth Game Guard + Single Instance Recall + Cooperative Shutdown"]
        Sync["Listen Together Explicit FSM + Bounded-Retry Stealth Scrobble"]
        Util["Custom Global Shortcuts + Stealth Sleep Timer + Local Tags/Wallpaper Engine"]
    end
```

<sub>* Typical Stealth Mode figures after WebView destruction while playing local or cached tracks; see the benchmark section above and run `scripts/bench-stealth.{sh,ps1}` to reproduce on your machine.</sub>

---

## 🛡️ Privacy, Security & Engineering Standards

> [!IMPORTANT]
> **Idle Music Box** enforces three non-negotiable engineering redlines:
> - **Zero Silent Telemetry & Zero Scanning**: Never collects analytics or scans Steam/Wallpaper Engine folders. Startup update checks are strictly opt-in (off by default); the post-update What's New dialog runs 100% offline.
> - **OS-Grade Security Boundaries**: Credentials are encrypted via Windows DPAPI or a per-user `0o600` `OsRng` key + AES-256-CBC Encrypt-then-HMAC-SHA256 (`IMB_FK_V2`, RFC 2104) on macOS/Unix (zero Keychain popups, never silently falling back to `temp_dir`); strict CSP in `tauri.conf.json`; imported wallpapers automatically strip EXIF/GPS metadata; zero `unsafe impl` in `AudioEngine`.
> - **Dual-Platform CI Gates**: Every commit passes Windows & macOS `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --locked` (75 Rust unit tests), plus TypeScript `tsc`, Biome, Vitest (39 frontend unit tests), and production builds (**114 automated tests total**).

---

## 📚 Reference & Local Development

<details>
<summary><strong>⌨️ Default Keyboard Shortcuts (Customizable in Settings)</strong></summary>

| Scope | Default Shortcut | Action |
| :--- | :--- | :--- |
| **Global (Works in Fullscreen Games & Stealth)** | `Alt + Shift + P` / `Media Play/Pause` | Play / Pause |
| **Global (Works in Fullscreen Games & Stealth)** | `Alt + Shift + →` / `Media Next` | Next Track (with Crossfade) |
| **Global (Works in Fullscreen Games & Stealth)** | `Alt + Shift + ←` / `Media Prev` | Previous Track |
| **Global (Works in Fullscreen Games & Stealth)** | `Alt + Shift + H` | Toggle Stealth Mode / Show Window |
| **In-Window** | `Space` / `←` `→` | Play/Pause / Seek ±5s |
| **In-Window** | `Ctrl + K` (`Cmd + K`) / `Esc` | Focus Search / Close Overlay |

</details>

<details>
<summary><strong>🛠️ Build from Source</strong></summary>

### Prerequisites
- **Node.js** `>= 20` and **pnpm** `>= 9`
- **Rust** (`stable` toolchain)
- **Windows**: Visual Studio C++ Build Tools & WebView2 Runtime (built into Windows 10/11)
- **macOS**: Xcode Command Line Tools

### Commands
```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install

# Launch desktop dev preview
pnpm tauri dev

# Run full frontend & Rust test/lint suites
pnpm test && pnpm build
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib

# Build platform installers
pnpm tauri build
```

<sub>Pushing a `v*` tag triggers `.github/workflows/release.yml`, which gates on CI before building Windows `.exe` / `.msi` and macOS Universal `.dmg` artifacts.</sub>

</details>

<details>
<summary><strong>📝 Recent Release Highlights</strong></summary>

- [**v1.6.0**](./docs/release-notes-v1.6.0.md) — **Visual Aesthetics, Multi-Style Player & Desktop Ergonomics**: real offscreen cover-art color extraction with site-wide CSS accent tokens across all 5 upgraded themes (Fluid Mesh, Vinyl Atelier, Nordic Studio, Wallpaper 2.0, Arctic Aurora), 3 PlayerBar styles (Classic / Floating Pill / Vinyl Compact) × 4 Lyrics Stage styles (Editorial / Vinyl Turntable with articulated tonearm / Cinema Focus / 3D Coverflow), `Cmd/Ctrl+K` Command Palette, Rust-backed queue search & drag reorder, `L/Q/M/↑↓` shortcuts, and shimmer skeletons (**141 automated tests**).
- [**v1.5.4**](./docs/release-notes-v1.5.4.md) — Added pure-Rust QQ Music Daily 30 personalized recommendations (QQ Home Hero + shared `DailyTracksView`) and cloud favorite/unfavorite sync for third-party QQ playlists & albums (**135 automated tests**).
- [**v1.5.3**](./docs/release-notes-v1.5.3.md) — Decoupled Xiao UU music pet from seasonal holiday mode with a persistent standalone toggle (enabled by default), added wheel volume control & quick-like capsule button, and shipped remove-track actions for user-owned QQ Music playlists (**129 automated tests**).
- [**v1.5.2**](./docs/release-notes-v1.5.2.md) — Smart Xiao UU bubble/menu avoidance around the topbar & window edges, plus upgraded dual-platform Liked Songs Hero cards with cover stack, real lyric excerpts, and one-click shuffle.
- [**v1.5.1**](./docs/release-notes-v1.5.1.md) — Nordic crystal prism topbar lights (app & website), cinematic Merry Christmas greeting, and draggable Xiao UU music pet with quick controls.
- [**v1.5.0**](./docs/release-notes-v1.5.0.md) — **Nordic Aurora Christmas Edition**: zero-dependency topbar fairy lights, two-layer depth snowfall Canvas (`≤54` particles + slow Lyrics Stage snow, 0fps blur freeze, 0 MB/GPU in Stealth Mode), frosted PlayerBar snow cap, clickable Christmas tree with 12 winter music greetings, snowman/gingerbread charms, album cover Santa hats, holly & bell Home accents, and offline persistent Auto (Dec 20–Jan 3) / Always / Off controls (**114 automated tests**).
- [**v1.4.4**](./docs/release-notes-v1.4.4.md) — Extracted pure `compute_prev_action` with unit tests, added linearizable monotonic `revision` to `PlayerSnapshot` (dropping stale IPC/event race packets) and removed dead `usePlayerStore.error`, aligned bilingual README technical details, and unified macOS/Windows `bench-stealth` CPU/memory measurement methodology.
- [**v1.4.3**](./docs/release-notes-v1.4.3.md) — Refactored Listen Together lifecycle into a named-enum FSM (`Idle | Active`), hardened audio/storage with backup-and-restore `replace_file_safely` & explicit `resolve_app_data_dir()`, and upgraded Unix/macOS session MAC to standard RFC 2104 HMAC-SHA256 (`IMB_FK_V2`, 100% compatible with `IMB_FK_V1`).
- [**v1.4.2**](./docs/release-notes-v1.4.2.md) — Added Official QQ Music Toplists (Explore strip + dedicated detail view), Cloud Red-Heart Like/Unlike sync across QQ & WeChat sessions, and Dual-Platform `AddToPlaylistModal`.
- [**v1.4.1**](./docs/release-notes-v1.4.1.md) — Added pure-Rust WeChat QR login for QQ Music, full 5-Tab QQ Search & QQ Artist detail pages, unified QQ `TrackContextMenu`, and zero-network 72h `musickey` expiry guard.
- [**v1.4.0**](./docs/release-notes-v1.4.0.md) — Zero-dependency pure-Rust **QQ Music** engine (mobile QQ QR login, Liked Songs, created/collected playlists, subscribed albums & album details, bilingual lyrics, authorized FLAC/HQ/STD fallback), topbar global `NetEase / QQ` workspace switcher, hybrid Local + NetEase + QQ mixed queues with `SourceBadge`, and shared multi-source storage/cache decoupling.
- [**v1.3.5**](./docs/release-notes-v1.3.5.md) — Wallpaper `canonicalize` validation, cross-platform DPAPI framing unit tests, bounded 10s-cooldown Scrobble retry state machine, and zero-wakeup Stealth Game Guard.
- [**v1.3.4**](./docs/release-notes-v1.3.4.md) — Zero-popup macOS local session encryption (`0o600` `OsRng` key + AES-256-CBC-EtM, Windows DPAPI unchanged), audio decode/stream/crossfade & `.part` cache hardening, and `SettingsModal` modular split + unified settings hydration.
- [**v1.3.3**](./docs/release-notes-v1.3.3.md) — Frontend Store error convergence & lyric retry, top-level `ErrorBoundary`, dead custom API removal, 15-case table-driven Listen Together FSM tests, and dual-OS release verify gate.
- [**v1.3.2**](./docs/release-notes-v1.3.2.md) — `tauri-plugin-log` rotating logs & startup degradation alerts, typed `AppError` source construction + `weapi` business-code checks, and QR login `[object Object]` error rendering fix.
- [**v1.3.1**](./docs/release-notes-v1.3.1.md) — Windows SMTC / macOS Now Playing, audio output device hot-switch & auto-reconnect, local ID3/FLAC/M4A metadata & lazy cover art, customizable global shortcuts, Stealth-safe sleep timer, Personal FM auto-refill & trash.
- [**v1.3.0**](./docs/release-notes-v1.3.0.md) — 5-Theme & Local Static Wallpaper DIY Workshop, 64 KB chunked streaming cache + Lossless FLAC / Hi-Res toggle, offline What's New dialog, P2 architecture overhaul (typed `AppError`, modular Rust split, Listen Together FSM).
- [**v1.2.2**](./docs/release-notes-v1.2.2.md) — MIT License, DPAPI / Keychain session encryption, true LRU concurrent-safe cache, zero-`unsafe` audio engine, 0ms volume/crossfade controls, and 8 core UX fixes.
- [**v1.2.0**](./docs/release-notes-v1.2.0.md) — Frameless unified titlebar, native Rust Listen Together, queue actions, and local breakpoint resume.

</details>

---

## 📄 License & Disclaimer

Licensed under the [**MIT License**](./LICENSE). Built for personal learning, engineering research, and ultra-lightweight desktop music playback. All NetEase Cloud Music and QQ Music integrations strictly respect your own account permissions and membership rights (zero proprietary DRM cracking), and this project is not affiliated with NetEase Cloud Music or Tencent Music.
