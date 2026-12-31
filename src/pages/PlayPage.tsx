import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Copy,
  Download,
  Flag,
  Lightbulb,
  LineChart,
  PenTool,
  RotateCcw,
  RotateCw,
  Undo2,
  Users,
  Zap,
} from 'lucide-react';
import { BOTS, getBotById } from '../data/bots';
import { TIME_CONTROLS } from '../data/themes';
import { sound } from '../audio/sound';
import { analyzeWithPreferredEngine } from '../engine/stockfishBridge';
import { classifySingleMove, formatEval } from '../engine/analyzer';
import { ChessBoard } from '../components/ChessBoard';
import { BotAvatar } from '../components/BotAvatar';
import { EvalBar } from '../components/EvalBar';
import { MoveList, type MoveEntry } from '../components/MoveList';
import { BadgeIcon } from '../components/BadgeIcon';
import type {
  BoardArrow,
  BotMood,
  ColorSide,
  GameRecord,
  MoveClassification,
  PendingPlayLaunch,
  PendingReviewLaunch,
  UserStats,
} from '../types/chess';

interface PlayPageProps {
  stats: UserStats;
  launchConfig: PendingPlayLaunch | null;
  onConsumeLaunch: () => void;
  onRecordGame: (g: GameRecord) => void;
  onLaunchReview: (cfg: PendingReviewLaunch) => void;
  onUpdateSettings: (patch: Partial<UserStats['settings']>) => void;
  onCelebrate: (msg?: string) => void;
}

const PIECE_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function computeMaterialDiff(fen: string): { whiteLead: number } {
  const board = fen.split(' ')[0];
  let w = 0, b = 0;
  for (const ch of board) {
    const l = ch.toLowerCase();
    if (!PIECE_VAL[l]) continue;
    if (ch === l) b += PIECE_VAL[l];
    else w += PIECE_VAL[l];
  }
  return { whiteLead: w - b };
}

export const PlayPage: React.FC<PlayPageProps> = ({
  stats,
  launchConfig,
  onConsumeLaunch,
  onRecordGame,
  onLaunchReview,
  onUpdateSettings,
  onCelebrate,
}) => {
  const [botId, setBotId] = useState<string>('foxy');
  const [passAndPlay, setPassAndPlay] = useState(false);
  const [timeControlId, setTimeControlId] = useState<string>('blitz-3-2');
  const [playerColor, setPlayerColor] = useState<ColorSide>('w');
  const [flipped, setFlipped] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [arrowTool, setArrowTool] = useState(false);

  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState<{ result: 'win' | 'loss' | 'draw'; reason: string } | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const gameRef = useRef<Chess>(new Chess());

  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [viewPly, setViewPly] = useState<number>(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [moveBadge, setMoveBadge] = useState<{ square: string; type: MoveClassification } | null>(null);
  const [hintArrows, setHintArrows] = useState<BoardArrow[]>([]);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [evalWhite, setEvalWhite] = useState(20);
  const [mateWhite, setMateWhite] = useState<number | null>(null);
  const [showEvalBar, setShowEvalBar] = useState(true);
  const [engineUsed, setEngineUsed] = useState<'gambitbot' | 'stockfish'>(stats.settings.engineMode);
  const [shakeKey, setShakeKey] = useState(0);

  const [whiteTime, setWhiteTime] = useState(180);
  const [blackTime, setBlackTime] = useState(180);
  const [botThinking, setBotThinking] = useState(false);
  const [botMood, setBotMood] = useState<BotMood>('idle');
  const [botMessage, setBotMessage] = useState('');
  const [coachTip, setCoachTip] = useState('Play boldly! Control the center, develop fast, and scan CCT every move.');
  const [lastClassification, setLastClassification] = useState<MoveClassification | null>(null);
  const [copied, setCopied] = useState(false);

  const bot = getBotById(botId);
  const tc = TIME_CONTROLS.find((t) => t.id === timeControlId) || TIME_CONTROLS[4];
  const prevEvalRef = useRef<number>(20);
  const botTimerRef = useRef<number | null>(null);
  const savedRef = useRef<boolean>(false);

  const startNewGame = useCallback(
    (opts?: { botId?: string; tcId?: string; side?: ColorSide; startFen?: string; pgnMoves?: string[]; pass?: boolean }) => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      const nextBotId = opts?.botId ?? botId;
      const nextTcId = opts?.tcId ?? timeControlId;
      const nextSide = opts?.side ?? playerColor;
      const nextPass = opts?.pass ?? passAndPlay;
      const nextTc = TIME_CONTROLS.find((t) => t.id === nextTcId) || TIME_CONTROLS[4];
      const nextBot = getBotById(nextBotId);

      const g = opts?.startFen ? new Chess(opts.startFen) : new Chess();
      const entries: MoveEntry[] = [];
      let lm: { from: string; to: string } | null = null;
      if (opts?.pgnMoves?.length) {
        for (let i = 0; i < opts.pgnMoves.length; i++) {
          try {
            const mv = g.move(opts.pgnMoves[i]);
            if (mv) {
              entries.push({ san: mv.san, ply: i + 1, badge: 'book' });
              lm = { from: mv.from, to: mv.to };
            }
          } catch {
            break;
          }
        }
      }

      gameRef.current = g;
      setBotId(nextBotId);
      setTimeControlId(nextTcId);
      setPlayerColor(nextSide);
      setPassAndPlay(nextPass);
      setFlipped(nextSide === 'b');
      setFen(g.fen());
      setMoves(entries);
      setViewPly(entries.length);
      setLastMove(lm);
      setMoveBadge(null);
      setHintArrows([]);
      setPremove(null);
      setEvalWhite(20);
      setMateWhite(null);
      prevEvalRef.current = 20;
      setWhiteTime(nextTc.initialSec);
      setBlackTime(nextTc.initialSec);
      setGameOver(null);
      setGameStarted(true);
      setBotThinking(false);
      setBotMood('idle');
      setBotMessage(randomFrom(nextBot.quotes.start));
      setCoachTip(
        nextPass
          ? 'Pass & Play active! Share one device with a friend.'
          : `You are playing ${nextSide === 'w' ? 'White' : 'Black'} vs ${nextBot.name} (${nextBot.rating}).`
      );
      setLastClassification(null);
      setShowSetup(false);
      savedRef.current = false;
      sound.pop();
    },
    [botId, timeControlId, playerColor, passAndPlay]
  );

  // Consume deep-links from Home / Openings / Brilliancies
  useEffect(() => {
    if (launchConfig) {
      startNewGame({
        botId: launchConfig.botId,
        tcId: launchConfig.timeControlId,
        side: launchConfig.playerColor ?? 'w',
        startFen: launchConfig.fen,
        pgnMoves: launchConfig.pgnMoves,
        pass: false,
      });
      onConsumeLaunch();
    } else if (!gameStarted) {
      setBotMessage(randomFrom(bot.quotes.start));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchConfig]);

  const finishGame = useCallback(
    (result: 'win' | 'loss' | 'draw', reason: string) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setGameOver({ result, reason });
      setBotThinking(false);
      setPremove(null);

      if (result === 'win') {
        if (reason === 'Checkmate') sound.checkmate();
        else sound.victory();
        setBotMood('defeated');
        setBotMessage(randomFrom(bot.quotes.lose));
        onCelebrate(`VICTORY vs ${bot.name}! +60 XP`);
      } else if (result === 'loss') {
        if (reason === 'Checkmate') sound.checkmate();
        else sound.defeat();
        setBotMood('victory');
        setBotMessage(randomFrom(bot.quotes.win));
      } else {
        sound.pop();
        setBotMood('idle');
        setBotMessage('Draw! Fierce battle!');
      }

      if (!passAndPlay) {
        onRecordGame({
          id: `g-${Date.now()}`,
          date: new Date().toISOString(),
          botId: bot.id,
          botName: bot.name,
          botRating: bot.rating,
          playerColor,
          timeControlLabel: tc.label,
          result,
          reason,
          pgn: gameRef.current.pgn(),
          movesCount: Math.ceil(gameRef.current.history().length / 2),
        });
      }
    },
    [bot, onCelebrate, onRecordGame, passAndPlay, playerColor, tc.label]
  );

  // Real-time Speed Chess Clock!
  useEffect(() => {
    if (!gameStarted || gameOver || tc.category === 'unlimited' || moves.length === 0) return;
    const interval = window.setInterval(() => {
      const turn = gameRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((t) => {
          const next = t - 0.1;
          if (t > 10 && next <= 10 && playerColor === 'w') sound.tick(next <= 5);
          if (Math.ceil(t) !== Math.ceil(next) && next <= 5 && next > 0 && playerColor === 'w') sound.tick(true);
          if (next <= 0) {
            finishGame(playerColor === 'w' ? 'loss' : 'win', 'Time out');
            return 0;
          }
          return next;
        });
      } else {
        setBlackTime((t) => {
          const next = t - 0.1;
          if (t > 10 && next <= 10 && playerColor === 'b') sound.tick(next <= 5);
          if (Math.ceil(t) !== Math.ceil(next) && next <= 5 && next > 0 && playerColor === 'b') sound.tick(true);
          if (next <= 0) {
            finishGame(playerColor === 'b' ? 'loss' : 'win', 'Time out');
            return 0;
          }
          return next;
        });
      }
    }, 100);
    return () => clearInterval(interval);
  }, [gameStarted, gameOver, tc.category, moves.length, playerColor, finishGame]);

  const checkGameEndState = useCallback(
    (g: Chess) => {
      if (g.isCheckmate()) {
        const winnerColor = g.turn() === 'w' ? 'b' : 'w';
        const res = passAndPlay ? 'win' : winnerColor === playerColor ? 'win' : 'loss';
        finishGame(res, 'Checkmate');
        setShakeKey((k) => k + 1);
        return true;
      }
      if (g.isStalemate()) {
        finishGame('draw', 'Stalemate');
        return true;
      }
      if (g.isInsufficientMaterial()) {
        finishGame('draw', 'Insufficient material');
        return true;
      }
      if (g.isThreefoldRepetition()) {
        finishGame('draw', 'Threefold repetition');
        return true;
      }
      if (g.isDraw()) {
        finishGame('draw', '50-move draw');
        return true;
      }
      return false;
    },
    [finishGame, passAndPlay, playerColor]
  );

  // Evaluate player move lightly & give instant coaching badge + bot mood reaction!
  const evaluateMoveFeedback = useCallback(
    async (
      fenBefore: string,
      fenAfter: string,
      side: ColorSide,
      san: string,
      uci: string,
      toSq: string,
      ply: number,
      wasCapture: boolean,
      isMate: boolean
    ) => {
      const beforeEval = prevEvalRef.current;
      const mode = stats.settings.engineMode;
      const { result, engineUsed: used } = await analyzeWithPreferredEngine(mode, {
        fen: fenAfter,
        depth: 3,
        maxTimeMs: 180,
        stockfishDepth: 7,
      });
      setEngineUsed(used);
      const afterEval = isMate ? (side === 'w' ? 30000 : -30000) : result.evalWhite;
      setEvalWhite(afterEval);
      setMateWhite(result.mateWhite);
      prevEvalRef.current = afterEval;

      const cls = classifySingleMove({
        side,
        san,
        uci,
        fenBefore,
        fenAfter,
        evalBefore: beforeEval,
        evalAfter: afterEval,
        ply,
        isCheckmate: isMate,
        wasCapture,
      });

      setMoves((prev) =>
        prev.map((m) => (m.ply === ply ? { ...m, badge: cls.classification } : m))
      );
      setMoveBadge({ square: toSq, type: cls.classification });
      setLastClassification(cls.classification);
      setCoachTip(cls.comment);

      if (!passAndPlay && side === playerColor) {
        if (cls.classification === 'brilliant') {
          sound.brilliant();
          setBotMood('brilliant');
          setBotMessage(randomFrom(bot.quotes.brilliant));
          onCelebrate('BRILLIANT!!');
        } else if (cls.classification === 'blunder') {
          sound.blunder();
          setBotMood('smug');
          setBotMessage(randomFrom(bot.quotes.blunder));
        } else if (cls.classification === 'great' || cls.classification === 'best') {
          if (cls.classification === 'great') sound.great();
          setBotMood('shocked');
          setBotMessage(randomFrom(bot.quotes.goodMove));
        }
      }
    },
    [bot, onCelebrate, passAndPlay, playerColor, stats.settings.engineMode]
  );

  // Bot turn runner
  const triggerBotMove = useCallback(async () => {
    const g = gameRef.current;
    if (passAndPlay || gameOver || !gameStarted) return;
    if (g.turn() === playerColor || g.isGameOver()) return;

    setBotThinking(true);
    setBotMood('thinking');

    const histKey = g.history().join(' ') || 'start';
    const bookOpts = bot.bookMoves[histKey];
    let chosenSan: string | null = null;
    let chosenUci: string | null = null;

    if (bookOpts?.length) {
      const candidate = randomFrom(bookOpts);
      const test = new Chess(g.fen());
      try {
        if (test.move(candidate)) chosenSan = candidate;
      } catch {
        // ignore invalid book
      }
    }

    const thinkDelay = tc.category === 'bullet' ? 140 : 280 + Math.random() * 220;

    if (!chosenSan) {
      const useSf = bot.preferStockfish && stats.settings.engineMode === 'stockfish';
      const { result, engineUsed: used } = await analyzeWithPreferredEngine(
        useSf ? 'stockfish' : 'gambitbot',
        {
          fen: g.fen(),
          depth: bot.searchDepth,
          maxTimeMs: tc.category === 'bullet' ? Math.min(200, bot.maxTimeMs) : bot.maxTimeMs,
          aggression: bot.aggression,
          gambitBias: bot.gambitBias,
          skillNoise: bot.skillNoise,
          blunderChance: bot.blunderChance,
          multiPv: 3,
          stockfishDepth: Math.max(4, Math.round((bot.stockfishSkill ?? 10) * 0.55)),
          stockfishSkill: bot.stockfishSkill ?? 10,
        }
      );
      setEngineUsed(used);
      if (result.bestMove) {
        chosenUci = result.bestMove.uci;
        setEvalWhite(result.evalWhite);
        setMateWhite(result.mateWhite);
        prevEvalRef.current = result.evalWhite;
      }
    }

    botTimerRef.current = window.setTimeout(() => {
      if (gameRef.current.turn() === playerColor || gameRef.current.isGameOver()) {
        setBotThinking(false);
        return;
      }
      const fenBefore = gameRef.current.fen();
      let mv = null;
      try {
        if (chosenSan) {
          mv = gameRef.current.move(chosenSan);
        } else if (chosenUci) {
          mv = gameRef.current.move({
            from: chosenUci.slice(0, 2),
            to: chosenUci.slice(2, 4),
            promotion: (chosenUci[4] as 'q' | 'r' | 'b' | 'n') || 'q',
          });
        }
        if (!mv) {
          const all = gameRef.current.moves();
          if (all.length) mv = gameRef.current.move(all[0]);
        }
      } catch {
        const all = gameRef.current.moves();
        if (all.length) mv = gameRef.current.move(all[0]);
      }

      setBotThinking(false);
      if (!mv) return;

      const ply = gameRef.current.history().length;
      if (tc.incrementSec > 0) {
        if (mv.color === 'w') setWhiteTime((t) => t + tc.incrementSec);
        else setBlackTime((t) => t + tc.incrementSec);
      }

      setFen(gameRef.current.fen());
      setLastMove({ from: mv.from, to: mv.to });
      setHintArrows([]);
      setMoveBadge(null);
      setMoves((prev) => [...prev, { san: mv.san, ply }]);
      setViewPly(ply);

      if (gameRef.current.inCheck()) {
        sound.check();
        setBotMood('smug');
        setBotMessage(randomFrom(bot.quotes.check));
      } else if (mv.captured) {
        sound.capture();
        setBotMood('happy');
        setBotMessage(randomFrom(bot.quotes.capture));
      } else if (mv.flags.includes('k') || mv.flags.includes('q')) {
        sound.castle();
        setBotMood('idle');
      } else {
        sound.move(true);
        setBotMood('idle');
      }

      const ended = checkGameEndState(gameRef.current);
      if (!ended) {
        // Store updated eval quietly
        if (chosenSan) {
          void analyzeWithPreferredEngine('gambitbot', {
            fen: gameRef.current.fen(),
            depth: 3,
            maxTimeMs: 120,
          }).then(({ result }) => {
            setEvalWhite(result.evalWhite);
            prevEvalRef.current = result.evalWhite;
          });
        }
      }
      void fenBefore;
    }, thinkDelay);
  }, [bot, checkGameEndState, gameOver, gameStarted, passAndPlay, playerColor, stats.settings.engineMode, tc]);

  // Trigger bot move whenever turn switches to bot
  useEffect(() => {
    if (gameStarted && !gameOver && !passAndPlay && gameRef.current.turn() !== playerColor) {
      void triggerBotMove();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, gameStarted, gameOver, passAndPlay, playerColor]);

  // Auto-execute queued premove once it becomes player's turn!
  const handlePlayerMove = useCallback(
    (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
      if (gameOver) return false;
      if (!gameStarted) {
        setGameStarted(true);
        savedRef.current = false;
      }
      // Snap back to live position if browsing history
      if (viewPly !== moves.length) {
        setViewPly(moves.length);
      }

      const g = gameRef.current;
      const fenBefore = g.fen();
      let mv;
      try {
        mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
      } catch {
        sound.illegal();
        return false;
      }
      if (!mv) {
        sound.illegal();
        return false;
      }

      const ply = g.history().length;
      if (tc.incrementSec > 0 && ply > 1) {
        if (mv.color === 'w') setWhiteTime((t) => t + tc.incrementSec);
        else setBlackTime((t) => t + tc.incrementSec);
      }

      setFen(g.fen());
      setLastMove({ from: mv.from, to: mv.to });
      setHintArrows([]);
      setPremove(null);
      setMoves((prev) => [...prev, { san: mv.san, ply }]);
      setViewPly(ply);

      if (mv.promotion) sound.promote();
      else if (g.inCheck()) sound.check();
      else if (mv.captured) {
        sound.capture();
        setShakeKey((k) => k + 1);
      } else if (mv.flags.includes('k') || mv.flags.includes('q')) sound.castle();
      else sound.move();

      const ended = checkGameEndState(g);
      if (!ended) {
        void evaluateMoveFeedback(
          fenBefore,
          g.fen(),
          mv.color,
          mv.san,
          mv.from + mv.to + (mv.promotion || ''),
          mv.to,
          ply,
          Boolean(mv.captured),
          g.isCheckmate()
        );
      }
      return true;
    },
    [checkGameEndState, evaluateMoveFeedback, gameOver, gameStarted, moves.length, tc.incrementSec, viewPly]
  );

  useEffect(() => {
    if (
      premove &&
      !gameOver &&
      !passAndPlay &&
      gameRef.current.turn() === playerColor &&
      !botThinking
    ) {
      const ok = handlePlayerMove(premove.from, premove.to, 'q');
      if (!ok) setPremove(null);
    }
  }, [fen, premove, gameOver, passAndPlay, playerColor, botThinking, handlePlayerMove]);

  // Display FEN for browsing move history
  const displayFen = useMemo(() => {
    if (viewPly === moves.length) return fen;
    const g = new Chess();
    for (let i = 0; i < viewPly && i < moves.length; i++) {
      g.move(moves[i].san);
    }
    return g.fen();
  }, [fen, moves, viewPly]);

  const handleHint = async () => {
    if (gameOver) return;
    setCoachTip('Calculating sharpest attacking idea...');
    const { result } = await analyzeWithPreferredEngine(stats.settings.engineMode, {
      fen: gameRef.current.fen(),
      depth: 5,
      maxTimeMs: 420,
      stockfishDepth: 10,
      aggression: 1.35,
    });
    if (result.bestMove) {
      const tmp = new Chess(gameRef.current.fen());
      const m = tmp.move({
        from: result.bestMove.from,
        to: result.bestMove.to,
        promotion: (result.bestMove.promo as 'q' | 'r' | 'b' | 'n') || undefined,
      });
      setHintArrows([{ from: result.bestMove.from, to: result.bestMove.to, color: 'cyan' }]);
      setCoachTip(
        `Coach Hint: Try ${m?.san || result.bestMove.uci}! (Eval ${formatEval(result.evalWhite, result.mateWhite)})`
      );
      sound.pop();
    }
  };

  const handleUndo = () => {
    if (moves.length === 0) return;
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setBotThinking(false);
    const steps = !passAndPlay && gameRef.current.turn() === playerColor && moves.length >= 2 ? 2 : 1;
    for (let i = 0; i < steps; i++) gameRef.current.undo();
    const newHist = gameRef.current.history({ verbose: true });
    setFen(gameRef.current.fen());
    setMoves((prev) => prev.slice(0, newHist.length));
    setViewPly(newHist.length);
    const lm = newHist[newHist.length - 1];
    setLastMove(lm ? { from: lm.from, to: lm.to } : null);
    setMoveBadge(null);
    setHintArrows([]);
    setGameOver(null);
    savedRef.current = false;
    sound.move();
  };

  const handleCopyPgn = () => {
    navigator.clipboard?.writeText(gameRef.current.pgn() || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    sound.pop();
  };

  const handleDownloadPgn = () => {
    const blob = new Blob([gameRef.current.pgn() || ''], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gambitpop-vs-${bot.id}.pgn`;
    a.click();
    sound.pop();
  };

  const mat = computeMaterialDiff(displayFen);
  const topSide: ColorSide = flipped ? 'w' : 'b';
  const bottomSide: ColorSide = flipped ? 'b' : 'w';
  const topMatLead = topSide === 'w' ? Math.max(0, mat.whiteLead) : Math.max(0, -mat.whiteLead);
  const bottomMatLead = bottomSide === 'w' ? Math.max(0, mat.whiteLead) : Math.max(0, -mat.whiteLead);

  const PlayerBanner = (side: ColorSide, isTop: boolean) => {
    const isBotHere = !passAndPlay && side !== playerColor;
    const clockSec = side === 'w' ? whiteTime : blackTime;
    const isTurn = gameRef.current.turn() === side && !gameOver && gameStarted;
    const low = tc.category !== 'unlimited' && clockSec <= 15 && isTurn;
    const lead = isTop ? topMatLead : bottomMatLead;

    return (
      <div
        className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2 border-2"
        style={{
          background: 'var(--gp-surface)',
          borderColor: isTurn ? '#81b64c' : 'var(--gp-border)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isBotHere ? (
            <BotAvatar kind={bot.avatarKind} mood={botMood} bg={bot.bgGradient} size={42} />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#81b64c] to-[#4f7c25] border-2 border-[#233810] flex items-center justify-center font-display font-bold text-white shrink-0">
              {side === 'w' ? '♔' : '♚'}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm sm:text-base truncate">
                {isBotHere ? bot.name : passAndPlay ? (side === 'w' ? 'White' : 'Black') : 'You'}
              </span>
              {isBotHere && (
                <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-md bg-black/25" style={{ color: bot.accent }}>
                  {bot.rating}
                </span>
              )}
              {lead > 0 && (
                <span className="font-mono text-xs font-bold text-emerald-400">+{lead}</span>
              )}
            </div>
            {isBotHere && botMessage && (
              <p className="text-xs font-semibold truncate max-w-[210px] sm:max-w-[300px]" style={{ color: 'var(--gp-text-muted)' }}>
                “{botMessage}”
              </p>
            )}
          </div>
        </div>

        {tc.category !== 'unlimited' && (
          <div
            className={`font-mono font-bold text-lg sm:text-xl px-3 py-1 rounded-xl border-2 tabular-nums shrink-0 ${
              low ? 'animate-pulse bg-rose-600 text-white border-rose-900' : ''
            }`}
            style={
              low
                ? undefined
                : isTurn
                ? { background: side === 'w' ? '#f8f5ec' : '#1b1d24', color: side === 'w' ? '#1c1f26' : '#ffffff', borderColor: '#81b64c' }
                : { background: 'var(--gp-bg)', color: 'var(--gp-text-dim)', borderColor: 'var(--gp-border)' }
            }
          >
            {formatClock(clockSec)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col xl:flex-row gap-5 items-start justify-center pb-8 anim-slide-in">
      {/* Left: EvalBar + Banners + Board */}
      <div className="flex flex-col gap-2.5 w-full max-w-[610px] mx-auto xl:mx-0">
        {PlayerBanner(topSide, true)}

        <div className="flex gap-2.5 items-stretch">
          {showEvalBar && <EvalBar evalWhite={evalWhite} mateWhite={mateWhite} flipped={flipped} />}
          <div className="flex-1 min-w-0">
            <ChessBoard
              fen={displayFen}
              orientation={flipped ? 'b' : 'w'}
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              showCoordinates={stats.settings.showCoordinates}
              showLegalDots={stats.settings.showLegalDots}
              autoQueen={stats.settings.autoQueen}
              editFx={stats.settings.editFx}
              playerColor={passAndPlay ? 'both' : playerColor}
              allowPremoves={!passAndPlay && stats.settings.allowPremoves}
              premove={premove}
              lastMove={viewPly === moves.length ? lastMove : null}
              moveBadge={viewPly === moves.length ? moveBadge : null}
              arrows={hintArrows}
              arrowDrawMode={arrowTool}
              shakeKey={shakeKey}
              interactive={!gameOver}
              onMove={handlePlayerMove}
              onPremove={(from, to) => setPremove({ from, to })}
            />
          </div>
        </div>

        {PlayerBanner(bottomSide, false)}

        {/* Quick mobile/desktop toolbar underneath board */}
        <div className="flex flex-wrap gap-2 justify-between items-center pt-1">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setFlipped((f) => !f)} className="toon-btn toon-btn-surface px-3 py-2 text-xs" title="Flip board">
              <RotateCw size={15} /> Flip
            </button>
            <button onClick={handleUndo} disabled={moves.length === 0} className="toon-btn toon-btn-surface px-3 py-2 text-xs">
              <Undo2 size={15} /> Undo
            </button>
            <button onClick={handleHint} disabled={Boolean(gameOver)} className="toon-btn toon-btn-cyan px-3 py-2 text-xs">
              <Lightbulb size={15} /> Hint
            </button>
            <button
              onClick={() => setArrowTool((a) => !a)}
              className={`toon-btn px-3 py-2 text-xs ${arrowTool ? 'toon-btn-amber' : 'toon-btn-surface'}`}
              title="Toggle touch arrow drawing mode"
            >
              <PenTool size={15} /> {arrowTool ? 'Drawing' : 'Arrows'}
            </button>
          </div>
          <div className="flex gap-1.5">
            {!gameOver && gameStarted && (
              <button
                onClick={() => finishGame('loss', 'Resigned')}
                className="toon-btn toon-btn-red px-3 py-2 text-xs"
              >
                <Flag size={15} /> Resign
              </button>
            )}
            <button
              onClick={() => setShowSetup((s) => !s)}
              className="toon-btn toon-btn-green px-3.5 py-2 text-xs"
            >
              <RotateCcw size={15} /> New Game
            </button>
          </div>
        </div>
      </div>

      {/* Right Side Panel: Coach Bubble, Moves, Setup & Review */}
      <div className="w-full xl:w-[375px] shrink-0 flex flex-col gap-3.5">
        {/* Game Over Celebration Card */}
        {gameOver && (
          <div className="toon-card p-4 flex flex-col gap-3 border-emerald-500/70 anim-pop">
            <div className="flex items-center gap-3">
              <span className="text-3xl">
                {gameOver.result === 'win' ? '🏆' : gameOver.result === 'draw' ? '🤝' : '💥'}
              </span>
              <div>
                <h3 className="font-display text-xl font-bold">
                  {gameOver.result === 'win'
                    ? 'Awesome Victory!'
                    : gameOver.result === 'draw'
                    ? 'Hard-Fought Draw!'
                    : 'Good Battle!'}
                </h3>
                <div className="text-xs font-bold" style={{ color: 'var(--gp-text-muted)' }}>
                  {gameOver.reason} · {Math.ceil(moves.length / 2)} moves
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  onLaunchReview({
                    pgn: gameRef.current.pgn(),
                    title: passAndPlay ? 'Pass & Play Game' : `vs ${bot.name}`,
                  })
                }
                className="toon-btn toon-btn-cyan flex-1 py-2.5 text-sm"
              >
                <LineChart size={16} /> Game Review
              </button>
              <button onClick={() => startNewGame()} className="toon-btn toon-btn-green flex-1 py-2.5 text-sm">
                <RotateCcw size={16} /> Rematch
              </button>
            </div>
          </div>
        )}

        {/* Live Coach Commentary Box */}
        <div className="toon-card p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm flex items-center gap-2">
              <Zap size={16} className="text-amber-400" />
              Live Coach &amp; Engine
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowEvalBar((e) => !e)}
                className="toon-pill cursor-pointer bg-black/25"
                style={{ color: showEvalBar ? '#95cc57' : 'var(--gp-text-dim)' }}
              >
                Eval {showEvalBar ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() =>
                  onUpdateSettings({
                    engineMode: stats.settings.engineMode === 'stockfish' ? 'gambitbot' : 'stockfish',
                  })
                }
                className="toon-pill cursor-pointer bg-cyan-500/15 text-cyan-300 border-cyan-500/40"
                title="Switch between instant GambitBot TS engine and Stockfish WASM"
              >
                {engineUsed === 'stockfish' ? 'Stockfish' : 'GambitBot'}
              </button>
            </div>
          </div>

          <div className="toon-card-soft p-3 flex items-start gap-2.5">
            {lastClassification ? (
              <BadgeIcon type={lastClassification} size="md" />
            ) : (
              <span className="text-lg leading-none">💡</span>
            )}
            <p className="text-sm font-semibold leading-snug">{coachTip}</p>
          </div>
        </div>

        {/* New Game / Bot & Speed Selector Drawer (or visible before start) */}
        {(showSetup || !gameStarted) && (
          <div className="toon-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Match Setup</h3>
              <button
                onClick={() => setPassAndPlay((p) => !p)}
                className={`toon-btn px-2.5 py-1 text-xs ${passAndPlay ? 'toon-btn-violet' : 'toon-btn-surface'}`}
              >
                <Users size={13} /> {passAndPlay ? 'Pass & Play' : 'Vs Bot'}
              </button>
            </div>

            {!passAndPlay && (
              <div className="grid grid-cols-4 gap-1.5">
                {BOTS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBotId(b.id)}
                    className="flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 cursor-pointer transition-all"
                    style={{
                      background: botId === b.id ? 'var(--gp-surface-3)' : 'var(--gp-bg)',
                      borderColor: botId === b.id ? b.accent : 'var(--gp-border)',
                    }}
                  >
                    <BotAvatar kind={b.avatarKind} bg={b.bgGradient} size={38} />
                    <span className="font-display text-[10px] font-bold leading-none">{b.name}</span>
                    <span className="font-mono text-[9px] font-bold" style={{ color: b.accent }}>
                      {b.rating}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!passAndPlay && (
              <p className="text-xs font-semibold px-1" style={{ color: 'var(--gp-text-muted)' }}>
                <strong>{bot.name}</strong> ({bot.styleTag}): {bot.description}
              </p>
            )}

            {/* Time Controls */}
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_CONTROLS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTimeControlId(t.id)}
                  className={`toon-btn py-1.5 text-xs ${
                    timeControlId === t.id ? 'toon-btn-amber' : 'toon-btn-surface'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Color Picker */}
            {!passAndPlay && (
              <div className="flex gap-2">
                {([
                  ['w', '♔ White'],
                  ['b', '♚ Black'],
                ] as const).map(([c, lbl]) => (
                  <button
                    key={c}
                    onClick={() => setPlayerColor(c)}
                    className={`toon-btn flex-1 py-2 text-xs ${
                      playerColor === c ? 'toon-btn-cyan' : 'toon-btn-surface'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={() => startNewGame()}
              className="toon-btn toon-btn-green w-full py-3 text-base"
            >
              Start Game!
            </button>
          </div>
        )}

        {/* Move History */}
        <div className="toon-card p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">Moves ({moves.length})</h3>
            <div className="flex gap-1.5">
              <button onClick={handleCopyPgn} disabled={!moves.length} className="toon-btn toon-btn-surface px-2.5 py-1 text-xs">
                <Copy size={13} /> {copied ? 'Copied!' : 'PGN'}
              </button>
              <button onClick={handleDownloadPgn} disabled={!moves.length} className="toon-btn toon-btn-surface px-2.5 py-1 text-xs" title="Download PGN">
                <Download size={13} />
              </button>
            </div>
          </div>

          <MoveList
            moves={moves}
            activePly={viewPly}
            onJump={(ply) => setViewPly(ply)}
            maxHeight={220}
          />

          <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--gp-text-dim)' }}>
            <span>Right-drag to draw arrows</span>
            <span>Premoves {stats.settings.allowPremoves ? 'ON' : 'OFF'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
