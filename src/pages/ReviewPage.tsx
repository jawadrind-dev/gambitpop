import React, { useEffect, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  LineChart,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { evalToWinPercent, formatEval, reviewFullGame } from '../engine/analyzer';
import { sound } from '../audio/sound';
import { ChessBoard } from '../components/ChessBoard';
import { EvalBar } from '../components/EvalBar';
import { BADGE_META, BadgeIcon } from '../components/BadgeIcon';
import { MoveList } from '../components/MoveList';
import type {
  AnalyzedMove,
  MoveClassification,
  PendingReviewLaunch,
  UserStats,
} from '../types/chess';

const SAMPLE_OPERA_PGN = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#`;

interface ReviewPageProps {
  stats: UserStats;
  launchConfig: PendingReviewLaunch | null;
  onConsumeLaunch: () => void;
  onCelebrate: (msg?: string) => void;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  stats,
  launchConfig,
  onConsumeLaunch,
  onCelebrate,
}) => {
  const [pgnInput, setPgnInput] = useState(SAMPLE_OPERA_PGN);
  const [title, setTitle] = useState('The Opera Game (Sample)');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ cur: 0, tot: 0 });
  const [error, setError] = useState<string | null>(null);

  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [wAcc, setWAcc] = useState<number | null>(null);
  const [bAcc, setBAcc] = useState<number | null>(null);
  const [counts, setCounts] = useState<Record<'w' | 'b', Record<MoveClassification, number>> | null>(null);
  const [ply, setPly] = useState(0);

  // Retry Mistakes mode
  const [retryMode, setRetryMode] = useState(false);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retryMsg, setRetryMsg] = useState<string | null>(null);

  const runReview = async (pgnText: string, gameTitle?: string) => {
    setLoading(true);
    setError(null);
    setRetryMode(false);
    setTitle(gameTitle || 'Reviewed Game');
    const res = await reviewFullGame(pgnText, stats.settings.engineMode, (cur, tot) => {
      setProgress({ cur, tot });
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setMoves(res.moves);
    setWAcc(res.whiteAccuracy);
    setBAcc(res.blackAccuracy);
    setCounts(res.counts);
    setPly(res.moves.length ? 1 : 0);
    sound.correct();
    onCelebrate(`Review ready! White ${res.whiteAccuracy}% · Black ${res.blackAccuracy}%`);
  };

  useEffect(() => {
    if (launchConfig?.pgn) {
      setPgnInput(launchConfig.pgn);
      void runReview(launchConfig.pgn, launchConfig.title);
      onConsumeLaunch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchConfig]);

  const mistakes = moves.filter(
    (m) =>
      (m.classification === 'mistake' ||
        m.classification === 'blunder' ||
        m.classification === 'miss') &&
      m.bestMoveUci
  );

  const currentMove = ply > 0 ? moves[ply - 1] : null;
  const retryMove = retryMode ? mistakes[retryIdx % Math.max(1, mistakes.length)] : null;
  const boardFen = retryMove
    ? retryMove.fenBefore
    : currentMove
    ? currentMove.fenAfter
    : new Chess().fen();

  const handleRetryAttempt = (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
    if (!retryMove?.bestMoveUci) return false;
    const g = new Chess(retryMove.fenBefore);
    let mv;
    try {
      mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;
    const uci = mv.from + mv.to + (mv.promotion || '');
    if (uci === retryMove.bestMoveUci) {
      sound.brilliant();
      setRetryMsg(`NAILED IT!! ${mv.san} was the best move!`);
      return true;
    }
    sound.wrong();
    setRetryMsg(`Not ${mv.san} — try finding ${retryMove.bestMoveSan}!`);
    return false;
  };

  // SVG Eval Sparkline Graph
  const renderEvalGraph = () => {
    if (!moves.length) return null;
    const w = 360, h = 76;
    const pts = moves.map((m, i) => {
      const x = moves.length === 1 ? w / 2 : (i / (moves.length - 1)) * w;
      const pct = evalToWinPercent(m.evalAfter) / 100;
      const y = h - pct * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const activeX = moves.length <= 1 ? w / 2 : ((Math.max(0, ply - 1)) / (moves.length - 1)) * w;
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[76px] rounded-xl border-2 cursor-pointer overflow-hidden"
        style={{ background: '#1e2128', borderColor: 'var(--gp-border)' }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientX - rect.left) / rect.width;
          const idx = Math.round(ratio * (moves.length - 1));
          setPly(Math.max(1, Math.min(moves.length, idx + 1)));
        }}
      >
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="rgba(255,255,255,0.22)" strokeDasharray="4 4" />
        <polygon points={`0,${h} ${pts.join(' ')} ${w},${h}`} fill="rgba(238,238,210,0.85)" />
        <polyline points={pts.join(' ')} fill="none" stroke="#81b64c" strokeWidth="2.2" />
        <line x1={activeX} y1="0" x2={activeX} y2={h} stroke="#26c6da" strokeWidth="2.4" />
      </svg>
    );
  };

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      <div className="toon-card p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
              <LineChart className="text-rose-400" /> Game Review &amp; PGN Studio
            </h1>
            <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
              Analyze every move with accuracy %, <strong className="text-cyan-300">!!</strong> brilliancy detection, eval graph, and Retry Mistakes!
            </p>
          </div>
          <button
            onClick={() => {
              setPgnInput(SAMPLE_OPERA_PGN);
              void runReview(SAMPLE_OPERA_PGN, 'The Opera Game (Morphy)');
            }}
            className="toon-btn toon-btn-cyan px-3.5 py-2 text-xs"
          >
            <Sparkles size={15} /> Try Opera Game
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={2}
            placeholder="Paste any PGN here (e.g. 1. e4 e5 2. Nf3 Nc6 ...)"
            className="flex-1 rounded-xl border-2 px-3 py-2 font-mono text-xs font-semibold outline-none resize-none"
            style={{ background: 'var(--gp-bg)', borderColor: 'var(--gp-border)', color: 'var(--gp-text)' }}
          />
          <button
            onClick={() => void runReview(pgnInput)}
            disabled={loading || !pgnInput.trim()}
            className="toon-btn toon-btn-green px-5 py-3 text-sm shrink-0"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Play size={17} fill="currentColor" />}
            {loading ? `${progress.cur}/${progress.tot}` : 'Analyze Game'}
          </button>
        </div>

        {error && <p className="text-xs font-bold text-rose-400">{error}</p>}

        {stats.recentGames.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] font-bold uppercase mr-1" style={{ color: 'var(--gp-text-dim)' }}>
              Your Games:
            </span>
            {stats.recentGames.slice(0, 5).map((g) => (
              <button
                key={g.id}
                onClick={() => {
                  setPgnInput(g.pgn);
                  void runReview(g.pgn, `vs ${g.botName} (${g.result})`);
                }}
                className="toon-btn toon-btn-surface px-2.5 py-1 text-xs"
              >
                vs {g.botName} · {g.result.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results Stage */}
      {moves.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-5 items-start">
          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-2.5 w-full max-w-[590px] items-stretch">
              <EvalBar
                evalWhite={retryMove ? retryMove.evalBefore : currentMove?.evalAfter ?? 20}
                mateWhite={retryMove ? retryMove.mateBefore : currentMove?.mateAfter ?? null}
              />
              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={boardFen}
                  orientation={retryMove ? retryMove.side : 'w'}
                  themeId={stats.settings.boardTheme}
                  pieceStyle={stats.settings.pieceStyle}
                  showCoordinates={stats.settings.showCoordinates}
                  editFx={stats.settings.editFx}
                  lastMove={!retryMode && currentMove ? { from: currentMove.from, to: currentMove.to } : null}
                  moveBadge={
                    !retryMode && currentMove
                      ? { square: currentMove.to, type: currentMove.classification }
                      : null
                  }
                  arrows={
                    !retryMode &&
                    currentMove?.bestMoveUci &&
                    currentMove.bestMoveUci !== currentMove.uci &&
                    (currentMove.classification === 'inaccuracy' ||
                      currentMove.classification === 'mistake' ||
                      currentMove.classification === 'blunder' ||
                      currentMove.classification === 'miss')
                      ? [
                          {
                            from: currentMove.bestMoveUci.slice(0, 2),
                            to: currentMove.bestMoveUci.slice(2, 4),
                            color: 'green',
                          },
                        ]
                      : []
                  }
                  interactive={Boolean(retryMove)}
                  playerColor={retryMove?.side ?? 'both'}
                  onMove={retryMove ? handleRetryAttempt : undefined}
                  maxWidth={550}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-center">
              {!retryMode ? (
                <>
                  <button onClick={() => setPly(1)} className="toon-btn toon-btn-surface px-3 py-2 text-xs">
                    <RotateCcw size={15} /> Start
                  </button>
                  <button aria-label="Previous move" onClick={() => setPly((p) => Math.max(1, p - 1))} disabled={ply <= 1} className="toon-btn toon-btn-surface px-3.5 py-2 text-sm">
                    <ChevronLeft size={18} />
                  </button>
                  <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))} disabled={ply >= moves.length} className="toon-btn toon-btn-green px-5 py-2 text-sm">
                    Next <ChevronRight size={18} />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setRetryIdx((i) => i + 1);
                    setRetryMsg(null);
                  }}
                  className="toon-btn toon-btn-cyan px-4 py-2 text-sm"
                >
                  Next Mistake ({(retryIdx % mistakes.length) + 1}/{mistakes.length}) →
                </button>
              )}

              {mistakes.length > 0 && (
                <button
                  onClick={() => {
                    setRetryMode((r) => !r);
                    setRetryIdx(0);
                    setRetryMsg(null);
                  }}
                  className={`toon-btn px-4 py-2 text-xs ${retryMode ? 'toon-btn-red' : 'toon-btn-amber'}`}
                >
                  {retryMode ? 'Exit Retry Mode' : `Retry Mistakes (${mistakes.length})`}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            {/* Accuracy Scorecards */}
            <div className="toon-card p-4 flex flex-col gap-3">
              <div className="font-display font-bold text-sm truncate">{title}</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="toon-card-soft p-3 text-center">
                  <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>White Accuracy</div>
                  <div className="font-display text-3xl font-extrabold text-white tabular-nums">{wAcc}%</div>
                </div>
                <div className="toon-card-soft p-3 text-center">
                  <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Black Accuracy</div>
                  <div className="font-display text-3xl font-extrabold text-cyan-300 tabular-nums">{bAcc}%</div>
                </div>
              </div>

              {renderEvalGraph()}

              {counts && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-bold">
                  {(['brilliant', 'great', 'best', 'inaccuracy', 'mistake', 'blunder'] as MoveClassification[]).map((k) => (
                    <div key={k} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <BadgeIcon type={k} size="xs" />
                        <span>{BADGE_META[k].label}</span>
                      </span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--gp-text-muted)' }}>
                        {counts.w[k]} / {counts.b[k]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Move Coaching */}
            {retryMove ? (
              <div className="toon-card p-4 flex flex-col gap-2 border-amber-400/70">
                <div className="font-display font-bold text-amber-300">
                  Find the Better Move! (Move {retryMove.moveNumber})
                </div>
                <p className="text-xs font-semibold">
                  You played <strong>{retryMove.san}</strong> ({BADGE_META[retryMove.classification].label}). Find the strongest move on the board!
                </p>
                {retryMsg && <p className="text-sm font-bold text-cyan-300 pt-1">{retryMsg}</p>}
              </div>
            ) : currentMove ? (
              <div className="toon-card p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base">
                    {currentMove.moveNumber}. {currentMove.side === 'b' ? '... ' : ''}{currentMove.san}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold tabular-nums text-cyan-300">
                      {formatEval(currentMove.evalAfter, currentMove.mateAfter)}
                    </span>
                    <BadgeIcon type={currentMove.classification} size="sm" showLabel />
                  </div>
                </div>
                <p className="text-sm font-semibold">{currentMove.comment}</p>
                {currentMove.pvSan?.length ? (
                  <div className="font-mono text-[11px] font-semibold" style={{ color: 'var(--gp-text-dim)' }}>
                    Best continuation: {currentMove.pvSan.slice(0, 5).join(' ')}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="toon-card p-3.5">
              <MoveList
                moves={moves.map((m) => ({
                  san: m.san,
                  ply: m.ply,
                  badge: m.classification,
                }))}
                activePly={ply}
                onJump={(p) => {
                  setRetryMode(false);
                  setPly(p);
                }}
                maxHeight={210}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
