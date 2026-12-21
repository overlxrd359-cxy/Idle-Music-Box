import { Gamepad2, Plus, X } from "lucide-react";
import { useState } from "react";
import type { AppSettingsDto, PlatformInfoDto } from "@/lib/tauri";

interface GameGuardSectionProps {
  settings: AppSettingsDto;
  platform: PlatformInfoDto | null;
  onPersist: (next: AppSettingsDto) => void;
}

export function GameGuardSection({ settings, platform, onPersist }: GameGuardSectionProps) {
  const [newProc, setNewProc] = useState("");

  const addProcess = () => {
    const trimmed = newProc.trim();
    if (!trimmed) return;
    if (settings.gameProcesses.includes(trimmed)) {
      setNewProc("");
      return;
    }
    onPersist({
      ...settings,
      gameProcesses: [...settings.gameProcesses, trimmed],
    });
    setNewProc("");
  };

  const removeProcess = (name: string) => {
    onPersist({
      ...settings,
      gameProcesses: settings.gameProcesses.filter((p) => p !== name),
    });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
        <Gamepad2 className="h-4 w-4" />
        游戏自动潜行休眠
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
        <div>
          <p className="font-semibold text-white">进入游戏自动收起界面</p>
          <p className="text-xs text-white/50">
            {platform?.gameGuardSupported
              ? "游戏运行时自动释放界面内存与显卡占用，音乐持续播放"
              : "该选项将在 Windows 电脑上自动生效"}
          </p>
        </div>
        <input
          type="checkbox"
          checked={settings.autoStealthOnGame}
          onChange={(e) =>
            onPersist({
              ...settings,
              autoStealthOnGame: e.target.checked,
            })
          }
          className="h-4 w-4 cursor-pointer accent-teal-400"
        />
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
        <div>
          <p className="font-semibold text-white">自动识别全屏游戏</p>
          <p className="text-xs text-white/50">检测到全屏游戏时自动切入极轻潜行模式</p>
        </div>
        <input
          type="checkbox"
          checked={settings.detectFullscreen}
          onChange={(e) =>
            onPersist({
              ...settings,
              detectFullscreen: e.target.checked,
            })
          }
          className="h-4 w-4 cursor-pointer accent-teal-400"
        />
      </div>

      <div className="rounded-2xl bg-white/5 p-4">
        <p className="text-xs font-semibold text-white/85">
          窗口化游戏进程名单（检测到以下进程即自动潜行）
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {settings.gameProcesses.map((proc) => (
            <span
              key={proc}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white/80"
            >
              {proc}
              <button
                type="button"
                onClick={() => removeProcess(proc)}
                className="cursor-pointer text-white/45 hover:text-rose-300"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newProc}
            onChange={(e) => setNewProc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addProcess();
            }}
            placeholder="添加进程名，如 EldenRing.exe"
            className="flex-1 rounded-lg bg-white/8 px-3 py-1.5 font-mono text-xs text-white placeholder-white/35 focus:outline-none"
          />
          <button
            type="button"
            onClick={addProcess}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/22"
          >
            <Plus className="h-3.5 w-3.5" />
            添加
          </button>
        </div>
      </div>
    </section>
  );
}
