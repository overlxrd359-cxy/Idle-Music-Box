import { useEffect, useState } from "react";
import {
  FolderPlus,
  Ghost,
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  Waves,
} from "lucide-react";
import { usePlayerStore } from "@/stores/usePlayerStore";

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function App() {
  const {
    snapshot,
    energy,
    error,
    init,
    pickAndAddFiles,
    playIndex,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    setCrossfade,
    cyclePlayMode,
    toggleLike,
    clearQueue,
    enterStealthMode,
  } = usePlayerStore();

  const [draggingPos, setDraggingPos] = useState<number | null>(null);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    init().then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, [init]);

  const currentPos = draggingPos ?? snapshot.positionSecs;
  const duration = Math.max(snapshot.durationSecs, 0.01);

  return (
    <div className="aurora-bg flex h-full flex-col justify-between p-6 text-slate-100">
      {/* Top Bar */}
      <header className="glass-panel flex items-center justify-between rounded-2xl px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 ring-1 ring-indigo-400/30">
            <Waves className="h-5 w-5 text-indigo-300" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide text-white">
              Idle Music Box
            </h1>
            <p className="text-xs text-slate-400">
              Phase 1 核心验证台 · 纯 Rust 双轨音频引擎 · 已潜行 {snapshot.stealthCount} 次
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={pickAndAddFiles}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/15"
          >
            <FolderPlus className="h-4 w-4 text-sky-300" />
            添加本地音频
          </button>

          <button
            onClick={enterStealthMode}
            title="销毁 WebView 渲染进程，仅留 Rust 音频引擎后台运行"
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-500/20 px-3.5 py-2 text-xs font-medium text-indigo-200 ring-1 ring-indigo-400/30 transition hover:bg-indigo-500/30"
          >
            <Ghost className="h-4 w-4" />
            进入潜行模式 (销毁界面)
          </button>
        </div>
      </header>

      {/* Middle: Queue + Real-time Audio Telemetry */}
      <main className="my-5 grid min-h-0 flex-1 grid-cols-12 gap-5">
        {/* Queue List */}
        <section className="glass-panel col-span-8 flex min-h-0 flex-col rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              播放队列 ({snapshot.queue.length})
            </h2>
            {snapshot.queue.length > 0 && (
              <button
                onClick={clearQueue}
                className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-400 transition hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空
              </button>
            )}
          </div>

          {error && (
            <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {snapshot.queue.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <p className="text-sm text-slate-300">
                点击右上角「添加本地音频」加载 MP3 / FLAC / WAV / OGG / M4A
              </p>
              <p className="text-xs text-slate-500">
                建议一次选 2 首以上，方便实测 Crossfade 淡入淡出连播过渡与潜行销毁唤醒
              </p>
            </div>
          ) : (
            <ul className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {snapshot.queue.map((track, idx) => {
                const active = snapshot.currentIndex === idx;
                return (
                  <li
                    key={track.id}
                    onClick={() => playIndex(idx)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 transition ${
                      active
                        ? "bg-indigo-500/20 ring-1 ring-indigo-400/30"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-5 text-right font-mono text-xs text-slate-500">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            active ? "text-indigo-200" : "text-slate-100"
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {track.sampleRate > 0
                            ? `${(track.sampleRate / 1000).toFixed(1)} kHz`
                            : "Audio"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLike(track.id);
                        }}
                        className="cursor-pointer p-1 text-slate-400 transition hover:text-rose-400"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            track.liked ? "fill-rose-500 text-rose-500" : ""
                          }`}
                        />
                      </button>
                      <span className="font-mono text-xs text-slate-400">
                        {formatTime(track.durationSecs)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Telemetry Panel: Crossfade + Audio Energy Preview */}
        <aside className="glass-panel col-span-4 flex flex-col justify-between rounded-2xl p-5">
          <div className="space-y-5">
            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                实时音频律动能量 (驱动 Phase 2 粒子)
              </h2>
              <div className="space-y-3">
                {[
                  { label: "BASS (低频)", value: energy.bass, color: "bg-indigo-400" },
                  { label: "RMS (响度)", value: energy.rms * 2.2, color: "bg-sky-400" },
                  { label: "PEAK (峰值)", value: energy.peak, color: "bg-purple-400" },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="mb-1 flex justify-between font-mono text-[11px] text-slate-400">
                      <span>{bar.label}</span>
                      <span>{Math.min(100, Math.round(bar.value * 100))}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-75 ${bar.color}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, bar.value * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-slate-300">连播过渡 (Crossfade)</span>
                <span className="font-mono text-indigo-300">
                  {snapshot.crossfadeSecs <= 0.05
                    ? "Gapless (0s 无缝)"
                    : `${snapshot.crossfadeSecs.toFixed(1)}s 淡入淡出`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={snapshot.crossfadeSecs}
                onChange={(e) => setCrossfade(Number(e.target.value))}
                className="w-full accent-indigo-400"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                设为 0s 体验无缝衔接，设为 3–6s 体验双轨等功率淡入淡出过渡。
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/5 p-3 text-[11px] leading-relaxed text-slate-400">
            <strong className="text-slate-200">潜行测试提示：</strong>
            点击右上角「进入潜行模式」或直接关闭窗口，前端 WebView
            进程会被彻底销毁释放内存；音乐继续播放，点击系统托盘图标可秒级重建界面并恢复当前进度。
          </div>
        </aside>
      </main>

      {/* Bottom Floating Player Bar */}
      <footer className="glass-panel rounded-2xl px-5 py-4">
        {/* Seek Progress Bar */}
        <div className="mb-3 flex items-center gap-3">
          <span className="w-10 text-right font-mono text-xs text-slate-400">
            {formatTime(currentPos)}
          </span>
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(currentPos, duration)}
            onChange={(e) => setDraggingPos(Number(e.target.value))}
            onMouseUp={() => {
              if (draggingPos !== null) {
                seek(draggingPos);
                setDraggingPos(null);
              }
            }}
            onTouchEnd={() => {
              if (draggingPos !== null) {
                seek(draggingPos);
                setDraggingPos(null);
              }
            }}
            className="h-1.5 flex-1 cursor-pointer accent-indigo-400"
          />
          <span className="w-10 font-mono text-xs text-slate-400">
            {formatTime(snapshot.durationSecs)}
          </span>
        </div>

        <div className="flex items-center justify-between">
          {/* Current Track */}
          <div className="w-1/3 min-w-0">
            <p className="truncate text-sm font-medium text-white">
              {snapshot.currentTrack?.title ?? "未选择曲目"}
            </p>
            <p className="truncate text-xs text-slate-400">
              {snapshot.currentTrack?.artist ?? "Idle Music Box"}
            </p>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={cyclePlayMode}
              title={`播放模式: ${snapshot.playMode}`}
              className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              {snapshot.playMode === "shuffle" ? (
                <Shuffle className="h-4 w-4 text-indigo-300" />
              ) : snapshot.playMode === "repeatOne" ? (
                <Repeat1 className="h-4 w-4 text-indigo-300" />
              ) : (
                <Repeat
                  className={`h-4 w-4 ${
                    snapshot.playMode === "repeatAll" ? "text-indigo-300" : ""
                  }`}
                />
              )}
            </button>

            <button
              onClick={prevTrack}
              className="cursor-pointer rounded-lg p-2 text-slate-200 transition hover:bg-white/10"
            >
              <SkipBack className="h-5 w-5" />
            </button>

            <button
              onClick={togglePlay}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-lg shadow-indigo-500/20 transition hover:scale-105"
            >
              {snapshot.isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              )}
            </button>

            <button
              onClick={nextTrack}
              className="cursor-pointer rounded-lg p-2 text-slate-200 transition hover:bg-white/10"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          {/* Volume */}
          <div className="flex w-1/3 items-center justify-end gap-2.5">
            <Volume2 className="h-4 w-4 text-slate-400" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={snapshot.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-28 accent-indigo-400"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
export default App;
