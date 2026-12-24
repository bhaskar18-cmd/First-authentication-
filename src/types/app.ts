export type AppTab = 'play' | 'chat' | 'auth' | 'settings';

export type GameState = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type SpeedPreset = 'relaxed' | 'standard' | 'turbo';

export interface AppSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  wrapWalls: boolean;
  speed: SpeedPreset;
}

export interface ChatMessage {
  id: string;
  text: string;
  uid: string;
  displayName: string;
  photoURL: string | null;
  createdAt: number | null;
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isLocalPreview?: boolean;
}

export const APP_IDENTITY = {
  appName: 'Viper',
  packageId: 'com.bhaskar.viper',
  configPath: 'capacitor.config.ts',
} as const;
