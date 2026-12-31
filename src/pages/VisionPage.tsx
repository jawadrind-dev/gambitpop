import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Compass, Eye, EyeOff, Flame, Palette, Play, Timer } from 'lucide-react';
import { sound } from '../audio/sound';
import { isSquareColorLight } from '../engine/engine';
import { ChessBoard } from '../components/ChessBoard';
import type { SquareHighlight, UserStats } from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

function randSq(): string {
  return FILES[Math.floor(Math.random() * 8)] + RANKS[Math.floor(Math.random() * 8)];
}

function knightMovesFrom(sq: string): string[] {
  const f = FILES.indexOf(sq[0]);
  const r = parseInt(sq[1], 10) - 1;
  const out: string[] = [];
  for (const [df, dr] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(FILES[nf] + (nr + 1));
  }
  return out;
}

function knightShortestDist(from: string, to: string): number {
  if (from === to) return 0;
  const seen = new Set<string>([from]);
  const q: Array<[string, number]> = [[from, 0]];
  while (q.length) {
    const [cur, d] = q.shift()!;
    for (const nxt of knightMovesFrom(cur)) {
      if (nxt === to) return d + 1;
      if (!seen.has(nxt)) {
        seen.add(nxt);
        q.push([nxt, d + 1]);
      }
    }
  }
  return 0;
}

interface PhantomDrill {
  title: string;
  startFen: string;
  moves: string[];
  question: string;
  answerSquare: string;
  explanation: string;
}

const PHANTOM_DRILLS: PhantomDrill[] = [
  {
    title: 'Fried Liver Destination',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'],
    question: 'Click the exact square where White’s g1 knight stands now!',
    answerSquare: 'g5',
    explanation: 'g1 → f3 → g5, aiming straight at Black’s weak f7 pawn!',
  },
  {
    title: 'Scholar’s Mate Target',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'g6', 'Qf3'],
    question: 'Click the square where White’s queen retreated after ...g6!',
    answerSquare: 'f3',
    explanation: 'White retreated h5 → f3 to keep eyeing f7!',
  },
  {
    title: 'Englund Fork Landing',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['d4', 'e5', 'dxe5', 'Nc6', 'Nf3', 'Qe7', 'Bf4', 'Qb4+'],
    question: 'Click the square where Black’s queen checks White’s king!',
    answerSquare: 'b4',
    explanation: 'Black’s queen hopped d8 → e7 → b4, triple-forking e1, f4, and b2!',
  },
  {
    title: 'Sicilian Dragon Bishop',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7'],
    question: 'Click where White’s knight that started on g1 sits now!',
    answerSquare: 'd4',
    explanation: 'g1 → f3 → captures on d4!',
  },
  {
    title: 'Vienna Kick!',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'exf4', 'e5', 'Ng8'],
    question: 'Where did Black’s f6 knight get chased back to?',
    answerSquare: 'g8',
    explanation: 'After e5!, the knight had to retreat all the way back to g8!',
  },
  {
    title: 'Evans Gambit Center',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4'],
    question: 'Click the square where Black’s dark-squared bishop settled!',
    answerSquare: 'a5',
    explanation: 'f8 → c5 → captures b4 → kicked to a5!',
  },
];

interface VisionPageProps {
  stats: UserStats;
  onRecordVision: (mode: keyof UserStats['visionBest'], score: number) => void;
  onCelebrate: (msg?: string) => void;
}

export const VisionPage: React.FC<VisionPageProps> = ({
  stats,
  onRecordVision,
  onCelebrate,
}) => {
  const [drill, setDrill] = useState<'coords' | 'colors' | 'knight' | 'phantom'>('coords');

  // Coordinates Rush
  const [coordRunning, setCoordRunning] = useState(false);
  const [coordTime, setCoordTime] = useState(30);
  const [coordTarget, setCoordTarget] = useState('e4');
  const [coordScore, setCoordScore] = useState(0);
  const [coordFlip, setCoordFlip] = useState(false);
  const [coordHideLabels, setCoordHideLabels] = useState(false);
  const [coordFlash, setCoordFlash] = useState<SquareHighlight[]>([]);

  // Color Flash
  const [colorSq, setColorSq] = useState('f6');
  const [colorStreak, setColorStreak] = useState(0);
  const [colorMsg, setColorMsg] = useState<string | null>(null);

  // Knight Route Planner
  const [kStart, setKStart] = useState('b1');
  const [kGoal, setKGoal] = useState('h7');
  const [kCur, setKCur] = useState('b1');
  const [kMoves, setKMoves] = useState(0);
  const [kPar, setKPar] = useState(4);
  const [kStreak, setKStreak] = useState(0);
  const [kMsg, setKMsg] = useState('Jump from the green knight to the golden target in minimum moves!');

  // Phantom Blindfold
  const [phIdx, setPhIdx] = useState(0);
  const [phVis, setPhVis] = useState<'normal' | 'dim' | 'blind'>('dim');
  const [phScore, setPhScore] = useState(0);
  const [phResult, setPhResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const phDrill = PHANTOM_DRILLS[phIdx % PHANTOM_DRILLS.length];
  const phEndFen = useMemo(() => {
    const g = new Chess(phDrill.startFen);
    for (const m of phDrill.moves) g.move(m);
    return g.fen();
  }, [phDrill]);

  const knightFen = useMemo(() => {
    const f = FILES.indexOf(kCur[0]);
    const r = 8 - parseInt(kCur[1], 10);
    const rows = Array.from({ length: 8 }, (_, ri) => {
      if (ri !== r) return '8';
      const left = f > 0 ? String(f) : '';
      const right = 7 - f > 0 ? String(7 - f) : '';
      return `${left}N${right}`;
    });
    return `${rows.join('/')} w - - 0 1`;
  }, [kCur]);

  // Coordinates Rush Timer
  useEffect(() => {
    if (drill !== 'coords' || !coordRunning) return;
    const t = window.setInterval(() => {
      setCoordTime((s) => {
        if (s <= 1) {
          setCoordRunning(false);
          onRecordVision('coords', coordScore);
          sound.victory();
          if (coordScore >= stats.visionBest.coords && coordScore > 0) {
            onCelebrate(`New Coords Record: ${coordScore}!`);
          }
          return 0;
        }
        if (s <= 6) sound.tick();
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [drill, coordRunning, coordScore, onRecordVision, onCelebrate, stats.visionBest.coords]);

  const startCoords = () => {
    setCoordScore(0);
    setCoordTime(30);
    setCoordTarget(randSq());
    setCoordRunning(true);
    setCoordFlash([]);
    sound.pop();
  };

  const handleCoordClick = (sq: string) => {
    if (!coordRunning) return;
    if (sq === coordTarget) {
      sound.correct();
      setCoordScore((s) => s + 1);
      setCoordFlash([{ square: sq, color: 'green' }]);
      let nxt = randSq();
      while (nxt === coordTarget) nxt = randSq();
      setCoordTarget(nxt);
    } else {
      sound.wrong();
      setCoordFlash([{ square: sq, color: 'red' }]);
    }
    setTimeout(() => setCoordFlash([]), 240);
  };

  const handleColorGuess = (guessLight: boolean) => {
    const actualLight = isSquareColorLight(colorSq);
    if (guessLight === actualLight) {
      const ns = colorStreak + 1;
      setColorStreak(ns);
      setColorMsg(`YES! ${colorSq} is ${actualLight ? 'LIGHT' : 'DARK'}! (Streak ${ns})`);
      sound.correct();
      onRecordVision('colors', ns);
    } else {
      setColorStreak(0);
      setColorMsg(`Oops! ${colorSq} is ${actualLight ? 'LIGHT' : 'DARK'}. Remember: a1 is dark!`);
      sound.wrong();
    }
    let nxt = randSq();
    while (nxt === colorSq) nxt = randSq();
    setColorSq(nxt);
  };

  const rollKnight = () => {
    let a = randSq();
    let b = randSq();
    let d = knightShortestDist(a, b);
    while (d < 2 || d > 4 || a === 'a1' || a === 'h8') {
      a = randSq();
      b = randSq();
      d = knightShortestDist(a, b);
    }
    setKStart(a);
    setKCur(a);
    setKGoal(b);
    setKPar(d);
    setKMoves(0);
    setKMsg(`Reach ${b} from ${a} in ${d} jumps!`);
  };

  const handleKnightClick = (sq: string) => {
    const legal = knightMovesFrom(kCur);
    if (!legal.includes(sq)) {
      sound.illegal();
      setKMsg(`Can't jump there from ${kCur}! Knights move in an L-shape (2+1).`);
      return;
    }
    const nm = kMoves + 1;
    setKCur(sq);
    setKMoves(nm);
    if (sq === kGoal) {
      sound.brilliant();
      const optimal = nm <= kPar;
      const ns = optimal ? kStreak + 1 : 0;
      setKStreak(ns);
      onRecordVision('knight', optimal ? kStreak + 1 : 1);
      onCelebrate(optimal ? `PERFECT ${nm}-JUMP ROUTE!` : `Reached ${kGoal}!`);
      setKMsg(optimal ? `PERFECT! Solved ${kStart}→${kGoal} in optimal ${nm} jumps!` : `Made it in ${nm} (par was ${kPar}).`);
      setTimeout(rollKnight, 1200);
    } else {
      sound.move();
      setKMsg(`Jumped to ${sq}. Moves used: ${nm} / par ${kPar}.`);
    }
  };

  const handlePhantomClick = (sq: string) => {
    if (phResult) return;
    if (sq === phDrill.answerSquare) {
      const ns = phScore + 1;
      setPhScore(ns);
      onRecordVision('phantom', ns);
      sound.brilliant();
      onCelebrate(`Blindfold Nailed! (${sq})`);
      setPhResult({ ok: true, msg: `YES! It’s on ${sq}! ${phDrill.explanation}` });
    } else {
      sound.wrong();
      setPhResult({ ok: false, msg: `Not ${sq} — the answer is ${phDrill.answerSquare}! ${phDrill.explanation}` });
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-8 anim-slide-in">
      <div className="toon-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Eye className="text-pink-400" /> Visualization &amp; Blindfold Gym
          </h1>
          <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--gp-text-muted)' }}>
            Build instant square intuition, knight geometry, and mental blindfold calculation!
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            ['coords', 'Coords Rush', Compass, 'toon-btn-green'],
            ['colors', 'Color Flash', Palette, 'toon-btn-amber'],
            ['knight', 'Knight Paths', Flame, 'toon-btn-violet'],
            ['phantom', 'Blindfold Calc', EyeOff, 'toon-btn-cyan'],
          ] as const).map(([id, lbl, Icon, activeCls]) => (
            <button
              key={id}
              onClick={() => { setDrill(id); sound.pop(); }}
              className={`toon-btn px-3.5 py-2 text-xs ${drill === id ? activeCls : 'toon-btn-surface'}`}
            >
              <Icon size={15} /> {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* 1. COORDINATES RUSH */}
      {drill === 'coords' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-5 items-start">
          <div className="relative flex justify-center">
            <ChessBoard
              fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
              orientation={coordFlip ? 'b' : 'w'}
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              showCoordinates={!coordHideLabels}
              interactive={false}
              highlights={coordFlash}
              onSquareClick={handleCoordClick}
              maxWidth={540}
            />
            {coordRunning && (
              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-3xl px-7 py-3 bg-black/70 border-[3px] border-white/80 font-display text-5xl font-extrabold text-amber-300 shadow-2xl">
                {coordTarget}
              </div>
            )}
          </div>

          <div className="toon-card p-5 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Coordinates Speed Run</h2>
            <p className="text-sm font-semibold" style={{ color: 'var(--gp-text-muted)' }}>
              Click as many target squares as possible in 30 seconds! Crucial for speed chess and reading theory fast.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="toon-card-soft p-3 text-center">
                <div className="font-mono font-bold text-2xl text-amber-400 flex items-center justify-center gap-1 tabular-nums">
                  <Timer size={16} /> {coordTime}
                </div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Sec</div>
              </div>
              <div className="toon-card-soft p-3 text-center">
                <div className="font-display font-bold text-2xl text-emerald-400 tabular-nums">{coordScore}</div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Hits</div>
              </div>
              <div className="toon-card-soft p-3 text-center">
                <div className="font-display font-bold text-2xl text-cyan-400 tabular-nums">{stats.visionBest.coords}</div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Best</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setCoordFlip((f) => !f)} className={`toon-btn flex-1 py-2 text-xs ${coordFlip ? 'toon-btn-violet' : 'toon-btn-surface'}`}>
                {coordFlip ? 'Black View' : 'White View'}
              </button>
              <button onClick={() => setCoordHideLabels((h) => !h)} className={`toon-btn flex-1 py-2 text-xs ${coordHideLabels ? 'toon-btn-red' : 'toon-btn-surface'}`}>
                {coordHideLabels ? 'Labels HIDDEN' : 'Labels ON'}
              </button>
            </div>
            <button onClick={startCoords} className="toon-btn toon-btn-green w-full py-3.5 text-base">
              <Play size={18} fill="currentColor" /> {coordRunning ? 'Restart 30s Run' : 'Start 30s Run!'}
            </button>
          </div>
        </div>
      )}

      {/* 2. SQUARE COLOR FLASH */}
      {drill === 'colors' && (
        <div className="toon-card p-8 max-w-xl mx-auto w-full flex flex-col items-center gap-6 text-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Anchor Rule: a1 = Dark · h1 = Light
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">Is this square Light or Dark?</h2>
          </div>

          <div className="h-40 w-40 rounded-3xl border-4 border-[#14161b] bg-gradient-to-br from-[#343a47] to-[#232730] flex items-center justify-center shadow-2xl">
            <span className="font-display text-6xl font-extrabold text-white">{colorSq}</span>
          </div>

          <div className="flex gap-4 w-full">
            <button
              onClick={() => handleColorGuess(true)}
              className="toon-btn flex-1 py-4 text-lg bg-[#f3eed9] border-[#a89f7c] text-[#22262e]"
            >
              ☀️ Light
            </button>
            <button
              onClick={() => handleColorGuess(false)}
              className="toon-btn flex-1 py-4 text-lg bg-[#4d6e34] border-[#263818] text-white"
            >
              🌙 Dark
            </button>
          </div>

          <div className="flex gap-6 text-sm font-bold">
            <span className="text-amber-400">Streak: {colorStreak}</span>
            <span className="text-cyan-400">Best: {stats.visionBest.colors}</span>
          </div>
          {colorMsg && <p className="text-sm font-semibold">{colorMsg}</p>}
        </div>
      )}

      {/* 3. KNIGHT PATH PLANNER */}
      {drill === 'knight' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-5 items-start">
          <div className="flex justify-center">
            <ChessBoard
              fen={knightFen}
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              interactive={false}
              highlights={[
                { square: kGoal, color: 'amber' },
                { square: kCur, color: 'green' },
              ]}
              onSquareClick={handleKnightClick}
              maxWidth={540}
            />
          </div>
          <div className="toon-card p-5 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Knight Route Planner</h2>
            <p className="text-sm font-semibold" style={{ color: 'var(--gp-text-muted)' }}>
              Click the L-shaped jumps to guide the knight from <strong className="text-emerald-400">{kStart}</strong> to <strong className="text-amber-400">{kGoal}</strong>!
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="toon-card-soft p-3 text-center">
                <div className="font-display font-bold text-xl text-emerald-400">{kMoves}</div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Jumps</div>
              </div>
              <div className="toon-card-soft p-3 text-center">
                <div className="font-display font-bold text-xl text-amber-400">{kPar}</div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Par</div>
              </div>
              <div className="toon-card-soft p-3 text-center">
                <div className="font-display font-bold text-xl text-violet-400">{kStreak}</div>
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--gp-text-dim)' }}>Optimal</div>
              </div>
            </div>
            <div className="toon-card-soft p-3 text-sm font-semibold">{kMsg}</div>
            <button onClick={rollKnight} className="toon-btn toon-btn-violet w-full py-3 text-sm">
              New Route
            </button>
          </div>
        </div>
      )}

      {/* 4. PHANTOM BLINDFOLD CALC */}
      {drill === 'phantom' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-5 items-start">
          <div className="flex justify-center">
            <ChessBoard
              fen={phResult ? phEndFen : phDrill.startFen}
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              visibilityMode={phResult ? 'normal' : phVis}
              interactive={false}
              highlights={phResult ? [{ square: phDrill.answerSquare, color: phResult.ok ? 'green' : 'cyan' }] : []}
              onSquareClick={handlePhantomClick}
              maxWidth={540}
            />
          </div>

          <div className="toon-card p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">{phDrill.title}</h2>
              <span className="toon-pill bg-cyan-500/20 text-cyan-300 border-cyan-500/40">
                Score {phScore}
              </span>
            </div>

            <div className="flex gap-1.5">
              {(['normal', 'dim', 'blind'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setPhVis(v)}
                  className={`toon-btn flex-1 py-1.5 text-xs capitalize ${
                    phVis === v ? 'toon-btn-cyan' : 'toon-btn-surface'
                  }`}
                >
                  {v === 'dim' ? 'Ghost' : v === 'blind' ? 'Blindfold' : 'Easy'}
                </button>
              ))}
            </div>

            <div className="toon-card-soft p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--gp-text-dim)' }}>
                Visualize These Moves in Your Head:
              </div>
              <div className="font-mono text-sm font-bold leading-relaxed">
                {phDrill.moves.map((m, i) => (
                  <span key={i} className="mr-2 inline-block">
                    {i % 2 === 0 ? <span className="opacity-50">{Math.floor(i / 2) + 1}.</span> : null} {m}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-sm font-bold text-amber-300">{phDrill.question}</p>

            {phResult && (
              <div
                className={`rounded-xl p-3 text-sm font-semibold border-2 ${
                  phResult.ok
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/45 text-rose-200'
                }`}
              >
                {phResult.msg}
              </div>
            )}

            <button
              onClick={() => {
                setPhIdx((i) => i + 1);
                setPhResult(null);
              }}
              className="toon-btn toon-btn-green w-full py-3 text-sm"
            >
              Next Mental Drill →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
