import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  GraduationCap,
  Play,
  RotateCcw,
  Swords,
} from 'lucide-react';
import { OPENINGS } from '../data/openings';
import { sound } from '../audio/sound';
import { ChessBoard } from '../components/ChessBoard';
import { BadgeIcon } from '../components/BadgeIcon';
import { MoveList } from '../components/MoveList';
import type { Opening, PendingPlayLaunch, UserStats } from '../types/chess';

interface OpeningsPageProps {
  stats: UserStats;
  onUpdateMastery: (openingId: string, pct: number) => void;
  onAddXp: (xp: number) => void;
  onLaunchPlay: (cfg: PendingPlayLaunch) => void;
  onCelebrate: (msg?: string) => void;
}

export const OpeningsPage: React.FC<OpeningsPageProps> = ({
  stats,
  onUpdateMastery,
  onAddXp,
  onLaunchPlay,
  onCelebrate,
}) => {
  const [filter, setFilter] = useState<'all' | Opening['category']>('all');
  const [selectedId, setSelectedId] = useState<string>(OPENINGS[0].id);
  const [mode, setMode] = useState<'study' | 'drill'>('study');
  const [ply, setPly] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);
  const [drillComplete, setDrillComplete] = useState(false);

  const filtered = useMemo(
    () => (filter === 'all' ? OPENINGS : OPENINGS.filter((o) => o.category === filter)),
    [filter]
  );

  const opening = OPENINGS.find((o) => o.id === selectedId) || OPENINGS[0];

  const { fen, lastMove } = useMemo(() => {
    const g = opening.startFen ? new Chess(opening.startFen) : new Chess();
    let lm: { from: string; to: string } | null = null;
    for (let i = 0; i < ply && i < opening.steps.length; i++) {
      const m = g.move(opening.steps[i].san);
      if (m) lm = { from: m.from, to: m.to };
    }
    return { fen: g.fen(), lastMove: lm };
  }, [opening, ply]);

  const currentStep = ply > 0 ? opening.steps[ply - 1] : null;
  const nextStep = ply < opening.steps.length ? opening.steps[ply] : null;

  const selectOpening = (o: Opening, nextMode: 'study' | 'drill' = mode) => {
    setSelectedId(o.id);
    setMode(nextMode);
    setPly(0);
    setDrillFeedback(null);
    setDrillComplete(false);
    sound.pop();
  };

  // Auto-play opponent's move in Drill Mode!
  useEffect(() => {
    if (mode !== 'drill' || drillComplete) return;
    if (ply >= opening.steps.length) {
      setDrillComplete(true);
      onUpdateMastery(opening.id, 100);
      onAddXp(35);
      sound.brilliant();
      onCelebrate(`${opening.name} MASTERED! +35 XP`);
      return;
    }
    const g = new Chess(fen);
    if (g.turn() !== opening.side) {
      const t = window.setTimeout(() => {
        setPly((p) => p + 1);
        sound.move();
      }, 460);
      return () => clearTimeout(t);
    }
  }, [mode, ply, fen, opening, drillComplete, onUpdateMastery, onAddXp, onCelebrate]);

  const handleDrillMove = (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
    if (mode !== 'drill' || !nextStep) return false;
    const g = new Chess(fen);
    let mv;
    try {
      mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;
    if (mv.san === nextStep.san) {
      sound.correct();
      setPly((p) => p + 1);
      setDrillFeedback(`YES! ${mv.san} — ${nextStep.note}`);
      const pct = Math.round(((ply + 1) / opening.steps.length) * 100);
      onUpdateMastery(opening.id, pct);
      return true;
    } else {
      sound.wrong();
      setDrillFeedback(`Not ${mv.san}! Hint: ${nextStep.note.slice(0, 64)}... Try ${nextStep.san}!`);
      return false;
    }
  };

  const mastery = stats.openingMastery[opening.id] || 0;

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      {/* Header + Filters */}
      <div className="toon-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Opening Lab &amp; <span className="text-[#a76dff]">Killer Gambits</span>
          </h1>
          <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
            Study interactive plans, drill lines until automatic, or jump straight into a bot game!
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'gambit', 'aggressive', 'trap', 'speed', 'solid'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`toon-btn px-3 py-1.5 text-xs capitalize ${
                filter === cat ? 'toon-btn-violet' : 'toon-btn-surface'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[290px_1fr_360px] gap-5 items-start">
        {/* Opening Picker List */}
        <div className="toon-card p-3 flex flex-col gap-2 max-h-[650px] overflow-y-auto">
          {filtered.map((o) => {
            const act = o.id === opening.id;
            const m = stats.openingMastery[o.id] || 0;
            return (
              <button
                key={o.id}
                onClick={() => selectOpening(o)}
                className="toon-card-soft p-3 text-left cursor-pointer transition-all hover:-translate-y-0.5"
                style={
                  act
                    ? { borderColor: '#a76dff', boxShadow: '0 0 0 2px rgba(167,109,255,0.3)' }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">{o.name}</span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/25">
                    {o.side === 'w' ? '♔' : '♚'} {o.eco}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-[11px] font-bold" style={{ color: 'var(--gp-text-dim)' }}>
                  <span className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: o.sharpness }).map((_, idx) => (
                      <Flame key={idx} size={11} fill="currentColor" />
                    ))}
                  </span>
                  <span className={m >= 80 ? 'text-emerald-400' : ''}>{m}% mastered</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Center Board */}
        <div className="flex flex-col items-center gap-3">
          <ChessBoard
            fen={fen}
            orientation={opening.side}
            themeId={stats.settings.boardTheme}
            pieceStyle={stats.settings.pieceStyle}
            showCoordinates={stats.settings.showCoordinates}
            editFx={stats.settings.editFx}
            lastMove={lastMove}
            moveBadge={
              mode === 'study' && currentStep?.badge && lastMove
                ? { square: lastMove.to, type: currentStep.badge }
                : null
            }
            arrows={mode === 'study' ? currentStep?.arrows || [] : []}
            highlights={mode === 'study' ? currentStep?.highlights || [] : []}
            interactive={mode === 'drill' && !drillComplete}
            playerColor={mode === 'drill' ? opening.side : 'both'}
            onMove={mode === 'drill' ? handleDrillMove : undefined}
            maxWidth={540}
          />

          {/* Step Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[540px]">
            <button
              onClick={() => {
                setPly(0);
                setDrillComplete(false);
                setDrillFeedback(null);
              }}
              className="toon-btn toon-btn-surface px-3 py-2 text-xs"
            >
              <RotateCcw size={15} /> Reset
            </button>
            {mode === 'study' && (
              <>
                <button
                  onClick={() => setPly((p) => Math.max(0, p - 1))}
                  disabled={ply === 0}
                  className="toon-btn toon-btn-surface px-3.5 py-2 text-sm"
                >
                  <ChevronLeft size={18} /> Prev
                </button>
                <button
                  onClick={() => {
                    if (ply < opening.steps.length) {
                      setPly((p) => p + 1);
                      sound.move();
                    }
                  }}
                  disabled={ply >= opening.steps.length}
                  className="toon-btn toon-btn-green px-5 py-2 text-sm"
                >
                  Next Move <ChevronRight size={18} />
                </button>
              </>
            )}
            <button
              onClick={() =>
                onLaunchPlay({
                  botId: 'blaze',
                  pgnMoves: opening.steps.map((s) => s.san),
                  playerColor: opening.side,
                  timeControlId: 'blitz-3-2',
                  title: opening.name,
                })
              }
              className="toon-btn toon-btn-amber px-3.5 py-2 text-xs"
            >
              <Swords size={15} /> Practice vs Bot
            </button>
          </div>
        </div>

        {/* Right Info + Commentary + Mode Toggle */}
        <div className="flex flex-col gap-3.5">
          <div className="toon-card p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-violet-400">
                  {opening.eco} · Play as {opening.side === 'w' ? 'White' : 'Black'} · {opening.winRateFeel}
                </div>
                <h2 className="font-display text-2xl font-bold leading-tight">{opening.name}</h2>
              </div>
              <span className="toon-pill bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                {mastery}%
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => selectOpening(opening, 'study')}
                className={`toon-btn flex-1 py-2 text-xs ${mode === 'study' ? 'toon-btn-violet' : 'toon-btn-surface'}`}
              >
                <GraduationCap size={15} /> Study Mode
              </button>
              <button
                onClick={() => selectOpening(opening, 'drill')}
                className={`toon-btn flex-1 py-2 text-xs ${mode === 'drill' ? 'toon-btn-green' : 'toon-btn-surface'}`}
              >
                <Play size={14} fill="currentColor" /> Drill Quiz
              </button>
            </div>

            {mode === 'study' ? (
              <div className="toon-card-soft p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">
                    {currentStep ? `Move ${Math.ceil(ply / 2)}: ${currentStep.san}` : 'Starting Idea'}
                  </span>
                  {currentStep?.badge && <BadgeIcon type={currentStep.badge} size="sm" showLabel />}
                </div>
                <p className="text-sm font-semibold leading-snug">
                  {currentStep ? currentStep.note : opening.summary}
                </p>
              </div>
            ) : (
              <div className="toon-card-soft p-3.5 flex flex-col gap-2">
                <div className="font-display font-bold text-sm text-emerald-400">
                  {drillComplete
                    ? '🎉 Line Mastered!'
                    : nextStep
                    ? `Your turn! Find ${opening.name} move #${Math.ceil((ply + 1) / 2)}`
                    : 'Loading...'}
                </div>
                <p className="text-sm font-semibold leading-snug">
                  {drillFeedback || 'Drag or click the correct book move on the board!'}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <h4 className="font-display text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gp-text-dim)' }}>
                Key Ideas
              </h4>
              {opening.keyIdeas.map((idea, idx) => (
                <div key={idx} className="text-xs font-semibold flex items-start gap-2">
                  <span className="text-emerald-400 font-bold">✦</span>
                  <span>{idea}</span>
                </div>
              ))}
              <div className="mt-1 rounded-xl px-3 py-2 text-xs font-semibold bg-amber-500/12 border border-amber-500/35 text-amber-200">
                <strong>Watch out:</strong> {opening.watchOut}
              </div>
            </div>
          </div>

          <div className="toon-card p-3.5">
            <h3 className="font-display font-bold text-sm mb-2">Line Moves</h3>
            <MoveList
              moves={opening.steps.map((s, idx) => ({
                san: s.san,
                ply: idx + 1,
                badge: mode === 'study' ? s.badge : idx < ply ? 'best' : undefined,
              }))}
              activePly={ply}
              onJump={(p) => mode === 'study' && setPly(p)}
              maxHeight={185}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
