import { useState } from "react";
import {
  Disc3,
  FolderPlus,
  Heart,
  LayoutGrid,
  Play,
  Sparkles,
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import type { LibraryTab } from "@/types/music";

export function LibraryView() {
  const tracks = useAppStore((s) => s.tracks);
  const playlists = useAppStore((s) => s.playlists);
  const likedIds = useAppStore((s) => s.likedIds);
  const navigate = useAppStore((s) => s.navigate);

  const { rustQueue, playTrack, pickLocalFiles, currentTrack } =
    useUnifiedPlayback();

  const [tab, setTab] = useState<LibraryTab>("playlists");
  const [useCoverflow, setUseCoverflow] = useState(false);

  const likedTracks = likedIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const heroLyrics = likedTracks[0]?.lyrics?.slice(0, 3) ?? [
    { time: 0, text: "Northern lights drifting above the silent sea" },
    { time: 8, text: "A silver comet cuts across the midnight blue" },
    { time: 18, text: "Zero friction, pure arctic stillness" },
  ];

  const tabs: { key: LibraryTab; label: string }[] = [
    { key: "playlists", label: "全部歌单" },
    { key: "albums", label: "收藏的专辑" },
    { key: "local", label: `本地曲库 (${rustQueue.length})` },
    { key: "history", label: "听歌排行" },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-[32px] font-extrabold tracking-tight text-white">
          我的音乐库
        </h2>
        <button
          onClick={pickLocalFiles}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/18"
        >
          <FolderPlus className="h-4 w-4 text-teal-300" />
          导入本地音频
        </button>
      </div>

      {/* YesPlayMusic Signature Top Section: Liked Songs Hero + Borderless 2x4 Track Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          onClick={() => {
            if (likedTracks[0]) playTrack(likedTracks[0], likedIds);
          }}
          className="glass-hero group relative flex min-h-56 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition hover:brightness-110 lg:col-span-5"
          style={{
            background:
              "linear-gradient(140deg, rgba(16, 78, 86, 0.45) 0%, rgba(28, 42, 82, 0.42) 55%, rgba(8, 12, 24, 0.6) 100%)",
          }}
        >
          <div className="space-y-1.5 text-sm leading-relaxed text-white/75">
            {heroLyrics.map((line, i) => (
              <p key={i} className="truncate font-medium">
                {line.text}
              </p>
            ))}
          </div>

          <div className="mt-6 flex items-end justify-between">
            <div>
              <h3 className="text-2xl font-extrabold tracking-tight text-white">
                我喜欢的音乐
              </h3>
              <p className="mt-1 text-xs font-medium text-white/55">
                {likedTracks.length} 首歌
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-950 shadow-lg transition group-hover:scale-105">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </div>
          </div>
        </div>

        {/* Borderless Compact Track Grid */}
        <div className="grid grid-cols-1 content-start gap-1.5 sm:grid-cols-2 lg:col-span-7">
          {tracks.slice(0, 8).map((track) => {
            const active = currentTrack?.id === track.id;
            return (
              <div
                key={track.id}
                onClick={() => playTrack(track)}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="relative h-11 w-11 shrink-0">
                  <CoverArt
                    gradient={track.coverGradient}
                    title={track.title}
                    size="xs"
                    rounded="rounded-lg"
                    className="h-full w-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/35 opacity-0 transition group-hover:opacity-100">
                    <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-semibold ${
                      active ? "text-teal-300" : "text-white/95"
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="truncate text-xs text-white/45">{track.artist}</p>
                </div>
                {likedIds.includes(track.id) && (
                  <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabs + Grid / 3D Coverflow Switch */}
      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
          <div className="flex items-center gap-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-bold transition ${
                  tab === t.key
                    ? "bg-white/12 text-white"
                    : "text-white/50 hover:bg-white/6 hover:text-white/85"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(tab === "playlists" || tab === "albums") && (
            <button
              onClick={() => setUseCoverflow((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                useCoverflow
                  ? "bg-white/15 text-white"
                  : "text-white/60 hover:bg-white/8 hover:text-white"
              }`}
            >
              {useCoverflow ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  网格视图
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  3D Coverflow
                </>
              )}
            </button>
          )}
        </div>

        {tab === "playlists" &&
          (useCoverflow ? (
            <div className="py-2">
              <Coverflow3D
                items={playlists.map((pl) => ({
                  id: pl.id,
                  title: pl.title,
                  subtitle: pl.creator,
                  coverGradient: pl.coverGradient,
                  palette: pl.palette,
                  meta: `${pl.trackIds.length} 首`,
                }))}
                onPlayItem={(item) => {
                  const pl = playlists.find((p) => p.id === item.id);
                  const first = pl && tracks.find((t) => t.id === pl.trackIds[0]);
                  if (pl && first) playTrack(first, pl.trackIds);
                }}
                onOpenItem={(item) => navigate({ name: "playlist", id: item.id })}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  onClick={() => navigate({ name: "playlist", id: pl.id })}
                  className="group cursor-pointer"
                >
                  <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                    <CoverArt
                      gradient={pl.coverGradient}
                      title={pl.title}
                      size="md"
                      rounded="rounded-xl"
                      ambientShadow
                      className="h-full w-full"
                    />
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-white/95">
                    {pl.title}
                  </p>
                  <p className="mt-0.5 text-xs text-white/45">
                    {pl.trackIds.length} 首 · {pl.creator}
                  </p>
                </div>
              ))}
            </div>
          ))}

        {tab === "albums" && (
          <div className="py-2">
            <Coverflow3D
              items={tracks.map((tr) => ({
                id: tr.id,
                title: tr.album,
                subtitle: tr.artist,
                coverGradient: tr.coverGradient,
                palette: tr.palette,
                meta: tr.qualityTag,
              }))}
              onPlayItem={(item) => {
                const tr = tracks.find((t) => t.id === item.id);
                if (tr) playTrack(tr);
              }}
            />
          </div>
        )}

        {tab === "local" && (
          <div className="py-2">
            {rustQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <Disc3 className="h-10 w-10 text-teal-300/70" />
                <p className="text-sm font-medium text-white/85">
                  尚未导入本地音频文件（MP3 / FLAC / WAV / OGG / M4A）
                </p>
                <p className="text-xs text-white/45">
                  导入后由纯 Rust 双轨引擎直接播放，低频能量将柔和驱动极光帷幕呼吸
                </p>
                <button
                  onClick={pickLocalFiles}
                  className="mt-2 cursor-pointer rounded-xl bg-white px-5 py-2 text-xs font-semibold text-slate-950 transition hover:scale-105"
                >
                  选择本地音乐
                </button>
              </div>
            ) : (
              <ul className="space-y-1">
                {rustQueue.map((item, idx) => {
                  const active = currentTrack?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      onClick={() =>
                        playTrack({
                          id: item.id,
                          title: item.title,
                          artist: item.artist,
                          album: "本地高解析音频",
                          durationSecs: item.durationSecs,
                          coverGradient:
                            "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)",
                          coverAccent: "#5eead4",
                          palette: {
                            primary: "#2dd4bf",
                            secondary: "#38bdf8",
                            accent: "#818cf8",
                          },
                          qualityTag: "LOCAL",
                          sampleRate: item.sampleRate,
                          localPath: item.path,
                        })
                      }
                      className={`flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition ${
                        active ? "bg-white/14" : "hover:bg-white/8"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-6 font-mono text-xs text-white/35">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              active ? "text-teal-300" : "text-white"
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-white/45">
                            {(item.sampleRate / 1000).toFixed(1)} kHz · Rust Native
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-white/45">
                        {Math.floor(item.durationSecs / 60)}:
                        {Math.floor(item.durationSecs % 60)
                          .toString()
                          .padStart(2, "0")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="py-10 text-center text-sm text-white/50">
            Phase 3 接入网易云音乐账号后将在此展示你的「最近一周 / 所有时间」听歌排行与 Scrobble 时长同步记录。
          </div>
        )}
      </section>
    </div>
  );
}
