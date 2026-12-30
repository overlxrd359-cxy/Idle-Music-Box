import { Plus, X } from "lucide-react";
import { useState } from "react";
import { NordicSwitch } from "@/components/ui/NordicSwitch";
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
    <div className="divide-y divide-white/[0.06]">
      <div className="flex items-center justify-between gap-4 pb-4">
        <div>
          <p className="text-xs font-semibold text-white">进入游戏自动潜行</p>
          <p className="mt-0.5 text-[11px] text-white/45">
            {platform?.gameGuardSupported
              ? "检测到游戏时收起界面，音乐不断"
              : "仅在 Windows 平台自动生效"}
          </p>
        </div>
        <NordicSwitch
          checked={settings.autoStealthOnGame}
          onChange={(checked) =>
            onPersist({
              ...settings,
              autoStealthOnGame: checked,
            })
          }
          ariaLabel="进入游戏自动潜行"
        />
      </div>

      <div className="flex items-center justify-between gap-4 py-4">
        <div>
          <p className="text-xs font-semibold text-white">识别全屏游戏</p>
          <p className="mt-0.5 text-[11px] text-white/45">独占或无边框全屏时自动休眠界面</p>
        </div>
        <NordicSwitch
          checked={settings.detectFullscreen}
          onChange={(checked) =>
            onPersist({
              ...settings,
              detectFullscreen: checked,
            })
          }
          ariaLabel="识别全屏游戏"
        />
      </div>

      <div className="space-y-3 pt-4">
        <p className="text-xs font-semibold text-white/80">窗口化游戏进程</p>
        <div className="flex flex-wrap gap-1.5">
          {settings.gameProcesses.map((proc) => (
            <span
              key={proc}
              className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1 font-mono text-[11px] text-white/80"
            >
              {proc}
              <button
                type="button"
                onClick={() => removeProcess(proc)}
                className="cursor-pointer text-white/45 hover:text-rose-300"
                aria-label={`移除 ${proc}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newProc}
            onChange={(e) => setNewProc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addProcess();
            }}
            placeholder="进程名，如 EldenRing.exe"
            className="flex-1 rounded-lg bg-white/8 px-3 py-1.5 font-mono text-xs text-white placeholder-white/35 focus:bg-white/12 focus:outline-none"
          />
          <button
            type="button"
            onClick={addProcess}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <Plus className="h-3.5 w-3.5" />
            添加
          </button>
        </div>
      </div>
    </div>
  );
}
