import React from 'react';
import {
  BookOpen,
  Brain,
  Eye,
  Flame,
  GraduationCap,
  Home,
  LineChart,
  Moon,
  Radio,
  Sparkles,
  Sun,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { RouteId, SoundPackId, UserStats } from '../types/chess';
import { calcLevel } from '../store/useStore';

interface NavProps {
  active: RouteId;
  onSelect: (r: RouteId) => void;
  stats: UserStats;
  onToggleSound: () => void;
  onCycleSoundPack: () => void;
  onToggleEditFx: () => void;
  onToggleLight: () => void;
}

const NAV_ITEMS: { id: RouteId; label: string; short: string; icon: React.ReactNode; accent: string }[] = [
  { id: 'home', label: 'Home', short: 'Home', icon: <Home size={20} />, accent: '#81b64c' },
  { id: 'play', label: 'Play Bots', short: 'Bots', icon: <Swords size={20} />, accent: '#81b64c' },
  { id: 'online', label: 'Online P2P', short: 'Online', icon: <Radio size={20} />, accent: '#26c6da' },
  { id: 'openings', label: 'Openings', short: 'Open', icon: <BookOpen size={20} />, accent: '#a76dff' },
  { id: 'brilliancies', label: 'Brilliancies', short: 'Games', icon: <Sparkles size={20} />, accent: '#26c6da' },
  { id: 'tactics', label: 'Calc & Tactics', short: 'Tactics', icon: <Brain size={20} />, accent: '#ffaa2b' },
  { id: 'vision', label: 'Vision Gym', short: 'Vision', icon: <Eye size={20} />, accent: '#ff6aa8' },
  { id: 'lessons', label: 'Academy', short: 'Learn', icon: <GraduationCap size={20} />, accent: '#4ba3ff' },
  { id: 'review', label: 'Game Review', short: 'Review', icon: <LineChart size={20} />, accent: '#f04b4b' },
];

const PACK_LABEL: Record<SoundPackId, string> = {
  edit: 'Edit',
  wood: 'Wood',
  arcade: 'Pop',
};

export const Navigation: React.FC<NavProps> = ({
  active,
  onSelect,
  stats,
  onToggleSound,
  onCycleSoundPack,
  onToggleEditFx,
  onToggleLight,
}) => {
  const { level, currentXp, nextXp } = calcLevel(stats.xp);
  const xpPct = Math.min(100, Math.round((currentXp / Math.max(1, nextXp)) * 100));

  return (
    <>
      {/* Desktop Chess.com-style Left Sidebar */}
      <aside
        className="hidden lg:flex w-[228px] shrink-0 flex-col justify-between p-3.5 border-r-[3px] sticky top-0 h-screen"
        style={{
          background: 'var(--gp-bg-deep)',
          borderColor: 'var(--gp-border)',
        }}
      >
        <div className="flex flex-col gap-4">
          {/* Logo */}
          <button
            onClick={() => onSelect('home')}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-2xl text-left cursor-pointer group"
          >
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#9be15d] to-[#68a336] border-[2.5px] border-[#263c12] border-b-[4px] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <span className="font-display font-extrabold text-xl text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.4)]">
                ♞
              </span>
            </div>
            <div>
              <div className="font-display text-xl font-bold leading-none tracking-tight">
                Gambit<span className="text-[#95cc57]">Pop</span>
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider mt-0.5" style={{ color: 'var(--gp-text-dim)' }}>
                Free Open Chess
              </div>
            </div>
          </button>

          {/* Nav items */}
          <nav className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isAct = active === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl font-display font-semibold text-[15px] cursor-pointer transition-all text-left border-2"
                  style={
                    isAct
                      ? {
                          background: 'var(--gp-surface-2)',
                          borderColor: item.accent,
                          color: 'var(--gp-text)',
                          boxShadow: `0 3px 0 ${item.accent}66`,
                        }
                      : {
                          background: 'transparent',
                          borderColor: 'transparent',
                          color: 'var(--gp-text-muted)',
                        }
                  }
                >
                  <span style={{ color: isAct ? item.accent : 'var(--gp-text-dim)' }}>{item.icon}</span>
                  <span>{item.label}</span>
                  {item.id === 'tactics' && (
                    <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 tabular-nums">
                      {stats.puzzleRating}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Player Card + Controls */}
        <div className="flex flex-col gap-2.5">
          <div className="toon-card-soft p-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-display font-bold text-sm">Level {level}</span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400">
                <Flame size={13} /> {stats.streakDays}d
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden border border-black/40" style={{ background: 'var(--gp-bg)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${xpPct}%`,
                  background: 'linear-gradient(90deg, #81b64c, #26c6da)',
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-bold mt-1 tabular-nums" style={{ color: 'var(--gp-text-dim)' }}>
              <span>{currentXp} XP</span>
              <span>{nextXp} XP</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onToggleSound}
              className="toon-btn toon-btn-surface py-1.5 text-[11px]"
              title="Toggle sound effects"
            >
              {stats.settings.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>{stats.settings.soundEnabled ? 'SFX' : 'Muted'}</span>
            </button>
            <button
              onClick={onCycleSoundPack}
              className="toon-btn toon-btn-cyan py-1.5 text-[11px]"
              title="Switch sound pack (Edit / Wood / Arcade Pop)"
            >
              <span>♪ {PACK_LABEL[stats.settings.soundPack || 'edit']}</span>
            </button>
            <button
              onClick={onToggleEditFx}
              className={`toon-btn py-1.5 text-[11px] ${stats.settings.editFx ? 'toon-btn-amber' : 'toon-btn-surface'}`}
              title="Toggle Chess-Edit shockwaves & impact stamps"
            >
              <Zap size={13} fill={stats.settings.editFx ? 'currentColor' : 'none'} />
              <span>FX {stats.settings.editFx ? 'MAX' : 'OFF'}</span>
            </button>
            <button
              onClick={onToggleLight}
              className="toon-btn toon-btn-surface py-1.5 text-[11px]"
              title="Toggle dark / light theme"
            >
              {stats.settings.lightMode ? <Moon size={14} /> : <Sun size={14} />}
              <span>{stats.settings.lightMode ? 'Dark' : 'Light'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Mini Bar + Bottom Tab Rail */}
      <header
        className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-3 py-2 border-b-2"
        style={{ background: 'var(--gp-bg-deep)', borderColor: 'var(--gp-border)' }}
      >
        <button onClick={() => onSelect('home')} className="flex items-center gap-2 cursor-pointer">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#9be15d] to-[#68a336] border-2 border-[#263c12] flex items-center justify-center text-white font-bold">
            ♞
          </div>
          <span className="font-display font-bold text-lg">
            Gambit<span className="text-[#95cc57]">Pop</span>
          </span>
        </button>
        <div className="flex items-center gap-2">
          <span className="toon-pill bg-amber-500/15 text-amber-400 border-amber-500/40">
            <Flame size={12} /> {stats.streakDays}d · Lv{level}
          </span>
          <button onClick={onToggleSound} className="toon-btn toon-btn-surface p-1.5" aria-label="Toggle sound">
            {stats.settings.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button onClick={onToggleLight} className="toon-btn toon-btn-surface p-1.5" aria-label="Toggle theme">
            {stats.settings.lightMode ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around px-1 py-1.5 border-t-[3px] overflow-x-auto"
        style={{ background: 'var(--gp-bg-deep)', borderColor: 'var(--gp-border)' }}
      >
        {NAV_ITEMS.filter((i) => i.id !== 'home').map((item) => {
          const isAct = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl min-w-[46px] cursor-pointer"
              style={{ color: isAct ? item.accent : 'var(--gp-text-dim)' }}
            >
              {item.icon}
              <span className="font-display text-[10px] font-semibold leading-none">{item.short}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
