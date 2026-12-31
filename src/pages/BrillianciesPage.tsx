import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import { BRILLIANCIES } from '../data/brilliancies';
import { sound } from '../audio/sound';
import { ChessBoard } from '../components/ChessBoard';
import { BadgeIcon } from '../components/BadgeIcon';
import { MoveList } from '../components/MoveList';
import type { PendingPlayLaunch, UserStats } from '../types/chess';

interface BrillianciesPageProps {
  stats: UserStats;
  onMarkStudied: (id: string) => void;
  onLaunchPlay: (cfg: PendingPlayLaunch) => void;
  onCelebrate: (msg?: string) => void;
}

export const BrillianciesPage: React.FC<BrillianciesPageProps> = ({
  stats,
  onMarkStudied,
  onLaunchPlay,
  onCelebrate,
}) => {
  const [selectedId, setSelectedId] = useState(BRILLIANCIES[0].id);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [quizMsg, setQuizMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  const gameData = BRILLIANCIES.find((b) => b.id === selectedId) || BRILLIANCIES[0];

  const { fen, lastMove } = useMemo(() => {
    const g = gameData.startFen ? new Chess(gameData.startFen) : new Chess();
    let lm: { from: string; to: string } | null = null;
    for (let i = 0; i < ply && i < gameData.moves.length; i++) {
      const m = g.move(gameData.moves[i].san);
      if (m) lm = { from: m.from, to: m.to };
    }
    return { fen: g.fen(), lastMove: lm };
  }, [gameData, ply]);

  const currentMove = ply > 0 ? gameData.moves[ply - 1] : null;
  const nextMove = ply < gameData.moves.length ? gameData.moves[ply] : null;
  const waitingForQuiz = quizMode && Boolean(nextMove?.isKeyMove);

  // Trigger !! chime and studied XP
  useEffect(() => {
    if (currentMove?.badge === 'brilliant') sound.brilliant();
    if (ply >= gameData.moves.length && gameData.moves.length > 0) {
      setPlaying(false);
      onMarkStudied(gameData.id);
      onCelebrate(`Studied "${gameData.title}"! +40 XP`);
    }
  }, [ply, currentMove, gameData, onMarkStudied, onCelebrate]);

  // Auto-play ticker
  useEffect(() => {
    if (!playing || waitingForQuiz) return;
    if (ply >= gameData.moves.length) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => {
      setPly((p) => p + 1);
      sound.move();
    }, 1050);
    return () => clearTimeout(t);
  }, [playing, ply, gameData.moves.length, waitingForQuiz]);

  const handleSelectGame = (id: string) => {
    setSelectedId(id);
    setPly(0);
    setPlaying(false);
    setQuizMsg(null);
    setShowHint(false);
    sound.pop();
  };

  const handleQuizMove = (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
    if (!waitingForQuiz || !nextMove) return false;
    const g = new Chess(fen);
    let mv;
    try {
      mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;
    if (mv.san === nextMove.san) {
      setQuizMsg(`GENIUS!! You found ${mv.san}!!`);
      setShowHint(false);
      setPly((p) => p + 1);
      onCelebrate(`You found ${mv.san}!!`);
      return true;
    }
    sound.wrong();
    setQuizMsg(`${mv.san} wasn’t the legendary shot — keep looking!`);
    return false;
  };

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      <div className="toon-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Sparkles className="text-cyan-400" /> Brilliant Ideas Cinema
          </h1>
          <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
            Relive immortal sacrifices &amp; toggle <strong className="text-cyan-300">Guess the !!</strong> mode to test your attacking instinct!
          </p>
        </div>
        <button
          onClick={() => {
            setQuizMode((q) => !q);
            setQuizMsg(null);
            setShowHint(false);
          }}
          className={`toon-btn px-4 py-2.5 text-sm ${quizMode ? 'toon-btn-cyan' : 'toon-btn-surface'}`}
        >
          <Sparkles size={16} />
          {quizMode ? 'Guess !! ON' : 'Enable Guess !! Mode'}
        </button>
      </div>

      {/* Game Selector Chips */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {BRILLIANCIES.map((g) => {
          const studied = stats.brillianciesStudied.includes(g.id);
          const act = g.id === gameData.id;
          return (
            <button
              key={g.id}
              onClick={() => handleSelectGame(g.id)}
              className="toon-card-soft p-3 text-left cursor-pointer hover:-translate-y-0.5 transition-all relative"
              style={
                act
                  ? { borderColor: '#26c6da', boxShadow: '0 0 0 2px rgba(38,198,218,0.3)' }
                  : undefined
              }
            >
              {studied && (
                <span className="absolute -top-1.5 -right-1.5 text-[10px] font-bold bg-emerald-500 text-white rounded-full px-1.5 py-0.5 border border-black/40">
                  ✓
                </span>
              )}
              <div className="font-display font-bold text-sm leading-tight">{g.title}</div>
              <div className="text-[11px] font-bold mt-1" style={{ color: 'var(--gp-text-dim)' }}>
                {g.year} · {g.theme.split('&')[0]}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-5 items-start">
        <div className="flex flex-col items-center gap-3">
          <ChessBoard
            fen={fen}
            orientation={gameData.id === 'game-of-century' ? 'b' : 'w'}
            themeId={stats.settings.boardTheme}
            pieceStyle={stats.settings.pieceStyle}
            showCoordinates={stats.settings.showCoordinates}
            editFx={stats.settings.editFx}
            lastMove={lastMove}
            moveBadge={
              currentMove?.badge && lastMove
                ? { square: lastMove.to, type: currentMove.badge }
                : null
            }
            arrows={currentMove?.arrows || []}
            highlights={currentMove?.highlights || []}
            interactive={waitingForQuiz}
            onMove={waitingForQuiz ? handleQuizMove : undefined}
            maxWidth={560}
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button onClick={() => { setPly(0); setPlaying(false); setQuizMsg(null); }} className="toon-btn toon-btn-surface px-3 py-2 text-xs">
              <RotateCcw size={15} /> Start
            </button>
            <button aria-label="Previous move" onClick={() => { setPlaying(false); setPly((p) => Math.max(0, p - 1)); }} disabled={ply === 0} className="toon-btn toon-btn-surface px-3.5 py-2 text-sm">
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => setPlaying((p) => !p)}
              disabled={ply >= gameData.moves.length}
              className="toon-btn toon-btn-cyan px-5 py-2 text-sm"
            >
              {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              {playing ? 'Pause' : 'Auto-Play'}
            </button>
            <button
              aria-label="Next move"
              onClick={() => {
                setPlaying(false);
                if (!waitingForQuiz && ply < gameData.moves.length) {
                  setPly((p) => p + 1);
                  sound.move();
                } else if (waitingForQuiz) {
                  setShowHint(true);
                }
              }}
              disabled={ply >= gameData.moves.length}
              className="toon-btn toon-btn-green px-3.5 py-2 text-sm"
            >
              <ChevronRight size={18} />
            </button>
            <button
              onClick={() =>
                onLaunchPlay({
                  botId: 'vera',
                  fen,
                  playerColor: new Chess(fen).turn(),
                  timeControlId: 'blitz-5-0',
                  title: gameData.title,
                })
              }
              className="toon-btn toon-btn-amber px-3.5 py-2 text-xs"
            >
              <Swords size={15} /> Play From Here
            </button>
          </div>
        </div>

        {/* Story & Move List */}
        <div className="flex flex-col gap-3.5">
          <div className="toon-card p-4 flex flex-col gap-2.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                {gameData.event} ({gameData.year}) · {gameData.eco}
              </div>
              <h2 className="font-display text-2xl font-bold">{gameData.title}</h2>
              <div className="text-xs font-bold" style={{ color: 'var(--gp-text-dim)' }}>
                {gameData.players}
              </div>
            </div>

            {waitingForQuiz ? (
              <div className="toon-card-soft p-3.5 border-cyan-400/70 flex flex-col gap-2 anim-pulse-ring">
                <div className="font-display font-bold text-cyan-300 flex items-center gap-2">
                  <Sparkles size={16} /> Find the Legendary !! Move!
                </div>
                <p className="text-sm font-semibold">
                  {quizMsg || 'Make the move directly on the board!'}
                </p>
                <div className="flex gap-2 pt-1">
                  <button onClick={() => setShowHint(true)} className="toon-btn toon-btn-surface px-3 py-1.5 text-xs">
                    <HelpCircle size={14} /> Hint
                  </button>
                  <button
                    onClick={() => {
                      setQuizMsg(`The shot was ${nextMove?.san}!`);
                      setPly((p) => p + 1);
                    }}
                    className="toon-btn toon-btn-amber px-3 py-1.5 text-xs"
                  >
                    Reveal
                  </button>
                </div>
                {showHint && nextMove?.hint && (
                  <p className="text-xs font-bold text-amber-300 pt-1">Hint: {nextMove.hint}</p>
                )}
              </div>
            ) : (
              <div className="toon-card-soft p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">
                    {currentMove ? `Move ${Math.ceil(ply / 2)}: ${currentMove.san}` : 'Opening Curtain'}
                  </span>
                  {currentMove?.badge && <BadgeIcon type={currentMove.badge} size="sm" showLabel />}
                </div>
                <p className="text-sm font-semibold leading-snug">
                  {currentMove ? currentMove.comment : gameData.tagline}
                </p>
              </div>
            )}

            <div className="rounded-xl p-3 text-xs font-semibold bg-emerald-500/12 border border-emerald-500/35">
              <strong className="text-emerald-300">Big Lesson:</strong> {gameData.lesson}
            </div>
          </div>

          <div className="toon-card p-3.5">
            <h3 className="font-display font-bold text-sm mb-2">
              Game Moves ({ply}/{gameData.moves.length})
            </h3>
            <MoveList
              moves={gameData.moves.map((m, idx) => ({
                san: m.san,
                ply: idx + 1,
                badge: m.badge,
              }))}
              activePly={ply}
              onJump={(p) => {
                setPlaying(false);
                setPly(p);
              }}
              maxHeight={240}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
