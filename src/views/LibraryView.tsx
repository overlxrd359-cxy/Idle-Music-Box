import { useState } from "react";
import {
  Disc3,
  FolderPlus,
  Heart,
  LayoutGrid,
  LogIn,
  Play,
  Sparkles,
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { neteaseApi } from "@/lib/tauri";
import type { LibraryTab } from "@/types/music";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";
const DEFAULT_PALETTE = {
  primary: "#2dd4bf",
  secondary: "#38bdf8",
  accent: "#818cf8",
};

export function LibraryView() {
  const mockTracks = useAppStore((s) => s.tracks);
  const mockPlaylists = useAppStore((s) => s.playlists);
  const mockLikedIds = useAppStore((s) => s.likedIds);
  const navigate = useAppStore((s) => s.navigate);

  const user = useNeteaseStore((s) => s.user);
  const userPlaylists = useNeteaseStore((s) => s.userPlaylists);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const weekRecords = useNeteaseStore((s) => s.weekRecords);
  const dailyTracks = useNeteaseStore((s) => s.dailyTracks);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const { rustQueue, playTrack, playNeteaseTracks, pickLocalFiles, currentTrack } =
    useUnifiedPlayback();

  const [tab, setTab] = useState<LibraryTab>("playlists");
  const [useCoverflow, setUseCoverflow] = useState(false);

  // First playlist in NetEase user playlists is always "我喜欢的音乐"
  const likedPlaylist = userPlaylists[0];
  const hasRealPlaylists = userPlaylists.length > 0;
  const quickNcmTracks = weekRecords.length > 0 ? weekRecords : dailyTracks;

  const tabs: { key: LibraryTab; label: string }[] = [
    { key: "playlists", label: `全部歌单${hasRealPlaylists ? ` (${userPlaylists.length})` : ""}` },
    { key: "albums", label: "3D 封面流" },
    { key: "local", label: `本地曲库 (${rustQueue.length})` },
    { key: "history", label: "听歌排行" },
  ];

  const playRealPlaylist = async (id: number) => {
    try {
      const detail = await neteaseApi.getPlaylistDetail(id);
      if (detail.tracks.length > 0) {
        playNeteaseTracks(detail.tracks, 0, id);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {user?.avatarUrl && (
            <img
              src={`${user.avatarUrl}?param=96y96`}
              alt={user.nickname}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-white/15"
            />
          )}
          <h2 className="text-[32px] font-extrabold tracking-tight text-white">
            {user ? `${user.nickname} 的音乐库` : "我的音乐库"}
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          {!user && (
            <button
              onClick={() => setLoginModalOpen(true)}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-teal-500/20 px-4 py-2 text-xs font-semibold text-teal-200 ring-1 ring-teal-400/30 transition hover:bg-teal-500/30"
            >
              <LogIn className="h-4 w-4" />
              扫码登录网易云
            </button>
          )}
          <button
            onClick={pickLocalFiles}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/18"
          >
            <FolderPlus className="h-4 w-4 text-teal-300" />
            导入本地音频
          </button>
        </div>
      </div>

      {/* YesPlayMusic Signature Top Section: Liked Songs Hero + Quick Track Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          onClick={() => {
            if (likedPlaylist) {
              navigate({
                name: "playlist",
                id: `ncm-${likedPlaylist.id}`,
                neteaseId: likedPlaylist.id,
              });
            } else if (!user) {
              setLoginModalOpen(true);
            }
          }}
          className="glass-hero group relative flex min-h-56 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 transition hover:brightness-110 lg:col-span-5"
          style={{
            background:
              "linear-gradient(140deg, rgba(16, 78, 86, 0.45) 0%, rgba(28, 42, 82, 0.42) 55%, rgba(8, 12, 24, 0.6) 100%)",
          }}
        >
          <div className="space-y-1.5 text-sm leading-relaxed text-white/75">
            <p className="truncate font-medium">Northern lights drifting above the silent sea</p>
            <p className="truncate font-medium">A silver comet cuts across the midnight blue</p>
            <p className="truncate font-medium">Zero friction, pure arctic stillness</p>
          </div>

          <div className="mt-6 flex items-end justify-between">
            <div>
              <h3 className="text-2xl font-extrabold tracking-tight text-white">
                我喜欢的音乐
              </h3>
              <p className="mt-1 text-xs font-medium text-white/55">
                {user
                  ? `${ncmLikedIds.length || likedPlaylist?.trackCount || 0} 首歌 · 已连接网易云`
                  : `${mockLikedIds.length} 首演示曲目 · 登录后同步真实红心`}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (likedPlaylist) void playRealPlaylist(likedPlaylist.id);
              }}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-lg transition group-hover:scale-105"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>
        </div>

        {/* Right: Quick 2x4 Track Grid (Real Recent/Daily NetEase Tracks when logged in!) */}
        <div className="grid grid-cols-1 content-start gap-1.5 sm:grid-cols-2 lg:col-span-7">
          {quickNcmTracks.length > 0
            ? quickNcmTracks.slice(0, 8).map((track, idx) => {
                const active = currentTrack?.neteaseId === track.id;
                return (
                  <div
                    key={track.id}
                    onClick={() => playNeteaseTracks(quickNcmTracks, idx, null)}
                    className={`group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition ${
                      active ? "bg-white/14" : "hover:bg-white/8"
                    }`}
                  >
                    <div className="relative h-11 w-11 shrink-0">
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={track.coverUrl}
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
                    {ncmLikedIds.includes(track.id) && (
                      <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" />
                    )}
                  </div>
                );
              })
            : mockTracks.slice(0, 8).map((track) => {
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
                    {mockLikedIds.includes(track.id) && (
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

          {tab === "playlists" && (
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
          (hasRealPlaylists ? (
            useCoverflow ? (
              <Coverflow3D
                items={userPlaylists.map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator,
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: `${pl.trackCount} 首`,
                }))}
                onPlayItem={(item) => void playRealPlaylist(Number(item.id))}
                onOpenItem={(item) =>
                  navigate({
                    name: "playlist",
                    id: `ncm-${item.id}`,
                    neteaseId: Number(item.id),
                  })
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                {userPlaylists.map((pl) => (
                  <div
                    key={pl.id}
                    onClick={() =>
                      navigate({
                        name: "playlist",
                        id: `ncm-${pl.id}`,
                        neteaseId: pl.id,
                      })
                    }
                    className="group cursor-pointer"
                  >
                    <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={pl.coverUrl}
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
                      {pl.trackCount} 首 · {pl.creator}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
              {mockPlaylists.map((pl) => (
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
              items={
                hasRealPlaylists
                  ? userPlaylists.map((pl) => ({
                      id: String(pl.id),
                      title: pl.title,
                      subtitle: pl.creator,
                      coverUrl: pl.coverUrl,
                      coverGradient: FALLBACK_GRAD,
                      palette: DEFAULT_PALETTE,
                      meta: `${pl.trackCount} 首`,
                    }))
                  : mockTracks.map((tr) => ({
                      id: tr.id,
                      title: tr.album,
                      subtitle: tr.artist,
                      coverGradient: tr.coverGradient,
                      palette: tr.palette,
                      meta: tr.qualityTag,
                    }))
              }
              onPlayItem={(item) => {
                if (hasRealPlaylists) void playRealPlaylist(Number(item.id));
                else {
                  const tr = mockTracks.find((t) => t.id === item.id);
                  if (tr) playTrack(tr);
                }
              }}
            />
          </div>
        )}

        {tab === "local" && (
          <div className="py-2">
            {rustQueue.filter((q) => !q.neteaseId).length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <Disc3 className="h-10 w-10 text-teal-300/70" />
                <p className="text-sm font-medium text-white/85">
                  尚未导入本地音频文件（MP3 / FLAC / WAV / OGG / M4A）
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
                {rustQueue
                  .filter((q) => !q.neteaseId)
                  .map((item, idx) => (
                    <li
                      key={item.id}
                      onClick={() =>
                        playTrack({
                          id: item.id,
                          title: item.title,
                          artist: item.artist,
                          album: item.album,
                          durationSecs: item.durationSecs,
                          coverGradient: FALLBACK_GRAD,
                          coverAccent: "#5eead4",
                          palette: DEFAULT_PALETTE,
                          qualityTag: "LOCAL",
                          sampleRate: item.sampleRate,
                          localPath: item.path,
                        })
                      }
                      className="flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition hover:bg-white/8"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-6 font-mono text-xs text-white/35">
                          {idx + 1}
                        </span>
                        <p className="truncate text-sm font-semibold text-white">
                          {item.title}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-white/45">
                        {(item.sampleRate / 1000).toFixed(1)} kHz
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="py-2">
            {weekRecords.length === 0 ? (
              <div className="py-10 text-center text-sm text-white/50">
                {user
                  ? "暂无最近一周听歌排行数据（可能账号隐私设置了隐藏听歌排行）"
                  : "扫码登录网易云音乐后将展示你的最近一周听歌排行"}
              </div>
            ) : (
              <ul className="space-y-1">
                {weekRecords.slice(0, 20).map((tr, idx) => (
                  <li
                    key={tr.id}
                    onClick={() => playNeteaseTracks(weekRecords, idx, null)}
                    className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-white/8"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="w-6 text-right font-mono text-xs text-white/35">
                        {idx + 1}
                      </span>
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={tr.coverUrl}
                        title={tr.title}
                        size="xs"
                        rounded="rounded-lg"
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {tr.title}
                        </p>
                        <p className="truncate text-xs text-white/45">{tr.artist}</p>
                      </div>
                    </div>
                    <span className="text-xs text-white/40">{tr.album}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
