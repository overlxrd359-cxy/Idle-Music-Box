import { Check, Copy, Crown, Headphones, LogIn, LogOut, Plus, RefreshCw, X } from "lucide-react";
import { useState } from "react";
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
      showToast("邀请链接已复制", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("复制失败，请手动选中复制", "error");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel surface-enter flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Headphones className="theme-accent-text h-4 w-4" />
            <h3 className="text-sm font-bold text-white">一起听</h3>
            {ltState.inRoom && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {ltState.status === "WAIT" ? "等待加入" : "同步中"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-5 text-sm">
          {!user ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <p className="text-xs text-white/65">登录网易云账号后即可与好友同步听歌</p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setLoginModalOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" />
                扫码登录网易云
              </button>
            </div>
          ) : ltState.inRoom ? (
            <>
              {/* Members */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white/80">
                    房间成员 · {ltState.members.length}
                  </span>
                  <span className="font-mono text-[11px] text-white/40">{ltState.roomId}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ltState.members.map((m) => (
                    <div
                      key={m.userId}
                      className="flex items-center gap-2 rounded-full bg-white/8 py-1 pr-3 pl-1"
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
                      <span className="text-xs font-medium text-white/90">{m.nickname}</span>
                      {m.isCreator && <Crown className="h-3 w-3 text-amber-300" />}
                    </div>
                  ))}
                </div>
              </div>

              {/* Share Invite Link */}
              {ltState.shareUrl && (
                <div className="space-y-2 border-t border-white/8 pt-4">
                  <p className="text-xs font-medium text-white/70">邀请链接</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={ltState.shareUrl}
                      className="flex-1 truncate rounded-lg bg-white/8 px-3 py-2 font-mono text-[11px] text-white/75 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void copyShareUrl()}
                      className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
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
                type="button"
                disabled={busy}
                onClick={() => void leaveRoom()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-rose-500/18 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/28 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                {busy ? "正在退出..." : "退出房间"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void createRoom()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white py-2.5 text-xs font-bold text-slate-950 transition hover:opacity-92 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {busy ? "正在创建..." : "创建一起听房间"}
              </button>

              <div className="space-y-2.5 border-t border-white/8 pt-4">
                <textarea
                  rows={2}
                  value={inviteText}
                  onChange={(e) => setInviteText(e.target.value)}
                  placeholder="粘贴邀请链接、分享文案或房间 ID"
                  className="w-full resize-none rounded-lg bg-white/8 px-3 py-2 text-xs text-white placeholder-white/35 focus:bg-white/12 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !inviteText.trim()}
                    onClick={() => {
                      void joinRoom(inviteText).then(() => setInviteText(""));
                    }}
                    className="flex-1 cursor-pointer rounded-lg bg-white/12 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    加入房间
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void attachExisting()}
                    title="检测并接管手机端正在进行的一起听"
                    className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/6 px-3 py-2 text-xs font-medium text-white/75 transition hover:bg-white/12 hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                    接管现有
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
