import { Chess } from 'chess.js';
import type { AnalyzedMove, EngineMode, MoveClassification } from '../types/chess';
import { analyzeWithPreferredEngine } from './stockfishBridge';

// Chess.com-inspired win probability curve (centipawns -> 0..100%)
export function evalToWinPercent(cp: number): number {
  const clamped = Math.max(-1800, Math.min(1800, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

// Accuracy formula per move from win% drop
export function moveAccuracyFromLoss(winPctLoss: number): number {
  const loss = Math.max(0, winPctLoss);
  const acc = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

export function formatEval(cp: number, mate?: number | null): string {
  if (mate !== null && mate !== undefined && mate !== 0) {
    return `${mate > 0 ? '+' : '-'}M${Math.abs(mate)}`;
  }
  if (Math.abs(cp) >= 28000) {
    const plies = Math.max(1, 30000 - Math.abs(cp));
    const m = Math.max(1, Math.ceil(plies / 2));
    return `${cp > 0 ? '+' : '-'}M${m}`;
  }
  const pawns = cp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function materialBalanceWhite(fen: string): number {
  const rows = fen.split(' ')[0];
  let score = 0;
  for (const ch of rows) {
    const lower = ch.toLowerCase();
    const v = PIECE_VALUES[lower];
    if (!v) continue;
    score += ch === lower ? -v : v;
  }
  return score;
}

export function classifySingleMove(params: {
  side: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number;
  evalAfter: number;
  bestMoveUci?: string;
  secondBestCp?: number;
  ply: number;
  isCheckmate: boolean;
  wasCapture: boolean;
}): { classification: MoveClassification; cpLoss: number; comment: string } {
  const {
    side,
    san,
    uci,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    bestMoveUci,
    ply,
    isCheckmate,
  } = params;

  const sign = side === 'w' ? 1 : -1;
  const beforeSide = evalBefore * sign;
  const afterSide = evalAfter * sign;
  const cpLoss = Math.max(0, beforeSide - afterSide);
  const winBefore = evalToWinPercent(beforeSide);
  const winAfter = evalToWinPercent(afterSide);
  const winDrop = Math.max(0, winBefore - winAfter);

  if (isCheckmate) {
    return {
      classification: 'brilliant',
      cpLoss: 0,
      comment: `Checkmate! ${san} finishes the king cleanly. Boom!`,
    };
  }

  // Opening book zone
  if (ply <= 8 && cpLoss <= 38) {
    return {
      classification: 'book',
      cpLoss,
      comment: `${san} follows lively opening principles — control the center and race to develop!`,
    };
  }

  // Detect true sacrifice (material drops for mover, yet position stays great/winning!)
  const matBefore = materialBalanceWhite(fenBefore) * sign;
  const matAfter = materialBalanceWhite(fenAfter) * sign;
  const isSacrifice = matAfter <= matBefore - 1;
  const isBigSacrifice = matAfter <= matBefore - 2;
  const isTopMove = bestMoveUci && uci === bestMoveUci;

  // Brilliant!! — material sacrifice or stunning forcing shot that stays strong
  if ((isTopMove || cpLoss <= 45) && isSacrifice && afterSide >= 80 && ply > 8) {
    if (isBigSacrifice || afterSide >= 180 || san.includes('+')) {
      return {
        classification: 'brilliant',
        cpLoss,
        comment: `BRILLIANT!! ${san} sacrifices material to tear open the position!`,
      };
    }
  }

  // Great move! — finds a strong forcing/tactical move that holds or flips advantage
  if ((isTopMove && beforeSide <= 120 && afterSide >= 140) || (isTopMove && san.includes('+') && cpLoss <= 10)) {
    return {
      classification: 'great',
      cpLoss,
      comment: `Great find! ${san} seizes the initiative when precision matters most.`,
    };
  }

  if (isTopMove || cpLoss <= 15) {
    return {
      classification: 'best',
      cpLoss,
      comment: `Top engine choice! ${san} keeps maximum pressure.`,
    };
  }

  if (winDrop <= 3.0 || cpLoss <= 35) {
    return {
      classification: 'excellent',
      cpLoss,
      comment: `Super solid! ${san} barely concedes anything.`,
    };
  }

  if (winDrop <= 6.5 || cpLoss <= 75) {
    return {
      classification: 'good',
      cpLoss,
      comment: `Playable move. Keeps the fight rolling.`,
    };
  }

  if (winDrop <= 12.5 || cpLoss <= 145) {
    return {
      classification: 'inaccuracy',
      cpLoss,
      comment: `Inaccuracy (${(cpLoss / 100).toFixed(1)} swing). Look for a sharper forcing move next time.`,
    };
  }

  if (beforeSide >= 260 && afterSide <= 40) {
    return {
      classification: 'miss',
      cpLoss,
      comment: `Missed chance! You had a winning shot here — spot the check or hanging piece!`,
    };
  }

  if (winDrop <= 22 || cpLoss <= 280) {
    return {
      classification: 'mistake',
      cpLoss,
      comment: `Mistake! That lets your opponent grab counterplay or material.`,
    };
  }

  return {
    classification: 'blunder',
    cpLoss,
    comment: `Blunder! Huge eval swing — always scan Checks, Captures, and Threats before dropping a piece.`,
  };
}

export async function reviewFullGame(
  pgn: string,
  engineMode: EngineMode,
  onProgress?: (current: number, total: number) => void
): Promise<{
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  counts: Record<'w' | 'b', Record<MoveClassification, number>>;
  error?: string;
}> {
  const emptyCounts = (): Record<MoveClassification, number> => ({
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    miss: 0,
  });

  const loader = new Chess();
  try {
    loader.loadPgn(pgn);
  } catch {
    // Fallback: try parsing space-separated SAN moves directly
    try {
      const cleaned = pgn
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\d+\.(\.\.)?/g, ' ')
        .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      for (const tok of cleaned) loader.move(tok);
    } catch {
      return {
        moves: [],
        whiteAccuracy: 0,
        blackAccuracy: 0,
        counts: { w: emptyCounts(), b: emptyCounts() },
        error: 'Could not parse that PGN. Paste standard algebraic notation like "1. e4 e5 2. Nf3 Nc6".',
      };
    }
  }

  const verbose = loader.history({ verbose: true });
  const headerFen = loader.getHeaders().FEN;
  const replay = headerFen ? new Chess(headerFen) : new Chess();

  const analyzed: AnalyzedMove[] = [];
  const counts: Record<'w' | 'b', Record<MoveClassification, number>> = {
    w: emptyCounts(),
    b: emptyCounts(),
  };
  const wAccList: number[] = [];
  const bAccList: number[] = [];

  // Cache evaluations so we analyze each position only once!
  let prevEval = 25;
  let prevMate: number | null = null;
  let prevBestUci = '';
  let prevBestSan = '';
  let prevPvSan: string[] = [];

  if (verbose.length > 0) {
    const startRes = await analyzeWithPreferredEngine(engineMode, {
      fen: replay.fen(),
      depth: 4,
      maxTimeMs: 320,
      stockfishDepth: 8,
    });
    prevEval = startRes.result.evalWhite;
    prevMate = startRes.result.mateWhite;
    prevBestUci = startRes.result.bestMove?.uci ?? '';
    if (prevBestUci) {
      const tmp = new Chess(replay.fen());
      const m = tmp.move({
        from: prevBestUci.slice(0, 2),
        to: prevBestUci.slice(2, 4),
        promotion: prevBestUci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      if (m) prevBestSan = m.san;
    }
    prevPvSan = convertPvUciToSan(replay.fen(), startRes.result.bestMove?.pv ?? []);
  }

  for (let i = 0; i < verbose.length; i++) {
    onProgress?.(i + 1, verbose.length);
    const mv = verbose[i];
    const fenBefore = replay.fen();
    const side = mv.color;
    const executed = replay.move(mv.san);
    const fenAfter = replay.fen();

    let evalAfter = prevEval;
    let mateAfter: number | null = null;
    let nextBestUci = '';
    let nextBestSan = '';
    let nextPvSan: string[] = [];

    if (replay.isCheckmate()) {
      evalAfter = side === 'w' ? 30000 : -30000;
      mateAfter = side === 'w' ? 1 : -1;
    } else if (replay.isDraw()) {
      evalAfter = 0;
      mateAfter = null;
    } else {
      const res = await analyzeWithPreferredEngine(engineMode, {
        fen: fenAfter,
        depth: 5,
        maxTimeMs: 320,
        stockfishDepth: 9,
      });
      evalAfter = res.result.evalWhite;
      mateAfter = res.result.mateWhite;
      nextBestUci = res.result.bestMove?.uci ?? '';
      if (nextBestUci) {
        const tmp = new Chess(fenAfter);
        const m = tmp.move({
          from: nextBestUci.slice(0, 2),
          to: nextBestUci.slice(2, 4),
          promotion: nextBestUci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
        });
        if (m) nextBestSan = m.san;
      }
      nextPvSan = convertPvUciToSan(fenAfter, res.result.bestMove?.pv ?? []);
    }

    const uci = mv.from + mv.to + (mv.promotion || '');
    const cls = classifySingleMove({
      side,
      san: mv.san,
      uci,
      fenBefore,
      fenAfter,
      evalBefore: prevEval,
      evalAfter,
      bestMoveUci: prevBestUci,
      ply: i + 1,
      isCheckmate: replay.isCheckmate(),
      wasCapture: Boolean(executed.captured),
    });

    let comment = cls.comment;
    if (
      prevBestSan &&
      prevBestSan !== mv.san &&
      (cls.classification === 'inaccuracy' ||
        cls.classification === 'mistake' ||
        cls.classification === 'blunder' ||
        cls.classification === 'miss')
    ) {
      comment += ` Best was ${prevBestSan}.`;
    }

    const sign = side === 'w' ? 1 : -1;
    const winDrop = Math.max(
      0,
      evalToWinPercent(prevEval * sign) - evalToWinPercent(evalAfter * sign)
    );
    const acc = cls.classification === 'book' || cls.classification === 'brilliant' ? 100 : moveAccuracyFromLoss(winDrop);
    if (side === 'w') wAccList.push(acc);
    else bAccList.push(acc);
    counts[side][cls.classification]++;

    analyzed.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      side,
      san: mv.san,
      uci,
      from: mv.from,
      to: mv.to,
      fenBefore,
      fenAfter,
      evalBefore: prevEval,
      evalAfter,
      bestMoveUci: prevBestUci || undefined,
      bestMoveSan: prevBestSan || undefined,
      mateBefore: prevMate,
      mateAfter,
      cpLoss: cls.cpLoss,
      classification: cls.classification,
      comment,
      pvSan: prevPvSan,
    });

    prevEval = evalAfter;
    prevMate = mateAfter;
    prevBestUci = nextBestUci;
    prevBestSan = nextBestSan;
    prevPvSan = nextPvSan;
  }

  const avg = (arr: number[]) =>
    arr.length === 0 ? 100 : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

  return {
    moves: analyzed,
    whiteAccuracy: avg(wAccList),
    blackAccuracy: avg(bAccList),
    counts,
  };
}

export function convertPvUciToSan(fen: string, pvUci: string[]): string[] {
  const g = new Chess(fen);
  const out: string[] = [];
  for (const uci of pvUci) {
    try {
      const m = g.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
      });
      if (!m) break;
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}
