/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Gamepad2, MessageSquare, Settings, User } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ChatScreen } from './components/ChatScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SnakeArena } from './components/SnakeArena';
import { auth, isFirebaseConfigured } from './firebase';
import {
  registerPushNotificationsForUser,
  syncUserProfileToFirestore,
  type PushRegistrationStatus,
} from './services/pushNotifications';
import {
  APP_IDENTITY,
  type AppSettings,
  type AppTab,
  type AppUser,
} from './types/app';

const SETTINGS_STORAGE_KEY = 'viper_settings_v1';
const HIGH_SCORE_KEY = 'viper_high_score_v1';
const LOCAL_USER_KEY = 'viper_local_user_v1';

const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  wrapWalls: false,
  speed: 'standard',
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function loadLocalUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppUser;
  } catch {
    return null;
  }
}

const TABS: { id: AppTab; label: string; Icon: typeof Gamepad2 }[] = [
  { id: 'play', label: 'Play', Icon: Gamepad2 },
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'auth', label: 'Auth', Icon: User },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('play');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [highScore, setHighScore] = useState<number>(() => loadHighScore());
  const [pushStatus, setPushStatus] = useState<PushRegistrationStatus | null>(null);
  const [user, setUser] = useState<AppUser | null>(() =>
    isFirebaseConfigured ? null : loadLocalUser()
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;

    let cleanupPush: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (cleanupPush) {
        cleanupPush();
        cleanupPush = null;
      }

      if (fbUser) {
        const nextUser: AppUser = {
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
        };
        setUser(nextUser);
        void syncUserProfileToFirestore(nextUser);
        void registerPushNotificationsForUser(fbUser.uid, setPushStatus).then((fn) => {
          cleanupPush = fn;
        });
      } else {
        setUser(null);
        setPushStatus(null);
      }
    });

    return () => {
      unsubscribe();
      if (cleanupPush) cleanupPush();
    };
  }, []);

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleHighScoreChange = (nextScore: number) => {
    setHighScore(nextScore);
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(nextScore));
    } catch {
      // Ignore storage errors
    }
  };

  const handleResetHighScore = () => {
    setHighScore(0);
    try {
      localStorage.setItem(HIGH_SCORE_KEY, '0');
    } catch {
      // Ignore storage errors
    }
  };

  const handleLocalPreviewSignIn = (email: string) => {
    const previewUser: AppUser = {
      uid: `preview-${Date.now()}`,
      email,
      displayName: email.split('@')[0],
      photoURL: null,
      isLocalPreview: true,
    };
    setUser(previewUser);
    try {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(previewUser));
    } catch {
      // Ignore storage errors
    }
  };

  const handleLocalPreviewSignOut = () => {
    setUser(null);
    setPushStatus(null);
    try {
      localStorage.removeItem(LOCAL_USER_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-dvh bg-[#0B0F14] text-slate-100 flex flex-col">
      {/* Sticky Top Header (Mobile compact 52px / Desktop 3-zone contract) */}
      <header className="sticky top-0 z-30 pt-safe bg-[#0B0F14]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto h-[52px] md:h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-emerald-400 transition-colors"
          >
            {APP_IDENTITY.appName}
          </button>

          {/* Zone 2 (Desktop): Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary Navigation">
            {TABS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-emerald-400 border-emerald-400'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Contextual Action / Profile */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('auth')}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#131922] hover:bg-[#1C2533] border border-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors"
            >
              {user ? user.displayName || user.email?.split('@')[0] || 'Profile' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-10">
        {activeTab === 'play' && (
          <SnakeArena
            settings={settings}
            highScore={highScore}
            onHighScoreChange={handleHighScoreChange}
          />
        )}
        {activeTab === 'chat' && <ChatScreen user={user} />}
        {activeTab === 'auth' && (
          <AuthScreen
            user={user}
            pushStatus={pushStatus}
            onLocalPreviewSignIn={handleLocalPreviewSignIn}
            onLocalPreviewSignOut={handleLocalPreviewSignOut}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsScreen
            settings={settings}
            highScore={highScore}
            onUpdateSettings={handleUpdateSettings}
            onResetHighScore={handleResetHighScore}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Natural Thumb Zone, <=60px) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0F14]/95 backdrop-blur-md border-t border-slate-800/90 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] max-w-md mx-auto">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

