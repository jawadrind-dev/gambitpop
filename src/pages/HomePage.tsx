import React from 'react';
import {
  BookOpen,
  Brain,
  Eye,
  Flame,
  GraduationCap,
  LineChart,
  Palette,
  Play,
  Radio,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { BOTS } from '../data/bots';
import { BOARD_THEMES, PIECE_STYLES } from '../data/themes';
import { BotAvatar } from '../components/BotAvatar';
import { ChessBoard } from '../components/ChessBoard';
import { calcLevel } from '../store/useStore';
import type {
  BoardThemeId,
  PendingPlayLaunch,
  PendingReviewLaunch,
  PieceStyleId,
  RouteId,
  UserStats,
} from '../types/chess';

interface HomePageProps {
  stats: UserStats;
  onNavigate: (r: RouteId) => void;
  onLaunchPlay: (cfg: PendingPlayLaunch) => void;
  onLaunchReview: (cfg: PendingReviewLaunch) => void;
  onUpdateSettings: (patch: Partial<UserStats['settings']>) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  stats,
  onNavigate,
  onLaunchPlay,
  onLaunchReview,
  onUpdateSettings,
}) => {
  const { level, currentXp, nextXp } = calcLevel(stats.xp);
  const xpPct = Math.min(100, Math.round((currentXp / Math.max(1, nextXp)) * 100));

  const modes: Array<{
    route: RouteId;
    title: string;
    subtitle: string;
    badge: string;
    color: string;
    icon: React.ReactNode;
    stat: string;
  }> = [
    {
      route: 'play',
      title: 'Play Cartoon Bots',
      subtitle: '7 expressive bots from 450 to 2050 + bullet & blitz clocks, premoves & live coach!',
      badge: 'Full Game',
      color: '#81b64c',
      icon: <Swords size={24} />,
      stat: `${Object.keys(stats.botWins).length}/${BOTS.length} beaten`,
    },
    {
      route: 'openings',
      title: 'Opening Lab & Gambits',
      subtitle: 'Fried Liver, King’s Gambit, Evans, Stafford, Vienna, Dragon & traps with live drill mode.',
      badge: '14 Lines',
      color: '#a76dff',
      icon: <BookOpen size={24} />,
      stat: `${Object.values(stats.openingMastery).filter((v) => v >= 80).length} mastered`,
    },
    {
      route: 'brilliancies',
      title: 'Brilliant Ideas Cinema',
      subtitle: 'Step through Opera, Immortal, Evergreen, Game of the Century & predict the !! shot!',
      badge: '!! Classics',
      color: '#26c6da',
      icon: <Sparkles size={24} />,
      stat: `${stats.brillianciesStudied.length}/6 studied`,
    },
    {
      route: 'tactics',
      title: 'Calculation & Tactics',
      subtitle: 'Puzzle Rush, rated tactics & CCT Blind-Calc trainer (plot arrows before moving!).',
      badge: 'CCT Trainer',
      color: '#ffaa2b',
      icon: <Brain size={24} />,
      stat: `Rating ${stats.puzzleRating}`,
    },
    {
      route: 'vision',
      title: 'Visualization Gym',
      subtitle: 'Coordinates rush, color flash, knight paths & phantom blindfold move tracking!',
      badge: '4 Drills',
      color: '#ff6aa8',
      icon: <Eye size={24} />,
      stat: `Best ${stats.visionBest.coords} coords`,
    },
    {
      route: 'lessons',
      title: 'Interactive Academy',
      subtitle: 'Speed chess, attacking initiative, CCT method, principles & mate patterns.',
      badge: '6 Tracks',
      color: '#4ba3ff',
      icon: <GraduationCap size={24} />,
      stat: `${stats.lessonsCompleted.length}/6 done`,
    },
  ];

  return (
    <div className="flex flex-col gap-6 pb-8 anim-slide-in">
      {/* Hero Banner */}
      <section className="toon-card bg-checks p-5 sm:p-7 grid grid-cols-1 xl:grid-cols-[1.35fr_0.9fr] gap-6 items-center overflow-hidden relative">
        <div className="flex flex-col gap-4 z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="toon-pill bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
              100% Free &amp; Open Source
            </span>
            <span className="toon-pill bg-amber-500/20 text-amber-300 border-amber-500/40">
              <Flame size={13} /> {stats.streakDays} Day Streak
            </span>
            <span className="toon-pill bg-cyan-500/20 text-cyan-300 border-cyan-500/40">
              Lv.{level} ({xpPct}%)
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.05]">
            Play Fast. Attack Bold.{' '}
            <span className="text-[#95cc57]">Master Brilliant Chess!</span>
          </h1>

          <p className="text-base sm:text-lg font-semibold max-w-xl" style={{ color: 'var(--gp-text-muted)' }}>
            Your playful all-in-one chess playground: crush cartoon bots in bullet &amp; blitz, drill lethal gambits,
            study legendary <strong className="text-cyan-400">!!</strong> sacrifices, and supercharge calculation &amp;
            blindfold visualization.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => onLaunchPlay({ botId: 'blaze', timeControlId: 'blitz-3-0', playerColor: 'w' })}
              className="toon-btn toon-btn-green px-6 py-3.5 text-base"
            >
              <Play size={20} fill="currentColor" />
              Play 3+0 Blitz vs Blaze
            </button>
            <button
              onClick={() => onLaunchPlay({ botId: 'nova', timeControlId: 'bullet-1-0', playerColor: 'w' })}
              className="toon-btn toon-btn-amber px-5 py-3.5 text-base"
            >
              <Zap size={19} fill="currentColor" />
              1+0 Bullet Rush
            </button>
            <button
              onClick={() => onNavigate('online')}
              className="toon-btn toon-btn-cyan px-5 py-3.5 text-base"
            >
              <Radio size={19} />
              Play Friend Online
            </button>
            <button
              onClick={() => onNavigate('openings')}
              className="toon-btn toon-btn-violet px-5 py-3.5 text-base"
            >
              <BookOpen size={19} />
              Learn Gambits
            </button>
          </div>

          {/* Quick stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {[
              { label: 'Games Won', value: stats.gamesWon, color: '#95cc57' },
              { label: 'Puzzle Elo', value: stats.puzzleRating, color: '#ffaa2b' },
              { label: 'Best Streak', value: stats.puzzleBestStreak, color: '#26c6da' },
              { label: 'Total XP', value: stats.xp, color: '#b197fc' },
            ].map((s) => (
              <div key={s.label} className="toon-card-soft px-3 py-2 text-center">
                <div className="font-display font-bold text-xl tabular-nums" style={{ color: s.color }}>
                  {s.value}
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--gp-text-dim)' }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live miniature toony preview board showing Fried Liver sacrifice */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-full max-w-[290px] sm:max-w-[320px] rotate-[1.2deg] hover:rotate-0 transition-transform duration-300">
            <ChessBoard
              fen="r1bqkb1r/ppp2Npp/2n5/3np3/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 6"
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              interactive={false}
              lastMove={{ from: 'g5', to: 'f7' }}
              moveBadge={{ square: 'f7', type: 'brilliant' }}
              arrows={[
                { from: 'f7', to: 'd8', color: 'cyan' },
                { from: 'f7', to: 'h8', color: 'amber' },
              ]}
              maxWidth={320}
            />
          </div>
          <span className="toon-pill bg-cyan-500/20 text-cyan-300 border-cyan-500/40">
            Fried Liver · 6. Nxf7!!
          </span>
        </div>
      </section>

      {/* Mode Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {modes.map((m) => (
          <button
            key={m.route}
            onClick={() => onNavigate(m.route)}
            className="toon-card p-5 text-left flex flex-col gap-3 cursor-pointer hover:-translate-y-1 transition-transform group"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="h-12 w-12 rounded-2xl border-2 border-black/40 border-b-4 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform"
                style={{ backgroundColor: m.color }}
              >
                {m.icon}
              </div>
              <span
                className="toon-pill"
                style={{
                  backgroundColor: `${m.color}22`,
                  color: m.color,
                  borderColor: `${m.color}55`,
                }}
              >
                {m.badge}
              </span>
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">{m.title}</h2>
              <p className="text-sm font-semibold mt-1" style={{ color: 'var(--gp-text-muted)' }}>
                {m.subtitle}
              </p>
            </div>
            <div className="mt-auto pt-1 flex items-center justify-between text-xs font-bold" style={{ color: 'var(--gp-text-dim)' }}>
              <span>{m.stat}</span>
              <span className="font-display text-sm group-hover:translate-x-1 transition-transform" style={{ color: m.color }}>
                Open →
              </span>
            </div>
          </button>
        ))}
      </section>

      {/* Bot Trophy Shelf */}
      <section className="toon-card p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <Trophy size={22} className="text-amber-400" />
            <h2 className="font-display text-xl font-bold">Challenge the Toony Bots</h2>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gp-text-dim)' }}>
            Click any bot to start immediately
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {BOTS.map((bot) => {
            const wins = stats.botWins[bot.id] || 0;
            return (
              <button
                key={bot.id}
                onClick={() => onLaunchPlay({ botId: bot.id, timeControlId: 'blitz-3-2', playerColor: 'w' })}
                className="toon-card-soft p-3 flex flex-col items-center gap-2 text-center cursor-pointer hover:-translate-y-1 transition-transform relative"
              >
                {wins > 0 && (
                  <span
                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-amber-400 text-[#2c1800] border-2 border-[#7c4d00] flex items-center justify-center text-xs font-bold shadow"
                    title={`Beaten ${wins} time(s)`}
                  >
                    ★
                  </span>
                )}
                <BotAvatar kind={bot.avatarKind} bg={bot.bgGradient} size={58} />
                <div>
                  <div className="font-display font-bold text-sm leading-tight">{bot.name}</div>
                  <div className="font-mono text-xs font-bold tabular-nums" style={{ color: bot.accent }}>
                    {bot.rating}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme Customizer + Recent Games */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-4">
        {/* Board & Piece Customizer */}
        <section className="toon-card p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Palette size={20} className="text-pink-400" />
            <h2 className="font-display text-xl font-bold">Board &amp; Piece Style</h2>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
              const t = BOARD_THEMES[id];
              const act = stats.settings.boardTheme === id;
              return (
                <button
                  key={id}
                  onClick={() => onUpdateSettings({ boardTheme: id })}
                  className="toon-card-soft p-2.5 flex items-center gap-2 cursor-pointer transition-all"
                  style={act ? { borderColor: '#81b64c', boxShadow: '0 0 0 2px rgba(129,182,76,0.35)' } : undefined}
                >
                  <span className="h-6 w-6 shrink-0 rounded-md overflow-hidden grid grid-cols-2 border border-black/40">
                    <span style={{ background: t.light }} />
                    <span style={{ background: t.dark }} />
                    <span style={{ background: t.dark }} />
                    <span style={{ background: t.light }} />
                  </span>
                  <span className="font-display text-xs font-bold truncate">{t.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(PIECE_STYLES) as PieceStyleId[]).map((id) => {
              const p = PIECE_STYLES[id];
              const act = stats.settings.pieceStyle === id;
              return (
                <button
                  key={id}
                  onClick={() => onUpdateSettings({ pieceStyle: id })}
                  className={`toon-btn px-3.5 py-2 text-xs ${
                    act ? 'toon-btn-green' : 'toon-btn-surface'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Games */}
        <section className="toon-card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LineChart size={20} className="text-rose-400" />
              <h2 className="font-display text-xl font-bold">Recent Games</h2>
            </div>
            <button onClick={() => onNavigate('review')} className="toon-btn toon-btn-surface px-3 py-1.5 text-xs">
              Paste PGN
            </button>
          </div>

          {stats.recentGames.length === 0 ? (
            <div className="toon-card-soft p-6 text-center flex flex-col items-center gap-2">
              <span className="text-3xl">⚔️</span>
              <p className="font-display font-semibold text-sm">No games played yet!</p>
              <p className="text-xs font-semibold" style={{ color: 'var(--gp-text-dim)' }}>
                Play any cartoon bot and review your accuracy, blunders, and !! brilliancies right here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-[210px] overflow-y-auto pr-1">
              {stats.recentGames.slice(0, 6).map((g) => (
                <div key={g.id} className="toon-card-soft px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-sm flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          g.result === 'win'
                            ? 'bg-emerald-400'
                            : g.result === 'loss'
                            ? 'bg-rose-400'
                            : 'bg-amber-400'
                        }`}
                      />
                      vs {g.botName} ({g.timeControlLabel})
                    </div>
                    <div className="text-[11px] font-bold" style={{ color: 'var(--gp-text-dim)' }}>
                      {g.result.toUpperCase()} · {g.reason} · {g.movesCount} moves
                    </div>
                  </div>
                  <button
                    onClick={() => onLaunchReview({ pgn: g.pgn, title: `vs ${g.botName}`, gameId: g.id })}
                    className="toon-btn toon-btn-cyan px-3 py-1.5 text-xs"
                  >
                    Review
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
