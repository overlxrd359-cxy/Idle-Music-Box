import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { CheckCircle2, LogOut, RefreshCw, Smartphone, X } from "lucide-react";
import { isTauriEnv, neteaseApi } from "@/lib/tauri";
import { useNeteaseStore } from "@/stores/useNeteaseStore";

export function QrLoginModal() {
  const isOpen = useNeteaseStore((s) => s.isLoginModalOpen);
  const setOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const user = useNeteaseStore((s) => s.user);
  const initNetease = useNeteaseStore((s) => s.initNetease);
  const logout = useNeteaseStore((s) => s.logout);

  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [statusText, setStatusText] = useState("正在生成网易云登录二维码...");
  const [statusCode, setStatusCode] = useState<number>(801);
  const [scannedNick, setScannedNick] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearPoll = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startQrFlow = async () => {
    clearPoll();
    setErrorMsg(null);
    setScannedNick(null);
    setStatusCode(801);
    setStatusText("正在向网易云申请二维码...");

    if (!isTauriEnv()) {
      setErrorMsg("请通过 pnpm tauri dev 启动桌面端以使用纯 Rust 原生网易云扫码登录");
      return;
    }

    try {
      const { unikey, qrUrl } = await neteaseApi.getQrKey();
      const dataUrl = await QRCode.toDataURL(qrUrl, {
        width: 220,
        margin: 2,
        color: { dark: "#090a0f", light: "#ffffff" },
      });
      setQrDataUrl(dataUrl);
      setStatusText("请打开手机「网易云音乐 App」扫一扫登录");

      timerRef.current = window.setInterval(async () => {
        try {
          const res = await neteaseApi.checkQrStatus(unikey);
          setStatusCode(res.code);
          if (res.code === 800) {
            setStatusText("二维码已过期，请点击刷新");
            clearPoll();
          } else if (res.code === 801) {
            setStatusText("请打开手机「网易云音乐 App」扫一扫登录");
          } else if (res.code === 802) {
            setScannedNick(res.nickname);
            setStatusText("已扫码，请在手机上点击「确认登录」");
          } else if (res.code === 803) {
            setStatusText("登录成功！正在同步你的歌单与听歌记录...");
            clearPoll();
            await initNetease();
            setTimeout(() => setOpen(false), 700);
          }
        } catch (err) {
          setErrorMsg(String(err));
        }
      }, 2000);
    } catch (err) {
      setErrorMsg(`获取二维码失败：${String(err)}`);
    }
  };

  useEffect(() => {
    if (isOpen && !user) {
      void startQrFlow();
    }
    return () => clearPoll();
  }, [isOpen, user]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            {user ? "网易云音乐账号" : "扫码登录网易云音乐"}
          </h3>
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="space-y-5 py-2">
            <div className="flex flex-col items-center">
              <img
                src={`${user.avatarUrl}?param=160y160`}
                alt={user.nickname}
                className="h-20 w-20 rounded-full object-cover ring-2 ring-teal-400/50"
              />
              <p className="mt-3 text-lg font-bold text-white">{user.nickname}</p>
              <p className="mt-0.5 text-xs text-white/50">
                {user.vipType > 0 ? "黑胶 VIP 会员" : "普通用户"} · 纯 Rust 原生直连
              </p>
              {user.signature && (
                <p className="mt-2 line-clamp-2 text-xs text-white/45">
                  {user.signature}
                </p>
              )}
            </div>

            <button
              onClick={async () => {
                await logout();
                void startQrFlow();
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-500/20 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
            >
              <LogOut className="h-4 w-4" />
              退出当前账号
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-4 py-2">
            <div className="relative flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-xl">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="NetEase QR Code" className="h-full w-full" />
              ) : (
                <div className="text-xs text-slate-500">加载中...</div>
              )}

              {statusCode === 800 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 backdrop-blur-xs">
                  <button
                    onClick={() => void startQrFlow()}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    刷新二维码
                  </button>
                </div>
              )}

              {statusCode === 803 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-950/85">
                  <CheckCircle2 className="h-12 w-12 text-emerald-400" />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-white/85">
                <Smartphone className="h-3.5 w-3.5 text-teal-300" />
                {statusText}
              </p>
              {scannedNick && (
                <p className="text-xs font-semibold text-teal-300">
                  欢迎回来，{scannedNick}
                </p>
              )}
              {errorMsg && (
                <p className="mt-1 text-xs text-rose-300">{errorMsg}</p>
              )}
            </div>

            <p className="text-[11px] leading-relaxed text-white/40">
              凭证仅保存在你本机应用数据目录，纯 Rust 直连官方接口，零 Node.js 内存占用。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
