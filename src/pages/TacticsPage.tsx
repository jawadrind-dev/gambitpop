import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  HelpCircle,
  PenTool,
  SkipForward,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import { PUZZLES } from '../data/puzzles';
import { sound } from '../audio/sound';
import { ChessBoard } from '../components/ChessBoard';
import type { BoardArrow, PuzzleTheme, UserStats } from '../types/chess';

interface TacticsPageProps {
  stats: UserStats;
  onRecordSolve: (puzzleId: string, puzzleRating: number, clean: boolean, streak: number) => void;
  onCelebrate: (msg?: string) => void;
}

export const TacticsPage: React.FC<TacticsPageProps> = ({
  stats,
  onRecordSolve,
  onCelebrate,
}) => {
  const [mode, setMode] = useState<'rated' | 'rush' | 'cct'>('rated');
  const [themeFilter, setThemeFilter] = useState<'all' | PuzzleTheme>('all');
  const [queueIdx, setQueueIdx] = useState(0);
  const [solPly, setSolPly] = useState(0);
  const [solved, setSolved] = useState(false);
  const [failedOnce, setFailedOnce] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showCct, setShowCct] = useState(false);
  const [streak, setStreak] = useState(0);

  // Rush mode state
  const [rushActive, setRushActive] = useState(false);
  const [rushSec, setRushSec] = useState(120);
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushScore, setRushScore] = useState(0);
  const [rushOver, setRushOver] = useState(false);

  // CCT Blind Calc Trainer state
  const [calcArrows, setCalcArrows] = useState<BoardArrow[]>([]);
  const [calcInput, setCalcInput] = useState('');
  const [calcRevealed, setCalcRevealed] = useState(false);

  const pool = useMemo(() => {
    const base = themeFilter === 'all' ? PUZZLES : PUZZLES.filter((p) => p.themes.includes(themeFilter));
    return base.length ? base : PUZZLES;
  }, [themeFilter]);

  const puzzle = pool[queueIdx % pool.length];

  const { fen, lastMove, playerSide } = useMemo(() => {
    const g = new Chess(puzzle.fen);
    const side = g.turn();
    let lm: { from: string; to: string } | null = null;
    for (let i = 0; i < solPly && i < puzzle.solution.length; i++) {
      const m = g.move(puzzle.solution[i]);
      if (m) lm = { from: m.from, to: m.to };
    }
    return { fen: g.fen(), lastMove: lm, playerSide: side };
  }, [puzzle, solPly]);

  // Reset per puzzle
  const goToPuzzle = (idx: number) => {
    setQueueIdx(idx);
    setSolPly(0);
    setSolved(false);
    setFailedOnce(false);
    setFeedback(null);
    setShowCct(false);
    setCalcArrows([]);
    setCalcInput('');
    setCalcRevealed(false);
  };

  // Rush clock
  useEffect(() => {
    if (mode !== 'rush' || !rushActive || rushOver) return;
    const t = window.setInterval(() => {
      setRushSec((s) => {
        if (s <= 1) {
          setRushOver(true);
          setRushActive(false);
          sound.defeat();
          return 0;
        }
        if (s <= 11) sound.tick();
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [mode, rushActive, rushOver]);

  const startRush = () => {
    setMode('rush');
    setRushActive(true);
    setRushOver(false);
    setRushSec(120);
    setRushStrikes(0);
    setRushScore(0);
    setStreak(0);
    goToPuzzle(0);
    sound.pop();
  };

  // Auto-play opponent reply inside multi-move puzzle!
  useEffect(() => {
    if (solved || mode === 'cct') return;
    if (solPly > 0 && solPly < puzzle.solution.length && solPly % 2 === 1) {
      const t = window.setTimeout(() => {
        setSolPly((p) => p + 1);
        sound.move();
      }, 420);
      return () => clearTimeout(t);
    }
  }, [solPly, solved, puzzle.solution.length, mode]);

  const handlePuzzleMove = (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
    if (solved || rushOver || mode === 'cct') return false;
    const expected = puzzle.solution[solPly];
    if (!expected) return false;
    const g = new Chess(fen);
    let mv;
    try {
      mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;

    const cleanMatch = mv.san.replace(/[+#]/g, '') === expected.replace(/[+#]/g, '');
    if (cleanMatch) {
      const nextPly = solPly + 1;
      setSolPly(nextPly);
      if (nextPly >= puzzle.solution.length) {
        setSolved(true);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        if (mode === 'rush') {
          setRushScore((s) => s + 1);
          sound.correct();
          setTimeout(() => goToPuzzle(queueIdx + 1), 650);
        } else {
          sound.brilliant();
          onCelebrate(`Solved! +22 XP`);
        }
        onRecordSolve(puzzle.id, puzzle.rating, !failedOnce, nextStreak);
        setFeedback(puzzle.explanation);
      } else {
        sound.correct();
        setFeedback(`Great move (${mv.san})! Keep calculating — finish the line!`);
      }
      return true;
    } else {
      sound.wrong();
      setFailedOnce(true);
      setStreak(0);
      if (mode === 'rush') {
        const nextStrikes = rushStrikes + 1;
        setRushStrikes(nextStrikes);
        if (nextStrikes >= 3) {
          setRushOver(true);
          setRushActive(false);
          setFeedback(`3 strikes! Final Rush Score: ${rushScore}`);
        } else {
          setFeedback(`Nope, ${mv.san} misses it! (${3 - nextStrikes} strikes left)`);
        }
      } else {
        setFeedback(`${mv.san} isn’t the sharpest! Scan Checks → Captures → Threats.`);
        onRecordSolve(puzzle.id, puzzle.rating, false, 0);
      }
      return false;
    }
  };

  const handleCheckCct = () => {
    setCalcRevealed(true);
    const cleaned = calcInput.trim().toLowerCase().replace(/[+#!?]/g, '');
    const firstExpected = puzzle.solution[0].toLowerCase().replace(/[+#!?]/g, '');
    if (cleaned.startsWith(firstExpected)) {
      sound.brilliant();
      setSolved(true);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      onRecordSolve(puzzle.id, puzzle.rating, true, nextStreak);
      onCelebrate(`Mental Calc Nailed! +22 XP`);
      setFeedback(`BOOM! Your mental move matched ${puzzle.solution[0]}! Full line: ${puzzle.solution.join(' → ')}`);
    } else {
      sound.wrong();
      setFeedback(`Actual forcing line: ${puzzle.solution.join(' → ')}. ${puzzle.explanation}`);
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      {/* Header & Mode Switch */}
      <div className="toon-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Brain className="text-amber-400" /> Calculation &amp; Tactics Lab
          </h1>
          <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
            Train sharp blitz tactics, run a 2-minute Puzzle Rush, or calculate blind with the <strong>CCT Arrow Trainer</strong>!
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setMode('rated'); setRushActive(false); setRushOver(false); goToPuzzle(queueIdx); }}
            className={`toon-btn px-3.5 py-2 text-xs ${mode === 'rated' ? 'toon-btn-amber' : 'toon-btn-surface'}`}
          >
            <Brain size={15} /> Rated Puzzles
          </button>
          <button onClick={startRush} className={`toon-btn px-3.5 py-2 text-xs ${mode === 'rush' ? 'toon-btn-red' : 'toon-btn-surface'}`}>
            <Zap size={15} fill="currentColor" /> Puzzle Rush
          </button>
          <button
            onClick={() => { setMode('cct'); setRushActive(false); goToPuzzle(queueIdx); }}
            className={`toon-btn px-3.5 py-2 text-xs ${mode === 'cct' ? 'toon-btn-cyan' : 'toon-btn-surface'}`}
          >
            <PenTool size={15} /> CCT Blind Calc
          </button>
        </div>
      </div>

      {/* Theme Filters */}
      {mode !== 'rush' && (
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'sacrifice', 'mate', 'fork', 'pin', 'trap', 'deflection', 'smothered', 'greek-gift', 'king-hunt'] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setThemeFilter(t); goToPuzzle(0); }}
              className={`toon-btn px-3 py-1.5 text-xs capitalize ${
                themeFilter === t ? 'toon-btn-green' : 'toon-btn-surface'
              }`}
            >
              {t.replace('-', ' ')}
            </button>
          ))}
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-5 items-start">
        <div className="flex flex-col items-center gap-3">
          <ChessBoard
            fen={fen}
            orientation={playerSide}
            themeId={stats.settings.boardTheme}
            pieceStyle={stats.settings.pieceStyle}
            showCoordinates={stats.settings.showCoordinates}
            editFx={stats.settings.editFx}
            lastMove={lastMove}
            moveBadge={solved && lastMove ? { square: lastMove.to, type: 'brilliant' } : null}
            arrows={solved || calcRevealed ? puzzle.arrowsOnSolve || [] : []}
            arrowDrawMode={mode === 'cct' && !calcRevealed}
            arrowDrawColor="cyan"
            userArrowsControlled={mode === 'cct' ? calcArrows : undefined}
            onUserArrowsChange={mode === 'cct' ? setCalcArrows : undefined}
            interactive={mode !== 'cct' && !solved && !rushOver}
            playerColor={playerSide}
            onMove={handlePuzzleMove}
            maxWidth={550}
          />

          <div className="flex flex-wrap gap-2 justify-center">
            {mode === 'cct' && (
              <button onClick={() => setCalcArrows([])} className="toon-btn toon-btn-surface px-3 py-2 text-xs">
                <Trash2 size={14} /> Clear Arrows ({calcArrows.length})
              </button>
            )}
            <button onClick={() => setShowCct((s) => !s)} className="toon-btn toon-btn-surface px-3.5 py-2 text-xs">
              <HelpCircle size={15} /> {showCct ? 'Hide CCT Hint' : 'CCT Hint'}
            </button>
            <button
              onClick={() => {
                setSolPly(puzzle.solution.length);
                setSolved(true);
                setCalcRevealed(true);
                setFeedback(`Solution: ${puzzle.solution.join(' → ')}. ${puzzle.explanation}`);
              }}
              disabled={solved}
              className="toon-btn toon-btn-amber px-3.5 py-2 text-xs"
            >
              <Eye size={15} /> Show Solution
            </button>
            <button
              onClick={() => goToPuzzle(queueIdx + 1)}
              className="toon-btn toon-btn-green px-4 py-2 text-xs"
            >
              Next Puzzle <SkipForward size={15} />
            </button>
          </div>
        </div>

        {/* Right Coaching / Rush / CCT Panel */}
        <div className="flex flex-col gap-3.5">
          {/* Stats Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            {mode === 'rush' ? (
              <>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-mono font-bold text-xl text-rose-400 flex items-center justify-center gap-1 tabular-nums">
                    <Timer size={16} /> {rushSec}s
                  </div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Time</div>
                </div>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-display font-bold text-xl text-emerald-400 tabular-nums">{rushScore}</div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Solved</div>
                </div>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-display font-bold text-lg text-rose-400">
                    {'✕'.repeat(rushStrikes) || '—'}{' '}
                    <span className="opacity-30">{'○'.repeat(Math.max(0, 3 - rushStrikes))}</span>
                  </div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Strikes</div>
                </div>
              </>
            ) : (
              <>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-display font-bold text-xl text-amber-400 tabular-nums">{stats.puzzleRating}</div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Rating</div>
                </div>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-display font-bold text-xl text-cyan-400 flex items-center justify-center gap-1 tabular-nums">
                    <Flame size={15} /> {streak}
                  </div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Streak</div>
                </div>
                <div className="toon-card-soft p-3 text-center">
                  <div className="font-display font-bold text-xl text-emerald-400 tabular-nums">
                    {stats.puzzleSolvedIds.length}/{PUZZLES.length}
                  </div>
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Cleared</div>
                </div>
              </>
            )}
          </div>

          <div className="toon-card p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  {playerSide === 'w' ? 'White to move' : 'Black to move'} · Rated {puzzle.rating}
                </div>
                <h2 className="font-display text-2xl font-bold">{puzzle.title}</h2>
              </div>
              {solved && <CheckCircle2 size={24} className="text-emerald-400 shrink-0" />}
            </div>

            <p className="text-sm font-semibold">{puzzle.prompt}</p>

            <div className="flex flex-wrap gap-1.5">
              {puzzle.themes.map((t) => (
                <span key={t} className="toon-pill bg-amber-500/15 text-amber-300 border-amber-500/35 capitalize">
                  {t.replace('-', ' ')}
                </span>
              ))}
            </div>

            {/* CCT Blind-Calc Input Panel */}
            {mode === 'cct' && (
              <div className="toon-card-soft p-3.5 flex flex-col gap-2.5 border-cyan-400/50">
                <div className="font-display font-bold text-sm text-cyan-300">
                  Blind Calculation Mode
                </div>
                <p className="text-xs font-semibold" style={{ color: 'var(--gp-text-muted)' }}>
                  1) Drag directly on the board to sketch your candidate arrows without moving any pieces.<br />
                  2) Type the forcing move/line you calculated (e.g. <code>{puzzle.solution[0].slice(0, 2)}...</code>):
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={calcInput}
                    onChange={(e) => setCalcInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && calcInput.trim() && handleCheckCct()}
                    placeholder="e.g. Nxf7 Kxf7 Qf3+"
                    className="flex-1 rounded-xl border-2 px-3 py-2 font-mono text-sm font-bold outline-none"
                    style={{
                      background: 'var(--gp-bg)',
                      borderColor: 'var(--gp-border)',
                      color: 'var(--gp-text)',
                    }}
                  />
                  <button
                    onClick={handleCheckCct}
                    disabled={!calcInput.trim()}
                    className="toon-btn toon-btn-cyan px-4 py-2 text-sm"
                  >
                    Verify
                  </button>
                </div>
              </div>
            )}

            {/* CCT Checklist Hint */}
            {showCct && (
              <div className="toon-card-soft p-3.5 flex flex-col gap-1.5 text-xs font-semibold">
                <div><strong className="text-rose-400">1. Checks:</strong> {puzzle.cctHint.checks}</div>
                <div><strong className="text-amber-400">2. Captures:</strong> {puzzle.cctHint.captures}</div>
                <div><strong className="text-cyan-400">3. Threats:</strong> {puzzle.cctHint.threats}</div>
              </div>
            )}

            {feedback && (
              <div
                className={`rounded-xl p-3 text-sm font-semibold border-2 ${
                  solved
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/45 text-rose-200'
                }`}
              >
                {feedback}
              </div>
            )}

            {rushOver && (
              <button onClick={startRush} className="toon-btn toon-btn-green w-full py-3 text-base">
                Play Rush Again!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
