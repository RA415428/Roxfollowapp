import React, { useState } from 'react';
import { Palette, CheckCircle2, Sparkles, Plus, Trash2, Layers } from 'lucide-react';
import { AdminConfig, CustomServiceDef } from '../../types';
import { PlatformBadge, PlatformId, PLATFORM_LABELS } from '../ServiceIcon';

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

const PLATFORM_ORDER: PlatformId[] = ['facebook', 'whatsapp', 'youtube', 'telegram', 'instagram', 'twitter'];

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

  // --- Manage Services (fix31) ---
  const customServices: CustomServiceDef[] = config.customServices || [];
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPlatform, setNewPlatform] = useState<PlatformId>('facebook');
  const [newName, setNewName] = useState('');
  const [newSmmId, setNewSmmId] = useState('');
  const [newRate, setNewRate] = useState('100');
  const [newMin, setNewMin] = useState('50');
  const [newMax, setNewMax] = useState('10000');

  const resetAddForm = () => {
    setNewPlatform('facebook');
    setNewName('');
    setNewSmmId('');
    setNewRate('100');
    setNewMin('50');
    setNewMax('10000');
  };

  const handleAddService = () => {
    if (!newName.trim()) {
      showToast('Please enter a service name');
      return;
    }
    if (!newSmmId.trim()) {
      showToast('Please enter the SMM provider Service ID');
      return;
    }
    const rate = parseFloat(newRate) || 0;
    const min = parseInt(newMin, 10) || 1;
    const max = parseInt(newMax, 10) || Math.max(min, 1000);

    const newService: CustomServiceDef = {
      id: `custom_${newPlatform}_${Date.now()}`,
      platform: newPlatform,
      name: newName.trim(),
      description: `${newName.trim()} \u2014 delivered via ${PLATFORM_LABELS[newPlatform]}`,
      smmServiceId: newSmmId.trim(),
      coinsPer1k: rate,
      minQuantity: min,
      maxQuantity: max,
      enabled: true,
      createdAt: Date.now()
    };

    onUpdateConfig({ ...config, customServices: [...customServices, newService] });
    showToast(`${newService.name} added! Users will see it now.`);
    resetAddForm();
    setShowAddForm(false);
  };

  const handleRemoveService = (id: string, name: string) => {
    onUpdateConfig({ ...config, customServices: customServices.filter((s) => s.id !== id) });
    showToast(`${name} removed`);
  };

  const handleToggleEnabled = (id: string) => {
    onUpdateConfig({
      ...config,
      customServices: customServices.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    });
  };

  return (
    <div className="space-y-6">
      {/* ===== Theme picker ===== */}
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

      {/* ===== Manage Services (fix31) ===== */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-900/60 border border-purple-500/30 rounded-3xl p-5 md:p-6 shadow-xl mt-2">
        <div className="flex items-start justify-between gap-3.5">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/25 border border-purple-400/40 shrink-0">
              <Layers className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Manage Services</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Add brand new services (Facebook, WhatsApp, YouTube, Telegram, Instagram, Twitter/X) that users can order,
                or remove ones you no longer offer.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="shrink-0 w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            title={showAddForm ? 'Close' : 'Add new service'}
          >
            <Plus className={`w-5 h-5 text-white transition-transform ${showAddForm ? 'rotate-45' : ''}`} />
          </button>
        </div>

        {showAddForm && (
          <div className="mt-5 pt-5 border-t border-slate-800 space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-400 mb-2 block">Choose a platform logo</label>
              <div className="flex flex-wrap gap-3">
                {PLATFORM_ORDER.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setNewPlatform(p)}
                    className={`flex flex-col items-center gap-1.5 p-1 rounded-2xl transition-all ${
                      newPlatform === p ? 'ring-2 ring-pink-500 ring-offset-2 ring-offset-slate-900' : 'opacity-70'
                    }`}
                  >
                    <PlatformBadge platform={p} size="lg" />
                    <span className="text-[10px] text-slate-400 font-semibold">{PLATFORM_LABELS[p]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 mb-1.5 block">Service Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`e.g. ${PLATFORM_LABELS[newPlatform]} Followers`}
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 mb-1.5 block">SMM Provider Service ID</label>
              <input
                type="text"
                value={newSmmId}
                onChange={(e) => setNewSmmId(e.target.value)}
                placeholder="e.g. 4521"
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-pink-500"
              />
              <p className="text-[10px] text-slate-500 mt-1">The exact Service ID from your SMM panel for this service.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1.5 block">Coins / 1000</label>
                <input
                  type="number"
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1.5 block">Min Qty</label>
                <input
                  type="number"
                  value={newMin}
                  onChange={(e) => setNewMin(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1.5 block">Max Qty</label>
                <input
                  type="number"
                  value={newMax}
                  onChange={(e) => setNewMax(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddService}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-98 transition-transform"
            >
              <Plus className="w-4 h-4" /> Add Service
            </button>
          </div>
        )}

        <div className="mt-5 space-y-3">
          {customServices.length === 0 && !showAddForm && (
            <p className="text-xs text-slate-500 text-center py-4">
              No custom services yet. Tap the + button above to add one.
            </p>
          )}
          {customServices.map((svc) => (
            <div
              key={svc.id}
              className={`flex items-center gap-3.5 p-3.5 rounded-2xl border ${
                svc.enabled ? 'border-slate-800 bg-slate-900/60' : 'border-slate-800/50 bg-slate-900/30 opacity-60'
              }`}
            >
              <PlatformBadge platform={svc.platform} size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white truncate">{svc.name}</p>
                <p className="text-[11px] text-slate-500">
                  SMM ID: {svc.smmServiceId} \u00b7 {svc.coinsPer1k} coins/1k \u00b7 {svc.minQuantity}-{svc.maxQuantity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleEnabled(svc.id)}
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                  svc.enabled
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-700/40 text-slate-400 border border-slate-600'
                }`}
              >
                {svc.enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => handleRemoveService(svc.id, svc.name)}
                className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                title="Remove service"
              >
                <Trash2 className="w-4 h-4 text-red-400" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[999] bg-slate-900 border border-emerald-500/40 text-emerald-300 text-sm font-semibold px-5 py-3 rounded-2xl shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
};
