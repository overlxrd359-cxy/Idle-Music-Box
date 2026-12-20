import { useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Headphones,
  Link2,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useListenTogetherStore } from "@/stores/useListenTogetherStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useToastStore } from "@/stores/useToastStore";

export function ListenTogetherModal() {
  const isOpen = useListenTogetherStore((s) => s.isModalOpen);
  const setOpen = useListenTogetherStore((s) => s.setModalOpen);
  const ltState = useListenTogetherStore((s) => s.state);
  const busy = useListenTogetherStore((s) => s.busy);
  const createRoom = useListenTogetherStore((s) => s.createRoom);
  const joinRoom = useListenTogetherStore((s) => s.joinRoom);
  const attachExisting = useListenTogetherStore((s) => s.attachExisting);
  const leaveRoom = useListenTogetherStore((s) => s.leaveRoom);

  const user = useNeteaseStore((s) => s.user);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const showToast = useToastStore((s) => s.showToast);

  const [inviteText, setInviteText] = useState("");
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const copyShareUrl = async () => {
    const text = ltState.shareUrl || ltState.roomId;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast("已复制一起听邀请链接，可直接发给好友", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("复制失败，请手动选中复制", "error");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-400/15 text-teal-300">
              <Headphones className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">网易云一起听</h3>
              <p className="text-[11px] text-white/45">
                {ltState.inRoom
                  ? "同步进行中 · 潜行模式不断线"
                  : "与好友共享歌单与播放进度"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {!user ? (
            <div className="space-y-4 rounded-2xl bg-white/5 p-5 text-center">
              <p className="text-xs leading-relaxed text-white/70">
                「一起听」需要绑定你的网易云音乐账号，才能创建房间或加入好友的同步听歌会话。
              </p>
              <button
                onClick={() => {
                  setOpen(false);
                  setLoginModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-400/20 px-4 py-2 text-xs font-semibold text-teal-200 ring-1 ring-teal-300/35 transition hover:bg-teal-400/30"
              >
                <LogIn className="h-3.5 w-3.5" />
                先去扫码登录网易云
              </button>
            </div>
          ) : ltState.inRoom ? (
            <>
              {/* Active Room Banner */}
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                    {ltState.status === "WAIT"
                      ? "等待好友加入中"
                      : "一起听同步中"}
                  </span>
                  <span className="font-mono text-[11px] text-white/45">
                    ID: {ltState.roomId}
                  </span>
                </div>

                {/* Members */}
                <div className="mt-4 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-white/50 uppercase">
                    <Users className="h-3.5 w-3.5" />
                    房间成员 ({ltState.members.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ltState.members.map((m) => (
                      <div
                        key={m.userId}
                        className="flex items-center gap-2 rounded-full bg-white/10 py-1 pr-3 pl-1"
                      >
                        {m.avatarUrl ? (
                          <img
                            src={`${m.avatarUrl}?param=64y64`}
                            alt={m.nickname}
                            className="h-6 w-6 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold text-white">
                            {m.nickname.slice(0, 1)}
                          </span>
                        )}
                        <span className="text-xs font-medium text-white/90">
                          {m.nickname}
                        </span>
                        {m.isCreator && (
                          <Crown className="h-3 w-3 text-amber-300" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Share Invite Link */}
              {ltState.shareUrl && (
                <div className="space-y-2 rounded-2xl bg-white/5 p-4">
                  <p className="text-xs font-semibold text-white/80">
                    邀请链接（支持发给手机网易云或本客户端好友）
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={ltState.shareUrl}
                      className="flex-1 truncate rounded-lg bg-white/8 px-3 py-2 font-mono text-[11px] text-white/75 focus:outline-none"
                    />
                    <button
                      onClick={() => void copyShareUrl()}
                      className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-teal-400/20 px-3 py-2 text-xs font-semibold text-teal-200 transition hover:bg-teal-400/30"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "已复制" : "复制"}
                    </button>
                  </div>
                </div>
              )}

              {/* Leave Room */}
              <button
                disabled={busy}
                onClick={() => void leaveRoom()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-rose-500/20 py-2.5 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30 transition hover:bg-rose-500/30 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                {busy ? "正在退出..." : "退出一起听房间"}
              </button>
            </>
          ) : (
            <>
              {/* Create Room */}
              <button
                disabled={busy}
                onClick={() => void createRoom()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-400/25 via-sky-400/25 to-indigo-400/25 py-3 text-xs font-bold text-white ring-1 ring-teal-300/35 transition hover:brightness-115 disabled:opacity-50"
              >
                <Plus className="h-4 w-4 text-teal-300" />
                {busy ? "正在创建房间..." : "创建新的一起听房间"}
              </button>

              {/* Join Room via Invite Link / Room ID */}
              <div className="space-y-2.5 rounded-2xl bg-white/5 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                  <Link2 className="h-3.5 w-3.5 text-sky-300" />
                  通过邀请链接或房间号加入
                </p>
                <textarea
                  rows={2}
                  value={inviteText}
                  onChange={(e) => setInviteText(e.target.value)}
                  placeholder="粘贴好友发来的网易云一起听分享文案、链接，或直接输入房间 ID"
                  className="w-full resize-none rounded-xl bg-white/8 px-3 py-2 text-xs text-white placeholder-white/35 focus:bg-white/12 focus:outline-none"
                />
                <button
                  disabled={busy || !inviteText.trim()}
                  onClick={() => {
                    void joinRoom(inviteText).then(() => setInviteText(""));
                  }}
                  className="w-full cursor-pointer rounded-xl bg-white/14 py-2 text-xs font-semibold text-white transition hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  加入房间
                </button>
              </div>

              {/* Attach Existing Mobile Session */}
              <button
                disabled={busy}
                onClick={() => void attachExisting()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/6 py-2.5 text-xs font-medium text-white/75 transition hover:bg-white/12 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                检测并接管账号当前已在进行的房间
              </button>
            </>
          )}

          {/* Privacy & Lightweight Guardrail Note */}
          <div className="flex items-start gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-[11px] leading-relaxed text-white/45">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/75" />
            <span>
              仅在进入房间期间低频同步状态，离开即零后台轮询；绝不读取你的私信记录；切入潜行模式打游戏期间依然不断线。
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
