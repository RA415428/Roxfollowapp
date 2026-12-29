import React, { useState } from 'react';
import { Palette, CheckCircle2, Sparkles } from 'lucide-react';
import { AdminConfig } from '../../types';

interface AdminAppThemeProps {
  config: AdminConfig;
  onUpdateConfig: (newConfig: AdminConfig) => void;
}

type ThemeId = 'A' | 'B' | 'C';

const THEME_OPTIONS: {
  id: ThemeId;
  name: string;
  tagline: string;
  swatch: string;
}[] = [
  {
    id: 'A',
    name: 'Neon Cyberpunk',
    tagline: 'Black background with cyan & magenta neon glow',
    swatch: 'linear-gradient(135deg, #00e5ff, #c026f7)'
  },
  {
    id: 'B',
    name: 'Gold Premium',
    tagline: 'Warm black with gold & bronze accents (current live theme)',
    swatch: 'linear-gradient(135deg, #f5c84c, #a9712c)'
  },
  {
    id: 'C',
    name: 'Vibrant Sunset',
    tagline: 'Deep indigo-black with orange \u2192 pink \u2192 purple gradient',
    swatch: 'linear-gradient(135deg, #ff7a45, #ff3d9a, #8b5cf6)'
  }
];

export const AdminAppTheme: React.FC<AdminAppThemeProps> = ({ config, onUpdateConfig }) => {
  const activeTheme: ThemeId = (config.appColorTheme as ThemeId) || 'B';
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleSelect = (id: ThemeId) => {
    if (id === activeTheme) return;
    onUpdateConfig({ ...config, appColorTheme: id });
    const picked = THEME_OPTIONS.find((t) => t.id === id);
    showToast(`${picked?.name} applied for all users \u2014 live now!`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 to-slate-900/60 border border-pink-500/30 rounded-3xl p-5 md:p-6 shadow-xl">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/25 border border-pink-400/40 shrink-0">
            <Palette className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">App Color Theme</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Pick a color theme below. It applies instantly for every user already using the app \u2014
              no new build or update needed. Navigation, buttons and screen layout never change, only colors.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {THEME_OPTIONS.map((theme) => {
          const isActive = theme.id === activeTheme;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => handleSelect(theme.id)}
              className={`text-left w-full rounded-3xl p-5 border-2 transition-all flex items-center gap-4 ${
                isActive
                  ? 'border-pink-500 bg-slate-900 shadow-lg shadow-pink-500/20'
                  : 'border-slate-800 bg-slate-900/60 hover:border-pink-500/50'
              }`}
            >
              <div
                className="w-16 h-16 rounded-2xl shrink-0 border border-white/10 shadow-inner"
                style={{ background: theme.swatch }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-black text-white text-sm">Option {theme.id} \u2014 {theme.name}</span>
                  {isActive && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> LIVE
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1">{theme.tagline}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-2 text-xs text-slate-500 bg-slate-900/40 border border-slate-800 rounded-2xl p-4">
        <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-pink-400" />
        <span>Tap any option to apply it immediately for all users. You can switch back and forth anytime, as many times as you want.</span>
      </div>

      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[999] bg-slate-900 border border-emerald-500/40 text-emerald-300 text-sm font-semibold px-5 py-3 rounded-2xl shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
