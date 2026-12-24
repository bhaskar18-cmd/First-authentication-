import React, { useState } from 'react';
import { Check, Copy, RotateCcw, Smartphone, Volume2, VolumeX, Vibrate } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase';
import { APP_IDENTITY, type AppSettings, type SpeedPreset } from '../types/app';

interface SettingsScreenProps {
  settings: AppSettings;
  highScore: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetHighScore: () => void;
}

const SPEED_OPTIONS: { value: SpeedPreset; label: string }[] = [
  { value: 'relaxed', label: 'Relaxed' },
  { value: 'standard', label: 'Standard' },
  { value: 'turbo', label: 'Turbo' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  highScore,
  onUpdateSettings,
  onResetHighScore,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyPackageId = async () => {
    try {
      await navigator.clipboard.writeText(APP_IDENTITY.packageId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in some contexts
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-5">
      {/* Gameplay & Device Preferences */}
      <section className="rounded-2xl bg-[#131922] border border-slate-800 divide-y divide-slate-800/90">
        <div className="p-4 sm:p-5">
          <h2 className="font-display text-base font-semibold text-white">Game Preferences</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Saved automatically on this device.
          </p>
        </div>

        {/* Speed Segmented Control */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-sm font-medium text-slate-100 block">Snake Speed</span>
            <span className="text-xs text-slate-400">Adjusts movement tick rate</span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B0F14] border border-slate-800 sm:w-[240px]">
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ speed: opt.value })}
                className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.speed === opt.value
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sound Toggle */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
          className="w-full min-h-[60px] px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#18202C] transition-colors"
        >
          <div className="flex items-center gap-3">
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-500 shrink-0" />
            )}
            <div>
              <span className="text-sm font-medium text-slate-100 block">Sound Effects</span>
              <span className="text-xs text-slate-400">Synthesized tones on turns and food</span>
            </div>
          </div>
          <span
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* Haptics Toggle */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
          className="w-full min-h-[60px] px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#18202C] transition-colors"
        >
          <div className="flex items-center gap-3">
            <Vibrate
              className={`w-5 h-5 shrink-0 ${
                settings.hapticsEnabled ? 'text-emerald-400' : 'text-slate-500'
              }`}
            />
            <div>
              <span className="text-sm font-medium text-slate-100 block">Haptic Feedback</span>
              <span className="text-xs text-slate-400">Subtle vibration on mobile devices</span>
            </div>
          </div>
          <span
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.hapticsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* Wall Wrap Toggle */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ wrapWalls: !settings.wrapWalls })}
          className="w-full min-h-[60px] px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#18202C] transition-colors"
        >
          <div>
            <span className="text-sm font-medium text-slate-100 block">Wrap Arena Edges</span>
            <span className="text-xs text-slate-400">
              Pass through edges instead of ending the run
            </span>
          </div>
          <span
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.wrapWalls ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.wrapWalls ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* High Score Reset */}
        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-sm font-medium text-slate-100 block">High Score</span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              Current best: {highScore}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetHighScore}
            disabled={highScore === 0}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C2533] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Score
          </button>
        </div>
      </section>

      {/* Capacitor & Firebase App Identity */}
      <section className="rounded-2xl bg-[#131922] border border-slate-800 p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
          <h2 className="font-display text-base font-semibold text-white">
            Capacitor & Firebase Info
          </h2>
        </div>

        <div className="flex flex-col divide-y divide-slate-800/80 text-xs">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-400">App Name</span>
            <span className="text-slate-100 font-medium">{APP_IDENTITY.appName}</span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-400">Android Package ID</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-emerald-400">{APP_IDENTITY.packageId}</span>
              <button
                type="button"
                onClick={handleCopyPackageId}
                aria-label="Copy Android package ID"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1C2533] hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-400">Config File</span>
            <span className="font-mono text-slate-300">{APP_IDENTITY.configPath}</span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-400">Firebase Modular SDK</span>
            <span className={isFirebaseConfigured ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
              {isFirebaseConfigured ? 'Configured' : 'Awaiting VITE_FIREBASE_* env'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
