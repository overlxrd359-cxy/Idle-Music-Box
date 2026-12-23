import { AlertTriangle, CheckCircle2, LogOut, RefreshCw, Smartphone, User, X } from "lucide-react";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { parseAppError } from "@/lib/errors";
import { evaluateQqSessionHealth, qqLoginMethodLabel } from "@/lib/qqSession";
import { isTauriEnv, neteaseApi, qqApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { type QqAuthMethod, useQqStore } from "@/stores/useQqStore";

type ProviderTab = "netease" | "qq";

export function QrLoginModal() {
  const isOpen = useNeteaseStore((s) => s.isLoginModalOpen);
  const setOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const ncmUser = useNeteaseStore((s) => s.user);
  const initNetease = useNeteaseStore((s) => s.initNetease);
  const logoutNetease = useNeteaseStore((s) => s.logout);

  const activeProvider = useAppStore((s) => s.activeProvider);
  const setActiveProvider = useAppStore((s) => s.setActiveProvider);

  const qqUser = useQqStore((s) => s.user);
  const initQq = useQqStore((s) => s.initQq);
  const logoutQq = useQqStore((s) => s.logout);
  const setPreferredTab = useQqStore((s) => s.setPreferredLoginTab);
  const setPreferredAuthMethod = useQqStore((s) => s.setPreferredAuthMethod);

  const [tab, setTab] = useState<ProviderTab>(() => useQqStore.getState().preferredLoginTab);
  const [qqMethod, setQqMethod] = useState<QqAuthMethod>(
    () => useQqStore.getState().preferredAuthMethod,
  );
  const [forceRescanQq, setForceRescanQq] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [statusText, setStatusText] = useState("正在生成登录二维码...");
  const [qrPhase, setQrPhase] = useState<"waiting" | "confirming" | "confirmed" | "expired">(
    "waiting",
  );
  const [scannedNick, setScannedNick] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const flowGenRef = useRef<number>(0);

  const clearPoll = useCallback(() => {
    flowGenRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Initialize modal state only when opening so switching tabs/QR methods never resets forceRescanQq
  useEffect(() => {
    if (!isOpen) return;
    setTab(useQqStore.getState().preferredLoginTab);
    setQqMethod(useQqStore.getState().preferredAuthMethod);
    setForceRescanQq(false);
  }, [isOpen]);

  const startNeteaseQrFlow = useCallback(async () => {
    clearPoll();
    const myGen = flowGenRef.current;
    setQrDataUrl("");
    setErrorMsg(null);
    setScannedNick(null);
    setQrPhase("waiting");
    setStatusText("正在向网易云申请二维码...");

    if (!isTauriEnv()) {
      setErrorMsg("请通过桌面端启动以使用纯 Rust 原生扫码登录");
      return;
    }

    try {
      const { unikey, qrUrl } = await neteaseApi.getQrKey();
      if (flowGenRef.current !== myGen) return;
      const dataUrl = await QRCode.toDataURL(qrUrl, {
        width: 220,
        margin: 2,
        color: { dark: "#090a0f", light: "#ffffff" },
      });
      if (flowGenRef.current !== myGen) return;
      setQrDataUrl(dataUrl);
      setStatusText("请打开手机「网易云音乐 App」扫一扫登录");

      const pollOnce = async () => {
        if (flowGenRef.current !== myGen) return;
        try {
          const res = await neteaseApi.checkQrStatus(unikey);
          if (flowGenRef.current !== myGen) return;
          if (res.code === 800) {
            setQrPhase("expired");
            setStatusText("二维码已过期，请点击刷新");
            return;
          }
          if (res.code === 801) {
            setQrPhase("waiting");
            setStatusText("请打开手机「网易云音乐 App」扫一扫登录");
          } else if (res.code === 802) {
            setQrPhase("confirming");
            setScannedNick(res.nickname);
            setStatusText("已扫码，请在手机上点击「确认登录」");
          } else if (res.code === 803) {
            setQrPhase("confirmed");
            setStatusText("登录成功！正在同步你的网易云歌单...");
            await initNetease();
            setActiveProvider("netease");
            timerRef.current = window.setTimeout(() => setOpen(false), 700);
            return;
          }
        } catch (err) {
          if (flowGenRef.current !== myGen) return;
          setErrorMsg(parseAppError(err).message);
        }
        if (flowGenRef.current === myGen) {
          timerRef.current = window.setTimeout(() => void pollOnce(), 2000);
        }
      };

      timerRef.current = window.setTimeout(() => void pollOnce(), 2000);
    } catch (err) {
      if (flowGenRef.current !== myGen) return;
      setErrorMsg(`获取二维码失败：${parseAppError(err).message}`);
    }
  }, [clearPoll, initNetease, setActiveProvider, setOpen]);

  const startQqQrFlow = useCallback(
    async (method: QqAuthMethod) => {
      clearPoll();
      const myGen = flowGenRef.current;
      setQrDataUrl("");
      setErrorMsg(null);
      setScannedNick(null);
      setQrPhase("waiting");
      setStatusText(
        method === "wechat" ? "正在获取微信授权二维码..." : "正在获取手机 QQ 登录二维码...",
      );

      if (!isTauriEnv()) {
        setErrorMsg("请通过桌面端启动以使用纯 Rust 原生扫码登录");
        return;
      }

      try {
        const { qrKey, qrImageDataUrl } =
          method === "wechat" ? await qqApi.initWxQrLogin() : await qqApi.initQrLogin();
        if (flowGenRef.current !== myGen) return;

        setQrDataUrl(qrImageDataUrl);
        setStatusText(
          method === "wechat"
            ? "请打开手机「微信」扫一扫授权登录 QQ 音乐"
            : "请打开手机「QQ」扫一扫授权登录 QQ 音乐",
        );

        const pollDelayMs = method === "wechat" ? 400 : 2000;

        const pollOnce = async () => {
          if (flowGenRef.current !== myGen) return;
          try {
            const res =
              method === "wechat"
                ? await qqApi.checkWxQrStatus(qrKey)
                : await qqApi.checkQrStatus(qrKey);
            if (flowGenRef.current !== myGen) return;

            if (res.status === "expired") {
              setQrPhase("expired");
              setStatusText(res.message || "二维码已过期，请点击刷新");
              return;
            }
            if (res.status === "confirming") {
              setQrPhase("confirming");
              setStatusText(
                res.message ||
                  (method === "wechat"
                    ? "已扫码，请在手机微信上点击「允许」确认登录"
                    : "已扫码，请在手机 QQ 上确认登录"),
              );
            } else if (res.status === "confirmed") {
              setQrPhase("confirmed");
              setStatusText("QQ 音乐登录成功！正在同步你的我喜欢与歌单...");
              setForceRescanQq(false);
              await initQq();
              setActiveProvider("qq");
              timerRef.current = window.setTimeout(() => setOpen(false), 700);
              return;
            } else {
              setQrPhase("waiting");
              setStatusText(
                method === "wechat"
                  ? "请打开手机「微信」扫一扫授权登录 QQ 音乐"
                  : "请打开手机「QQ」扫一扫授权登录 QQ 音乐",
              );
            }
          } catch (err) {
            if (flowGenRef.current !== myGen) return;
            setErrorMsg(parseAppError(err).message);
          }
          if (flowGenRef.current === myGen) {
            timerRef.current = window.setTimeout(() => void pollOnce(), pollDelayMs);
          }
        };

        timerRef.current = window.setTimeout(() => void pollOnce(), pollDelayMs);
      } catch (err) {
        if (flowGenRef.current !== myGen) return;
        setErrorMsg(
          `${method === "wechat" ? "获取微信二维码失败" : "获取 QQ 二维码失败"}：${parseAppError(err).message}`,
        );
      }
    },
    [clearPoll, initQq, setActiveProvider, setOpen],
  );

  const qqSessionHealth = evaluateQqSessionHealth(qqUser);
  const qqNeedsScan = !qqUser || qqSessionHealth.status === "expired" || forceRescanQq;

  useEffect(() => {
    if (!isOpen) {
      clearPoll();
      return;
    }
    if (tab === "netease" && !ncmUser) {
      void startNeteaseQrFlow();
    } else if (tab === "qq" && qqNeedsScan) {
      void startQqQrFlow(qqMethod);
    } else {
      clearPoll();
      setErrorMsg(null);
    }
    return () => clearPoll();
  }, [isOpen, tab, ncmUser, qqNeedsScan, qqMethod, startNeteaseQrFlow, startQqQrFlow, clearPoll]);

  if (!isOpen) return null;

  const showLoggedInCard = tab === "netease" ? Boolean(ncmUser) : Boolean(qqUser && !qqNeedsScan);
  const activeUser = tab === "netease" ? ncmUser : qqUser;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">双平台账号中心</h3>
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Platform Tabs */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-white/6 p-1">
          <button
            type="button"
            onClick={() => {
              setTab("netease");
              setPreferredTab("netease");
            }}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === "netease"
                ? "bg-white/16 text-white shadow-sm"
                : "text-white/55 hover:text-white/85"
            }`}
          >
            <span>网易云音乐</span>
            {ncmUser && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("qq");
              setPreferredTab("qq");
            }}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === "qq"
                ? "bg-white/16 text-white shadow-sm"
                : "text-white/55 hover:text-white/85"
            }`}
          >
            <span>QQ 音乐</span>
            {qqUser && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  qqSessionHealth.status === "expired"
                    ? "bg-amber-400"
                    : qqSessionHealth.status === "expiring_soon"
                      ? "bg-amber-300"
                      : "bg-emerald-400"
                }`}
              />
            )}
          </button>
        </div>

        {showLoggedInCard && activeUser ? (
          <div className="space-y-5 py-2">
            <div className="flex flex-col items-center">
              {activeUser.avatarUrl ? (
                <img
                  src={
                    tab === "netease"
                      ? `${activeUser.avatarUrl}?param=160y160`
                      : activeUser.avatarUrl
                  }
                  alt={activeUser.nickname}
                  className={`h-20 w-20 rounded-full object-cover ring-2 ${
                    tab === "qq" ? "ring-emerald-400/55" : "ring-teal-400/50"
                  }`}
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 ring-2 ring-emerald-400/45">
                  <User className="h-8 w-8 text-white/75" />
                </span>
              )}
              <p className="mt-3 text-lg font-bold text-white">{activeUser.nickname}</p>
              {tab === "netease" && ncmUser ? (
                <>
                  <p className="mt-0.5 text-xs text-white/50">
                    {ncmUser.vipType > 0 ? "黑胶 VIP 会员" : "网易云音乐账号"}
                  </p>
                  {ncmUser.signature && (
                    <p className="mt-2 line-clamp-2 text-xs text-white/45">{ncmUser.signature}</p>
                  )}
                </>
              ) : qqUser ? (
                <div className="mt-1 space-y-1">
                  <p className="text-[11px] font-medium text-white/50">
                    {qqLoginMethodLabel(qqUser.loginType)}
                  </p>
                  <p
                    className={`text-xs ${
                      qqSessionHealth.status === "expiring_soon"
                        ? "font-semibold text-amber-300"
                        : "text-emerald-300/80"
                    }`}
                  >
                    {qqSessionHealth.summary}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {activeProvider === tab ? (
                <div className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500/18 py-2.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
                  <CheckCircle2 className="h-4 w-4" />
                  当前正在使用此平台
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveProvider(tab);
                    setOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 transition hover:bg-white/90"
                >
                  切换为当前使用平台（{tab === "netease" ? "网易云音乐" : "QQ 音乐"}）
                </button>
              )}

              {tab === "qq" && (
                <button
                  type="button"
                  onClick={() => setForceRescanQq(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white/85 transition hover:bg-white/16"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  切换 QQ / 微信扫码或提前续签
                </button>
              )}

              <button
                onClick={async () => {
                  if (tab === "netease") {
                    await logoutNetease();
                    if (qqUser && !qqUser.isExpired) {
                      setActiveProvider("qq");
                    }
                    void startNeteaseQrFlow();
                  } else {
                    await logoutQq();
                    setForceRescanQq(false);
                    if (ncmUser) {
                      setActiveProvider("netease");
                    }
                    void startQqQrFlow(qqMethod);
                  }
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-500/20 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
              >
                <LogOut className="h-4 w-4" />
                退出{tab === "netease" ? "网易云" : " QQ 音乐"}账号
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-4 py-1">
            {tab === "qq" && qqUser && qqSessionHealth.status === "expired" && (
              <div className="flex w-full items-center gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-left text-[11px] font-medium text-amber-200 ring-1 ring-amber-400/30">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                <span>上次登录（{qqUser.nickname}）已过期，请直接重新扫码续签</span>
              </div>
            )}

            {tab === "qq" && (
              <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-white/6 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setQqMethod("qq");
                    setPreferredAuthMethod("qq");
                  }}
                  className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
                    qqMethod === "qq"
                      ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/35"
                      : "text-white/55 hover:text-white/85"
                  }`}
                >
                  手机 QQ 扫码
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQqMethod("wechat");
                    setPreferredAuthMethod("wechat");
                  }}
                  className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition ${
                    qqMethod === "wechat"
                      ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/35"
                      : "text-white/55 hover:text-white/85"
                  }`}
                >
                  微信扫码
                </button>
              </div>
            )}

            <div className="relative flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-xl">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={
                    tab === "netease"
                      ? "NetEase QR Code"
                      : qqMethod === "wechat"
                        ? "WeChat QR Code for QQ Music"
                        : "QQ Music QR Code"
                  }
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-500">加载中...</div>
              )}

              {qrPhase === "expired" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 backdrop-blur-xs">
                  <button
                    onClick={() =>
                      void (tab === "netease" ? startNeteaseQrFlow() : startQqQrFlow(qqMethod))
                    }
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    刷新二维码
                  </button>
                </div>
              )}

              {qrPhase === "confirmed" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-950/85">
                  <CheckCircle2 className="h-12 w-12 text-emerald-400" />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-white/85">
                <Smartphone
                  className={`h-3.5 w-3.5 ${tab === "qq" ? "text-emerald-300" : "text-teal-300"}`}
                />
                {statusText}
              </p>
              {scannedNick && (
                <p className="text-xs font-semibold text-teal-300">欢迎回来，{scannedNick}</p>
              )}
              {errorMsg && <p className="mt-1 text-xs text-rose-300">{errorMsg}</p>}
            </div>

            {tab === "qq" && forceRescanQq && qqUser && qqSessionHealth.status !== "expired" && (
              <button
                type="button"
                onClick={() => setForceRescanQq(false)}
                className="cursor-pointer text-xs font-medium text-white/55 underline-offset-2 hover:text-white hover:underline"
              >
                返回当前账号信息
              </button>
            )}

            <p className="text-[11px] leading-relaxed text-white/40">
              {tab === "qq"
                ? "支持手机 QQ 或微信官方授权登录；凭据仅加密保存在本机，会话约 72 小时有效。"
                : "登录凭证仅加密保存在本机，不会上传至任何第三方服务器。"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
