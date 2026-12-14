import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { PlayerSnapshot, PlayMode } from "@/types/player";

export const playerApi = {
  getState: () => invoke<PlayerSnapshot>("get_player_state"),
  addLocalFiles: (paths: string[]) =>
    invoke<PlayerSnapshot>("add_local_files", { paths }),
  playIndex: (index: number) =>
    invoke<PlayerSnapshot>("play_index", { index }),
  togglePlay: () => invoke<PlayerSnapshot>("toggle_play"),
  nextTrack: () => invoke<PlayerSnapshot>("next_track"),
  prevTrack: () => invoke<PlayerSnapshot>("prev_track"),
  seekTrack: (seconds: number) =>
    invoke<PlayerSnapshot>("seek_track", { seconds }),
  setVolume: (volume: number) =>
    invoke<PlayerSnapshot>("set_volume", { volume }),
  setCrossfade: (seconds: number) =>
    invoke<PlayerSnapshot>("set_crossfade", { seconds }),
  setPlayMode: (mode: PlayMode) =>
    invoke<PlayerSnapshot>("set_play_mode", { mode }),
  toggleLike: (trackId: string) =>
    invoke<PlayerSnapshot>("toggle_like", { trackId }),
  clearQueue: () => invoke<PlayerSnapshot>("clear_queue"),
  enterStealthMode: () => invoke<void>("enter_stealth_mode"),

  async pickLocalAudioFiles(): Promise<string[]> {
    const selected = await open({
      multiple: true,
      filters: [
        {
          name: "Audio Files",
          extensions: ["mp3", "flac", "wav", "ogg", "m4a", "aac"],
        },
      ],
    });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  },
};
