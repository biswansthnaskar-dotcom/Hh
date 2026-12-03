import { DEFAULT_SETTINGS, GameSettings, SaveSlotData } from './types';

const SETTINGS_KEY = 'last_watchtower_settings_v1';
const SAVES_KEY = 'last_watchtower_saves_v1';

export class SaveSystem {
  static loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  static saveSettings(settings: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  static listSaves(): SaveSlotData[] {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Record<string, SaveSlotData>;
      return Object.values(parsed).sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime(),
      );
    } catch {
      return [];
    }
  }

  static getSave(slotId: string): SaveSlotData | null {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, SaveSlotData>;
      return parsed[slotId] ?? null;
    } catch {
      return null;
    }
  }

  static getLatestSave(): SaveSlotData | null {
    const list = this.listSaves();
    return list.length > 0 ? list[0] : null;
  }

  static writeSave(data: SaveSlotData): void {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      const parsed: Record<string, SaveSlotData> = raw ? JSON.parse(raw) : {};
      parsed[data.slotId] = data;
      localStorage.setItem(SAVES_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore storage quota errors
    }
  }

  static deleteSave(slotId: string): void {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, SaveSlotData>;
      delete parsed[slotId];
      localStorage.setItem(SAVES_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore
    }
  }
}
