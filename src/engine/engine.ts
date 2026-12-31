// GambitPop fast TypeScript chess engine (0-dependency internal board + tapered PeSTO + alpha-beta + TT + quiescence).
// Runs in a Web Worker or directly on main thread for instant evaluations and personality-driven bot play.

export interface SearchOptions {
  fen: string;
  depth?: number;
  maxTimeMs?: number;
  multiPv?: number;
  aggression?: number; // 0.5 = solid, 1.0 = normal, 2.0 = maniacal attacker
  gambitBias?: number; // bonus for central pawn tension & sacrificing tempo/pawns for development
  skillNoise?: number; // centipawn temperature (0 = always best)
  blunderChance?: number; // 0..1 chance to play a suboptimal move
  randomSeed?: number;
}

export interface EngineLine {
  uci: string;
  from: string;
  to: string;
  promo?: string;
  score: number; // White perspective centipawns
  sideScore: number; // Side-to-move perspective centipawns
  mate: number | null; // Positive = white mates in N, negative = black mates in N (in plies->moves rounded up)
  pv: string[];
  depth: number;
}

export interface SearchResult {
  bestMove: EngineLine | null;
  lines: EngineLine[];
  nodes: number;
  depth: number;
  timeMs: number;
  evalWhite: number; // White perspective centipawns
  mateWhite: number | null;
}

const FILES = 'abcdefgh';
const RANKS = '87654321';

function sqToStr(sq: number): string {
  return FILES[sq & 7] + RANKS[sq >> 3];
}

function strToSq(s: string): number {
  const c = FILES.indexOf(s[0]);
  const r = RANKS.indexOf(s[1]);
  return r * 8 + c;
}

// Piece codes: 0 empty, +1..+6 White (P,N,B,R,Q,K), -1..-6 Black
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const PROMO_CHARS = ['', '', 'n', 'b', 'r', 'q'];

// Tapered PeSTO piece values (Rofchade)
const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
const PHASE_INC = [0, 0, 1, 1, 2, 4, 0];

// PeSTO piece-square tables from White perspective (a8 = 0 ... h1 = 63)
const MG_PST: number[][] = [
  [],
  // Pawn
  [
     0,   0,   0,   0,   0,   0,   0,   0,
    98, 134,  61,  95,  68, 126,  34, -11,
    -6,   7,  26,  31,  65,  56,  25, -20,
   -14,  13,   6,  21,  23,  12,  17, -23,
   -27,  -2,  -5,  12,  17,   6,  10, -25,
   -26,  -4,  -4, -10,   3,   3,  33, -12,
   -35,  -1, -20, -23, -15,  24,  38, -22,
     0,   0,   0,   0,   0,   0,   0,   0,
  ],
  // Knight
  [
  -167, -89, -34, -49,  61, -97, -15,-107,
   -73, -41,  72,  36,  23,  62,   7, -17,
   -47,  60,  37,  65,  84, 129,  73,  44,
    -9,  17,  19,  53,  37,  69,  18,  22,
   -13,   4,  16,  13,  28,  19,  21,  -8,
   -23,  -9,  12,  10,  19,  17,  25, -16,
   -29, -53, -12,  -3,  -1,  18, -14, -19,
  -105, -21, -58, -33, -17, -28, -19, -23,
  ],
  // Bishop
  [
   -29,   4, -82, -37, -25, -42,   7,  -8,
   -26,  16, -18, -13,  30,  59,  18, -47,
   -16,  37,  43,  40,  35,  50,  37,  -2,
    -4,   5,  19,  50,  37,  37,   7,  -2,
    -6,  13,  13,  26,  34,  12,  10,   4,
     0,  15,  15,  15,  14,  27,  18,  10,
     4,  15,  16,   0,   7,  21,  33,   1,
   -33,  -3, -14, -21, -13, -12, -39, -21,
  ],
  // Rook
  [
    32,  42,  32,  51,  63,   9,  31,  43,
    27,  32,  58,  62,  80,  67,  26,  44,
    -5,  19,  26,  36,  17,  45,  61,  16,
   -24, -11,   7,  26,  24,  35,  -8, -20,
   -36, -26, -12,  -1,   9,  -7,   6, -23,
   -45, -25, -16, -17,   3,   0,  -5, -33,
   -44, -16, -20,  -9,  -1,  11,  -6, -71,
   -19, -13,   1,  17,  16,   7, -37, -26,
  ],
  // Queen
  [
   -28,   0,  29,  12,  59,  44,  43,  45,
   -24, -39,  -5,   1, -16,  57,  28,  54,
   -13, -17,   7,   8,  29,  56,  47,  57,
   -27, -27, -16, -16,  -1,  17,  -2,   1,
    -9, -26,  -9, -10,  -2,  -4,   3,  -3,
   -14,   2, -11,  -2,  -5,   2,  14,   5,
   -35,  -8,  11,   2,   8,  15,  -3,   1,
    -1, -18,  -9,  10, -15, -25, -31, -50,
  ],
  // King
  [
   -65,  23,  16, -15, -56, -34,   2,  13,
    29,  -1, -20,  -7,  -8,  -4, -38, -29,
    -9,  24,   2, -16, -20,   6,  22, -22,
   -17, -20, -12, -27, -30, -25, -14, -36,
   -49,  -1, -27, -39, -46, -44, -33, -51,
   -14, -14, -22, -46, -44, -30, -15, -27,
     1,   7,  -8, -64, -43, -16,   9,   8,
   -15,  36,  12, -54,   8, -28,  24,  14,
  ],
];

const EG_PST: number[][] = [
  [],
  // Pawn
  [
     0,   0,   0,   0,   0,   0,   0,   0,
   178, 173, 158, 134, 147, 132, 165, 187,
    94, 100,  85,  67,  56,  53,  82,  84,
    32,  24,  13,   5,  -2,   4,  17,  17,
    13,   9,  -3,  -7,  -7,  -8,   3,  -1,
     4,   7,  -6,   1,   0,  -5,  -1,  -8,
    13,   8,   8,  10,  13,   0,   2,  -7,
     0,   0,   0,   0,   0,   0,   0,   0,
  ],
  // Knight
  [
   -58, -38, -13, -28, -31, -27, -63, -99,
   -25,  -8, -25,  -2,  -9, -25, -24, -52,
   -24, -20,  10,   9,  -1,  -9, -19, -41,
   -17,   3,  22,  22,  22,  11,   8, -18,
   -18,  -6,  16,  25,  16,  17,   4, -18,
   -23,  -3,  -1,  15,  10,  -3, -20, -22,
   -42, -20, -10,  -5,  -2, -20, -23, -44,
   -29, -51, -23, -15, -22, -18, -50, -64,
  ],
  // Bishop
  [
   -14, -21, -11,  -8,  -7,  -9, -17, -24,
    -8,  -4,   7, -12,  -3, -13,  -4, -14,
     2,  -8,   0,  -1,  -2,   6,   0,   4,
    -3,   9,  12,   9,  14,  10,   3,   2,
    -6,   3,  13,  19,   7,  10,  -3,  -9,
   -12,  -3,   8,  10,  13,   3,  -7, -15,
   -14, -18,  -7,  -1,   4,  -9, -15, -27,
   -23,  -9, -23,  -5,  -9, -16,  -5, -17,
  ],
  // Rook
  [
    13,  10,  18,  15,  12,  12,   8,   5,
    11,  13,  13,  11,  -3,   3,   8,   3,
     7,   7,   7,   5,   4,  -3,  -5,  -3,
     4,   3,  13,   1,   2,   1,  -1,   2,
     3,   5,   8,   4,  -5,  -6,  -8, -11,
    -4,   0,  -5,  -1,  -7, -12,  -8, -16,
    -6,  -6,   0,   2,  -9,  -9, -11,  -3,
    -9,   2,   3,  -1,  -5, -13,   4, -20,
  ],
  // Queen
  [
    -9,  22,  22,  27,  27,  19,  10,  20,
   -17,  20,  32,  41,  58,  25,  30,   0,
   -20,   6,   9,  49,  47,  35,  19,   9,
     3,  22,  24,  45,  57,  40,  57,  36,
   -18,  28,  19,  47,  31,  34,  39,  23,
   -16, -27,  15,   6,   9,  17,  10,   5,
   -22, -23, -30, -16, -16, -23, -36, -32,
   -33, -28, -22, -43,  -5, -32, -20, -41,
  ],
  // King
  [
   -74, -35, -18, -18, -11,  15,   4, -17,
   -12,  17,  14,  17,  17,  38,  23,  11,
    10,  17,  23,  15,  20,  45,  44,  13,
    -8,  22,  24,  27,  26,  33,  26,   3,
   -18,  -4,  21,  24,  27,  23,   9, -11,
   -19,  -3,  11,  21,  23,  16,   7,  -9,
   -27, -11,   4,  13,  14,   4,  -5, -17,
   -53, -34, -21, -11, -28, -14, -24, -43,
  ],
];

// Deterministic PRNG for Zobrist keys
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

const rng = mulberry32(0x1b873593);
const Z_PIECE_LO = new Uint32Array(13 * 64);
const Z_PIECE_HI = new Uint32Array(13 * 64);
for (let i = 0; i < 13 * 64; i++) {
  Z_PIECE_LO[i] = rng();
  Z_PIECE_HI[i] = rng();
}
const Z_CASTLE_LO = new Uint32Array(16);
const Z_CASTLE_HI = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  Z_CASTLE_LO[i] = rng();
  Z_CASTLE_HI[i] = rng();
}
const Z_EP_LO = new Uint32Array(9);
const Z_EP_HI = new Uint32Array(9);
for (let i = 0; i < 9; i++) {
  Z_EP_LO[i] = rng();
  Z_EP_HI[i] = rng();
}
const Z_TURN_LO = rng();
const Z_TURN_HI = rng();

const KNIGHT_DIRS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const INF = 100000;
const MATE = 30000;

interface UndoState {
  captured: number;
  castling: number;
  ep: number;
  halfmove: number;
  hLo: number;
  hHi: number;
  wk: number;
  bk: number;
}

class FastBoard {
  board = new Int8Array(64);
  turn = 1; // 1 white, -1 black
  castling = 15; // 1 WK, 2 WQ, 4 BK, 8 BQ
  ep = -1;
  halfmove = 0;
  wk = 60;
  bk = 4;
  hLo = 0;
  hHi = 0;
  history: UndoState[] = [];
  hashStack: number[] = [];

  loadFen(fen: string) {
    this.board.fill(0);
    this.history = [];
    this.hashStack = [];
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split('/');
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += ch.charCodeAt(0) - 48;
        } else {
          const sq = r * 8 + c;
          const lower = ch.toLowerCase();
          const pt = lower === 'p' ? P : lower === 'n' ? N : lower === 'b' ? B : lower === 'r' ? R : lower === 'q' ? Q : K;
          const piece = ch === lower ? -pt : pt;
          this.board[sq] = piece;
          if (piece === K) this.wk = sq;
          if (piece === -K) this.bk = sq;
          c++;
        }
      }
    }
    this.turn = (parts[1] || 'w') === 'w' ? 1 : -1;
    const castleStr = parts[2] || '-';
    this.castling = 0;
    if (castleStr.includes('K')) this.castling |= 1;
    if (castleStr.includes('Q')) this.castling |= 2;
    if (castleStr.includes('k')) this.castling |= 4;
    if (castleStr.includes('q')) this.castling |= 8;
    const epStr = parts[3] || '-';
    this.ep = epStr === '-' ? -1 : strToSq(epStr);
    this.halfmove = parseInt(parts[4] || '0', 10) || 0;
    this.recomputeHash();
  }

  recomputeHash() {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (p !== 0) {
        const idx = (p + 6) * 64 + sq;
        lo ^= Z_PIECE_LO[idx];
        hi ^= Z_PIECE_HI[idx];
      }
    }
    lo ^= Z_CASTLE_LO[this.castling];
    hi ^= Z_CASTLE_HI[this.castling];
    const epIdx = this.ep >= 0 ? (this.ep & 7) : 8;
    lo ^= Z_EP_LO[epIdx];
    hi ^= Z_EP_HI[epIdx];
    if (this.turn === -1) {
      lo ^= Z_TURN_LO;
      hi ^= Z_TURN_HI;
    }
    this.hLo = lo >>> 0;
    this.hHi = hi >>> 0;
  }

  isAttacked(sq: number, bySide: number): boolean {
    const r = sq >> 3;
    const c = sq & 7;
    // Pawn attacks
    const pawnRow = bySide === 1 ? r + 1 : r - 1;
    if (pawnRow >= 0 && pawnRow < 8) {
      const pCode = bySide * P;
      if (c > 0 && this.board[pawnRow * 8 + c - 1] === pCode) return true;
      if (c < 7 && this.board[pawnRow * 8 + c + 1] === pCode) return true;
    }
    // Knight attacks
    const nCode = bySide * N;
    for (let i = 0; i < 8; i++) {
      const nr = r + KNIGHT_DIRS[i][0];
      const nc = c + KNIGHT_DIRS[i][1];
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && this.board[nr * 8 + nc] === nCode) return true;
    }
    // King attacks
    const kCode = bySide * K;
    for (let i = 0; i < 8; i++) {
      const kr = r + KING_DIRS[i][0];
      const kc = c + KING_DIRS[i][1];
      if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8 && this.board[kr * 8 + kc] === kCode) return true;
    }
    // Bishops / Queens
    const bCode = bySide * B;
    const qCode = bySide * Q;
    for (let i = 0; i < 4; i++) {
      const dr = BISHOP_DIRS[i][0];
      const dc = BISHOP_DIRS[i][1];
      let sr = r + dr, sc = c + dc;
      while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
        const p = this.board[sr * 8 + sc];
        if (p !== 0) {
          if (p === bCode || p === qCode) return true;
          break;
        }
        sr += dr;
        sc += dc;
      }
    }
    // Rooks / Queens
    const rCode = bySide * R;
    for (let i = 0; i < 4; i++) {
      const dr = ROOK_DIRS[i][0];
      const dc = ROOK_DIRS[i][1];
      let sr = r + dr, sc = c + dc;
      while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
        const p = this.board[sr * 8 + sc];
        if (p !== 0) {
          if (p === rCode || p === qCode) return true;
          break;
        }
        sr += dr;
        sc += dc;
      }
    }
    return false;
  }

  inCheck(side = this.turn): boolean {
    const ksq = side === 1 ? this.wk : this.bk;
    return this.isAttacked(ksq, -side);
  }

  // Move encoding: from (0..63) | (to << 6) | (promo << 12) | (flags << 15)
  // flags: 0 normal, 1 ep, 2 castle
  generatePseudo(capturesOnly = false): number[] {
    const moves: number[] = [];
    const side = this.turn;
    const enemy = -side;

    for (let sq = 0; sq < 64; sq++) {
      const piece = this.board[sq];
      if (piece === 0 || (piece > 0 ? 1 : -1) !== side) continue;
      const pt = piece > 0 ? piece : -piece;
      const r = sq >> 3;
      const c = sq & 7;

      if (pt === P) {
        const dir = side === 1 ? -1 : 1;
        const startRow = side === 1 ? 6 : 1;
        const promoRow = side === 1 ? 0 : 7;
        const nr = r + dir;
        if (nr >= 0 && nr < 8) {
          // Captures
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc < 0 || nc > 7) continue;
            const to = nr * 8 + nc;
            const target = this.board[to];
            if (target !== 0 && (target > 0 ? 1 : -1) === enemy) {
              if (nr === promoRow) {
                moves.push(sq | (to << 6) | (Q << 12));
                moves.push(sq | (to << 6) | (R << 12));
                moves.push(sq | (to << 6) | (B << 12));
                moves.push(sq | (to << 6) | (N << 12));
              } else {
                moves.push(sq | (to << 6));
              }
            } else if (to === this.ep) {
              moves.push(sq | (to << 6) | (1 << 15));
            }
          }
          // Pushes
          const one = nr * 8 + c;
          if (this.board[one] === 0) {
            if (nr === promoRow) {
              moves.push(sq | (one << 6) | (Q << 12));
              if (!capturesOnly) {
                moves.push(sq | (one << 6) | (N << 12));
                moves.push(sq | (one << 6) | (R << 12));
                moves.push(sq | (one << 6) | (B << 12));
              }
            } else if (!capturesOnly) {
              moves.push(sq | (one << 6));
              if (r === startRow) {
                const two = (r + dir * 2) * 8 + c;
                if (this.board[two] === 0) {
                  moves.push(sq | (two << 6));
                }
              }
            }
          }
        }
      } else if (pt === N) {
        for (let i = 0; i < 8; i++) {
          const nr = r + KNIGHT_DIRS[i][0];
          const nc = c + KNIGHT_DIRS[i][1];
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const to = nr * 8 + nc;
          const t = this.board[to];
          if (t === 0) {
            if (!capturesOnly) moves.push(sq | (to << 6));
          } else if ((t > 0 ? 1 : -1) === enemy) {
            moves.push(sq | (to << 6));
          }
        }
      } else if (pt === B || pt === R || pt === Q) {
        const dirs = pt === B ? BISHOP_DIRS : pt === R ? ROOK_DIRS : KING_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const dr = dirs[i][0];
          const dc = dirs[i][1];
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const to = nr * 8 + nc;
            const t = this.board[to];
            if (t === 0) {
              if (!capturesOnly) moves.push(sq | (to << 6));
            } else {
              if ((t > 0 ? 1 : -1) === enemy) moves.push(sq | (to << 6));
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (pt === K) {
        for (let i = 0; i < 8; i++) {
          const nr = r + KING_DIRS[i][0];
          const nc = c + KING_DIRS[i][1];
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const to = nr * 8 + nc;
          const t = this.board[to];
          if (t === 0) {
            if (!capturesOnly) moves.push(sq | (to << 6));
          } else if ((t > 0 ? 1 : -1) === enemy) {
            moves.push(sq | (to << 6));
          }
        }
        if (!capturesOnly) {
          if (side === 1 && sq === 60) {
            if ((this.castling & 1) && this.board[61] === 0 && this.board[62] === 0 && this.board[63] === R &&
                !this.isAttacked(60, -1) && !this.isAttacked(61, -1) && !this.isAttacked(62, -1)) {
              moves.push(60 | (62 << 6) | (2 << 15));
            }
            if ((this.castling & 2) && this.board[59] === 0 && this.board[58] === 0 && this.board[57] === 0 && this.board[56] === R &&
                !this.isAttacked(60, -1) && !this.isAttacked(59, -1) && !this.isAttacked(58, -1)) {
              moves.push(60 | (58 << 6) | (2 << 15));
            }
          } else if (side === -1 && sq === 4) {
            if ((this.castling & 4) && this.board[5] === 0 && this.board[6] === 0 && this.board[7] === -R &&
                !this.isAttacked(4, 1) && !this.isAttacked(5, 1) && !this.isAttacked(6, 1)) {
              moves.push(4 | (6 << 6) | (2 << 15));
            }
            if ((this.castling & 8) && this.board[3] === 0 && this.board[2] === 0 && this.board[1] === 0 && this.board[0] === -R &&
                !this.isAttacked(4, 1) && !this.isAttacked(3, 1) && !this.isAttacked(2, 1)) {
              moves.push(4 | (2 << 6) | (2 << 15));
            }
          }
        }
      }
    }
    return moves;
  }

  private xorPiece(piece: number, sq: number) {
    const idx = (piece + 6) * 64 + sq;
    this.hLo = (this.hLo ^ Z_PIECE_LO[idx]) >>> 0;
    this.hHi = (this.hHi ^ Z_PIECE_HI[idx]) >>> 0;
  }

  makeMove(move: number): boolean {
    const from = move & 63;
    const to = (move >> 6) & 63;
    const promo = (move >> 12) & 7;
    const flags = (move >> 15) & 3;
    const piece = this.board[from];
    const side = this.turn;
    const captured = flags === 1 ? this.board[to + (side === 1 ? 8 : -8)] : this.board[to];

    this.history.push({
      captured,
      castling: this.castling,
      ep: this.ep,
      halfmove: this.halfmove,
      hLo: this.hLo,
      hHi: this.hHi,
      wk: this.wk,
      bk: this.bk,
    });
    this.hashStack.push(this.hLo);

    // Clear old EP & castling hashes
    const oldEpIdx = this.ep >= 0 ? (this.ep & 7) : 8;
    this.hLo = (this.hLo ^ Z_EP_LO[oldEpIdx] ^ Z_CASTLE_LO[this.castling]) >>> 0;
    this.hHi = (this.hHi ^ Z_EP_HI[oldEpIdx] ^ Z_CASTLE_HI[this.castling]) >>> 0;

    // Remove piece from origin
    this.board[from] = 0;
    this.xorPiece(piece, from);

    // Handle capture
    if (flags === 1) {
      const capSq = to + (side === 1 ? 8 : -8);
      this.board[capSq] = 0;
      this.xorPiece(captured, capSq);
    } else if (captured !== 0) {
      this.xorPiece(captured, to);
    }

    // Place moved / promoted piece
    const placed = promo ? side * promo : piece;
    this.board[to] = placed;
    this.xorPiece(placed, to);

    // Castle rook shift
    if (flags === 2) {
      if (to === 62) { this.board[63] = 0; this.board[61] = R; this.xorPiece(R, 63); this.xorPiece(R, 61); }
      else if (to === 58) { this.board[56] = 0; this.board[59] = R; this.xorPiece(R, 56); this.xorPiece(R, 59); }
      else if (to === 6) { this.board[7] = 0; this.board[5] = -R; this.xorPiece(-R, 7); this.xorPiece(-R, 5); }
      else if (to === 2) { this.board[0] = 0; this.board[3] = -R; this.xorPiece(-R, 0); this.xorPiece(-R, 3); }
    }

    if (piece === K) this.wk = to;
    else if (piece === -K) this.bk = to;

    // Update castling rights
    if (from === 60 || to === 60) this.castling &= ~3;
    if (from === 4 || to === 4) this.castling &= ~12;
    if (from === 63 || to === 63) this.castling &= ~1;
    if (from === 56 || to === 56) this.castling &= ~2;
    if (from === 7 || to === 7) this.castling &= ~4;
    if (from === 0 || to === 0) this.castling &= ~8;

    // Update EP
    this.ep = -1;
    if ((piece === P && from - to === 16) || (piece === -P && to - from === 16)) {
      this.ep = (from + to) >> 1;
    }

    const pt = piece > 0 ? piece : -piece;
    this.halfmove = pt === P || captured !== 0 ? 0 : this.halfmove + 1;

    // Update new EP, castling & turn hash
    const newEpIdx = this.ep >= 0 ? (this.ep & 7) : 8;
    this.hLo = (this.hLo ^ Z_EP_LO[newEpIdx] ^ Z_CASTLE_LO[this.castling] ^ Z_TURN_LO) >>> 0;
    this.hHi = (this.hHi ^ Z_EP_HI[newEpIdx] ^ Z_CASTLE_HI[this.castling] ^ Z_TURN_HI) >>> 0;
    this.turn = -side;

    if (this.inCheck(side)) {
      this.unmakeMove(move);
      return false;
    }
    return true;
  }

  unmakeMove(move: number) {
    const st = this.history.pop()!;
    this.hashStack.pop();
    const from = move & 63;
    const to = (move >> 6) & 63;
    const promo = (move >> 12) & 7;
    const flags = (move >> 15) & 3;
    const side = -this.turn;
    this.turn = side;

    const placed = promo ? side * P : this.board[to];
    this.board[from] = placed;
    if (flags === 1) {
      this.board[to] = 0;
      this.board[to + (side === 1 ? 8 : -8)] = st.captured;
    } else {
      this.board[to] = st.captured;
    }
    if (flags === 2) {
      if (to === 62) { this.board[63] = R; this.board[61] = 0; }
      else if (to === 58) { this.board[56] = R; this.board[59] = 0; }
      else if (to === 6) { this.board[7] = -R; this.board[5] = 0; }
      else if (to === 2) { this.board[0] = -R; this.board[3] = 0; }
    }

    this.castling = st.castling;
    this.ep = st.ep;
    this.halfmove = st.halfmove;
    this.hLo = st.hLo;
    this.hHi = st.hHi;
    this.wk = st.wk;
    this.bk = st.bk;
  }

  isRepetition(): boolean {
    let count = 0;
    const len = this.hashStack.length;
    const limit = Math.max(0, len - this.halfmove);
    for (let i = len - 2; i >= limit; i -= 2) {
      if (this.hashStack[i] === this.hLo) {
        count++;
        if (count >= 1) return true;
      }
    }
    return false;
  }

  evaluate(aggression = 1.0, gambitBias = 0): number {
    let mgW = 0, egW = 0, mgB = 0, egB = 0;
    let phase = 0;
    let wBishops = 0, bBishops = 0;
    const wPawnCols = [0, 0, 0, 0, 0, 0, 0, 0];
    const bPawnCols = [0, 0, 0, 0, 0, 0, 0, 0];
    const wMaxPawnRow = [-1, -1, -1, -1, -1, -1, -1, -1];
    const bMinPawnRow = [8, 8, 8, 8, 8, 8, 8, 8];

    const wkR = this.wk >> 3, wkC = this.wk & 7;
    const bkR = this.bk >> 3, bkC = this.bk & 7;
    let wAttack = 0, bAttack = 0;

    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (p === 0) continue;
      const pt = p > 0 ? p : -p;
      const r = sq >> 3, c = sq & 7;
      phase += PHASE_INC[pt];

      if (p > 0) {
        mgW += MG_VAL[pt] + MG_PST[pt][sq];
        egW += EG_VAL[pt] + EG_PST[pt][sq];
        if (pt === B) wBishops++;
        else if (pt === P) {
          wPawnCols[c]++;
          if (r > wMaxPawnRow[c]) wMaxPawnRow[c] = r;
        }
        // King proximity attack pressure (for aggressive bots & sharp eval)
        if (pt >= N && pt <= Q) {
          const dist = Math.abs(r - bkR) + Math.abs(c - bkC);
          if (dist <= 4) {
            wAttack += (pt === Q ? 14 : pt === R ? 7 : 5) * (5 - dist) * 0.45;
          }
        }
      } else {
        const mirror = sq ^ 56;
        mgB += MG_VAL[pt] + MG_PST[pt][mirror];
        egB += EG_VAL[pt] + EG_PST[pt][mirror];
        if (pt === B) bBishops++;
        else if (pt === P) {
          bPawnCols[c]++;
          if (r < bMinPawnRow[c]) bMinPawnRow[c] = r;
        }
        if (pt >= N && pt <= Q) {
          const dist = Math.abs(r - wkR) + Math.abs(c - wkC);
          if (dist <= 4) {
            bAttack += (pt === Q ? 14 : pt === R ? 7 : 5) * (5 - dist) * 0.45;
          }
        }
      }
    }

    // Bishop pair
    if (wBishops >= 2) { mgW += 30; egW += 48; }
    if (bBishops >= 2) { mgB += 30; egB += 48; }

    // Pawn structure: doubled, isolated, passed pawns + rook open files
    for (let c = 0; c < 8; c++) {
      if (wPawnCols[c] > 1) { mgW -= 12 * (wPawnCols[c] - 1); egW -= 18 * (wPawnCols[c] - 1); }
      if (bPawnCols[c] > 1) { mgB -= 12 * (bPawnCols[c] - 1); egB -= 18 * (bPawnCols[c] - 1); }
      const wIso = (c === 0 || wPawnCols[c - 1] === 0) && (c === 7 || wPawnCols[c + 1] === 0);
      const bIso = (c === 0 || bPawnCols[c - 1] === 0) && (c === 7 || bPawnCols[c + 1] === 0);
      if (wPawnCols[c] > 0 && wIso) { mgW -= 12; egW -= 16; }
      if (bPawnCols[c] > 0 && bIso) { mgB -= 12; egB -= 16; }
    }

    // Passed pawns & rooks on open files
    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (p === P || p === -P) {
        const r = sq >> 3, c = sq & 7;
        if (p === P) {
          let passed = true;
          for (let cc = Math.max(0, c - 1); cc <= Math.min(7, c + 1); cc++) {
            if (bMinPawnRow[cc] < r) { passed = false; break; }
          }
          if (passed) {
            const rankBonus = [0, 90, 58, 36, 20, 12, 8, 0][r];
            mgW += rankBonus >> 1;
            egW += rankBonus;
          }
        } else {
          let passed = true;
          for (let cc = Math.max(0, c - 1); cc <= Math.min(7, c + 1); cc++) {
            if (wMaxPawnRow[cc] > r) { passed = false; break; }
          }
          if (passed) {
            const rankBonus = [0, 8, 12, 20, 36, 58, 90, 0][r];
            mgB += rankBonus >> 1;
            egB += rankBonus;
          }
        }
      } else if (p === R) {
        const c = sq & 7;
        if (wPawnCols[c] === 0) mgW += bPawnCols[c] === 0 ? 22 : 12;
      } else if (p === -R) {
        const c = sq & 7;
        if (bPawnCols[c] === 0) mgB += wPawnCols[c] === 0 ? 22 : 12;
      }
    }

    // Castled king pawn shield bonus
    if (wkR === 7) {
      if (wkC >= 5) {
        if (this.board[53] === P) mgW += 16;
        if (this.board[54] === P) mgW += 18;
        if (this.board[55] === P) mgW += 12;
      } else if (wkC <= 2) {
        if (this.board[48] === P) mgW += 12;
        if (this.board[49] === P) mgW += 18;
        if (this.board[50] === P) mgW += 16;
      }
    }
    if (bkR === 0) {
      if (bkC >= 5) {
        if (this.board[13] === -P) mgB += 16;
        if (this.board[14] === -P) mgB += 18;
        if (this.board[15] === -P) mgB += 12;
      } else if (bkC <= 2) {
        if (this.board[8] === -P) mgB += 12;
        if (this.board[9] === -P) mgB += 18;
        if (this.board[10] === -P) mgB += 16;
      }
    }

    // Apply aggression / gambit pressure in middlegame
    const atkWeight = Math.max(0.4, Math.min(2.4, aggression));
    mgW += Math.round(wAttack * atkWeight);
    mgB += Math.round(bAttack * atkWeight);

    if (gambitBias > 0) {
      // Reward active minor pieces off the back rank
      let wDev = 0, bDev = 0;
      for (const sq of [57, 58, 61, 62]) if (this.board[sq] === N || this.board[sq] === B) wDev--;
      for (const sq of [1, 2, 5, 6]) if (this.board[sq] === -N || this.board[sq] === -B) bDev--;
      mgW += (wDev + 4) * gambitBias * 8;
      mgB += (bDev + 4) * gambitBias * 8;
    }

    const mgPhase = Math.min(phase, 24);
    const egPhase = 24 - mgPhase;
    const mgScore = mgW - mgB;
    const egScore = egW - egB;
    const whiteScore = Math.round((mgScore * mgPhase + egScore * egPhase) / 24);
    // Small tempo bonus
    return (whiteScore * this.turn) + 8;
  }
}

// Transposition Table (128k slots)
const TT_MASK = (1 << 17) - 1;
const TT_EXACT = 0;
const TT_ALPHA = 1;
const TT_BETA = 2;

const ttKeyLo = new Uint32Array(TT_MASK + 1);
const ttKeyHi = new Uint32Array(TT_MASK + 1);
const ttDepth = new Int8Array(TT_MASK + 1);
const ttFlag = new Uint8Array(TT_MASK + 1);
const ttScore = new Int32Array(TT_MASK + 1);
const ttMove = new Int32Array(TT_MASK + 1);

function clearTT() {
  ttDepth.fill(-1);
}

const MVV_VAL = [0, 100, 320, 330, 500, 900, 20000];

function moveToUci(m: number): string {
  const from = m & 63;
  const to = (m >> 6) & 63;
  const promo = (m >> 12) & 7;
  return sqToStr(from) + sqToStr(to) + (promo ? PROMO_CHARS[promo] : '');
}

function matePliesToMoves(score: number): number | null {
  const abs = Math.abs(score);
  if (abs < MATE - 200) return null;
  const plies = MATE - abs;
  const moves = Math.max(1, Math.ceil(plies / 2));
  return score > 0 ? moves : -moves;
}

class Searcher {
  board = new FastBoard();
  nodes = 0;
  stopTime = 0;
  stopped = false;
  killers = Array.from({ length: 64 }, () => [0, 0]);
  history = new Int32Array(64 * 64);
  aggression = 1.0;
  gambitBias = 0;

  private checkTime() {
    if ((this.nodes & 2047) === 0 && performance.now() >= this.stopTime) {
      this.stopped = true;
    }
  }

  private scoreMoves(moves: number[], ttBest: number, ply: number): Int32Array {
    const scores = new Int32Array(moves.length);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (m === ttBest) {
        scores[i] = 10_000_000;
        continue;
      }
      const from = m & 63;
      const to = (m >> 6) & 63;
      const promo = (m >> 12) & 7;
      const flags = (m >> 15) & 3;
      const target = flags === 1 ? P : Math.abs(this.board.board[to]);
      if (target > 0) {
        const attacker = Math.abs(this.board.board[from]);
        scores[i] = 1_000_000 + MVV_VAL[target] * 10 - attacker;
      } else if (promo) {
        scores[i] = 900_000 + MVV_VAL[promo];
      } else if (m === this.killers[ply][0]) {
        scores[i] = 800_000;
      } else if (m === this.killers[ply][1]) {
        scores[i] = 700_000;
      } else {
        scores[i] = this.history[from * 64 + to];
      }
    }
    return scores;
  }

  private pickNext(moves: number[], scores: Int32Array, start: number) {
    let bestIdx = start;
    let bestScore = scores[start];
    for (let i = start + 1; i < moves.length; i++) {
      if (scores[i] > bestScore) {
        bestScore = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== start) {
      const tm = moves[start]; moves[start] = moves[bestIdx]; moves[bestIdx] = tm;
      const ts = scores[start]; scores[start] = scores[bestIdx]; scores[bestIdx] = ts;
    }
  }

  private quiesce(alpha: number, beta: number, ply: number): number {
    this.nodes++;
    this.checkTime();
    if (this.stopped) return 0;

    const standPat = this.board.evaluate(this.aggression, this.gambitBias);
    if (ply >= 42) return standPat;
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const moves = this.board.generatePseudo(true);
    const scores = this.scoreMoves(moves, 0, ply);

    for (let i = 0; i < moves.length; i++) {
      this.pickNext(moves, scores, i);
      const m = moves[i];
      if (!this.board.makeMove(m)) continue;
      const score = -this.quiesce(-beta, -alpha, ply + 1);
      this.board.unmakeMove(m);
      if (this.stopped) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  private negamax(depth: number, alpha: number, beta: number, ply: number): number {
    if (ply > 0 && (this.board.halfmove >= 100 || this.board.isRepetition())) return 0;

    const inChk = this.board.inCheck();
    if (inChk && ply < 32) depth++;

    if (depth <= 0) {
      return this.quiesce(alpha, beta, ply);
    }

    this.nodes++;
    this.checkTime();
    if (this.stopped) return 0;

    const origAlpha = alpha;
    const slot = this.board.hLo & TT_MASK;
    let ttBest = 0;
    if (ttDepth[slot] >= 0 && ttKeyLo[slot] === this.board.hLo && ttKeyHi[slot] === this.board.hHi) {
      ttBest = ttMove[slot];
      if (ply > 0 && ttDepth[slot] >= depth) {
        let s = ttScore[slot];
        if (s > MATE - 200) s -= ply;
        else if (s < -MATE + 200) s += ply;
        if (ttFlag[slot] === TT_EXACT) return s;
        if (ttFlag[slot] === TT_ALPHA && s <= alpha) return alpha;
        if (ttFlag[slot] === TT_BETA && s >= beta) return beta;
      }
    }

    // Null-move pruning (safe when not in check and enough depth)
    if (!inChk && depth >= 3 && ply > 0) {
      const savedEp = this.board.ep;
      const savedLo = this.board.hLo;
      const savedHi = this.board.hHi;
      const epIdx = savedEp >= 0 ? (savedEp & 7) : 8;
      this.board.ep = -1;
      this.board.hLo = (savedLo ^ Z_EP_LO[epIdx] ^ Z_EP_LO[8] ^ Z_TURN_LO) >>> 0;
      this.board.hHi = (savedHi ^ Z_EP_HI[epIdx] ^ Z_EP_HI[8] ^ Z_TURN_HI) >>> 0;
      this.board.turn = -this.board.turn;
      const r = depth >= 6 ? 3 : 2;
      const nullScore = -this.negamax(depth - 1 - r, -beta, -beta + 1, ply + 1);
      this.board.turn = -this.board.turn;
      this.board.ep = savedEp;
      this.board.hLo = savedLo;
      this.board.hHi = savedHi;
      if (this.stopped) return 0;
      if (nullScore >= beta && nullScore < MATE - 200) return beta;
    }

    const moves = this.board.generatePseudo(false);
    const scores = this.scoreMoves(moves, ttBest, ply);

    let legalCount = 0;
    let bestScore = -INF;
    let bestMove = 0;

    for (let i = 0; i < moves.length; i++) {
      this.pickNext(moves, scores, i);
      const m = moves[i];
      const to = (m >> 6) & 63;
      const isCapture = this.board.board[to] !== 0 || ((m >> 15) & 3) === 1;
      const isPromo = ((m >> 12) & 7) !== 0;

      if (!this.board.makeMove(m)) continue;
      legalCount++;

      let score: number;
      if (legalCount === 1) {
        score = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
      } else {
        // Late Move Reduction (LMR) for quiet late moves
        let reduction = 0;
        if (depth >= 3 && legalCount >= 4 && !inChk && !isCapture && !isPromo && !this.board.inCheck()) {
          reduction = legalCount >= 9 && depth >= 4 ? 2 : 1;
        }
        score = -this.negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1);
        if (score > alpha && (reduction > 0 || score < beta)) {
          score = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
        }
      }

      this.board.unmakeMove(m);
      if (this.stopped) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            if (!isCapture && !isPromo && ply < 64) {
              this.killers[ply][1] = this.killers[ply][0];
              this.killers[ply][0] = m;
              const from = m & 63;
              this.history[from * 64 + to] = Math.min(500_000, this.history[from * 64 + to] + depth * depth);
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inChk ? -MATE + ply : 0;
    }

    let storeScore = bestScore;
    if (storeScore > MATE - 200) storeScore += ply;
    else if (storeScore < -MATE + 200) storeScore -= ply;

    ttKeyLo[slot] = this.board.hLo;
    ttKeyHi[slot] = this.board.hHi;
    ttDepth[slot] = depth;
    ttScore[slot] = storeScore;
    ttMove[slot] = bestMove;
    ttFlag[slot] = bestScore <= origAlpha ? TT_ALPHA : bestScore >= beta ? TT_BETA : TT_EXACT;

    return bestScore;
  }

  private extractPv(firstMove: number, maxLen = 7): string[] {
    const pv: string[] = [];
    const made: number[] = [];
    let cur = firstMove;
    for (let i = 0; i < maxLen && cur; i++) {
      // Confirm legality
      const legal = this.board.generatePseudo(false);
      if (!legal.includes(cur)) break;
      if (!this.board.makeMove(cur)) break;
      made.push(cur);
      pv.push(moveToUci(cur));
      const slot = this.board.hLo & TT_MASK;
      if (ttDepth[slot] >= 0 && ttKeyLo[slot] === this.board.hLo && ttKeyHi[slot] === this.board.hHi) {
        cur = ttMove[slot];
      } else {
        break;
      }
    }
    for (let i = made.length - 1; i >= 0; i--) {
      this.board.unmakeMove(made[i]);
    }
    return pv;
  }

  search(opts: SearchOptions): SearchResult {
    const t0 = performance.now();
    this.board.loadFen(opts.fen);
    this.aggression = opts.aggression ?? 1.0;
    this.gambitBias = opts.gambitBias ?? 0;
    this.nodes = 0;
    this.stopped = false;
    this.history.fill(0);
    for (let i = 0; i < 64; i++) { this.killers[i][0] = 0; this.killers[i][1] = 0; }
    clearTT();

    const maxDepth = Math.max(1, Math.min(8, opts.depth ?? 5));
    const maxTimeMs = opts.maxTimeMs ?? 650;
    const multiPv = Math.max(1, opts.multiPv ?? 1);
    this.stopTime = t0 + maxTimeMs;

    const pseudo = this.board.generatePseudo(false);
    const legalMoves: number[] = [];
    for (const m of pseudo) {
      if (this.board.makeMove(m)) {
        legalMoves.push(m);
        this.board.unmakeMove(m);
      }
    }

    if (legalMoves.length === 0) {
      const inChk = this.board.inCheck();
      const score = inChk ? -MATE * this.board.turn : 0;
      return {
        bestMove: null,
        lines: [],
        nodes: 0,
        depth: 0,
        timeMs: performance.now() - t0,
        evalWhite: score,
        mateWhite: inChk ? -this.board.turn : null,
      };
    }

    const side = this.board.turn;
    const moveScores = new Map<number, number>();
    let bestLines: EngineLine[] = [];
    let completedDepth = 0;

    // Iterative deepening across root moves
    for (let d = 1; d <= maxDepth; d++) {
      const ordered = [...legalMoves].sort((a, b) => (moveScores.get(b) ?? -INF) - (moveScores.get(a) ?? -INF));
      const iterResults: { move: number; score: number }[] = [];
      let aborted = false;

      for (let i = 0; i < ordered.length; i++) {
        const m = ordered[i];
        this.board.makeMove(m);
        // Full window for top multiPv candidates so secondary moves get accurate scores
        let s: number;
        if (i < multiPv || d === 1) {
          s = -this.negamax(d - 1, -INF, INF, 1);
        } else {
          // Slightly wider window vs best if noisy bot
          const cutoff = iterResults[Math.min(multiPv - 1, iterResults.length - 1)]?.score ?? -INF;
          const betaWin = (opts.skillNoise ?? 0) > 0 ? cutoff - 280 : cutoff;
          s = -this.negamax(d - 1, -INF, -betaWin + 1, 1);
          if (s > betaWin) {
            s = -this.negamax(d - 1, -INF, INF, 1);
          }
        }
        this.board.unmakeMove(m);

        if (this.stopped && d > 1) {
          aborted = true;
          break;
        }
        iterResults.push({ move: m, score: s });
      }

      if (aborted) break;

      iterResults.sort((a, b) => b.score - a.score);
      for (const r of iterResults) moveScores.set(r.move, r.score);
      completedDepth = d;

      bestLines = iterResults.slice(0, Math.min(Math.max(multiPv, 5), iterResults.length)).map((r) => {
        const whiteScore = r.score * side;
        const uci = moveToUci(r.move);
        return {
          uci,
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promo: uci[4] || undefined,
          score: whiteScore,
          sideScore: r.score,
          mate: matePliesToMoves(whiteScore),
          pv: this.extractPv(r.move, 7),
          depth: d,
        };
      });

      // Stop early if forced mate found
      if (Math.abs(iterResults[0].score) > MATE - 60) break;
      if (performance.now() - t0 >= maxTimeMs * 0.72) break;
    }

    // Apply human-like personality selection (noise / blunder chance) only when requested
    let chosen = bestLines[0];
    if (bestLines.length > 1 && ((opts.blunderChance ?? 0) > 0 || (opts.skillNoise ?? 0) > 0)) {
      const blunder = Math.random() < (opts.blunderChance ?? 0);
      if (blunder && legalMoves.length > 2) {
        const pickIdx = Math.min(bestLines.length - 1, 2 + Math.floor(Math.random() * 3));
        chosen = bestLines[pickIdx];
      } else if ((opts.skillNoise ?? 0) > 0) {
        const temp = opts.skillNoise!;
        const bestS = bestLines[0].sideScore;
        // Softmax over top candidates
        const weights = bestLines.map((l) => Math.exp(Math.max(-6, (l.sideScore - bestS) / temp)));
        const sum = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * sum;
        for (let i = 0; i < bestLines.length; i++) {
          r -= weights[i];
          if (r <= 0) {
            chosen = bestLines[i];
            break;
          }
        }
      }
    }

    return {
      bestMove: chosen,
      lines: bestLines.slice(0, multiPv),
      nodes: this.nodes,
      depth: completedDepth,
      timeMs: Math.round(performance.now() - t0),
      evalWhite: bestLines[0]?.score ?? 0,
      mateWhite: bestLines[0]?.mate ?? null,
    };
  }
}

export function searchPosition(opts: SearchOptions): SearchResult {
  const searcher = new Searcher();
  return searcher.search(opts);
}

export function quickEval(fen: string): number {
  const b = new FastBoard();
  b.loadFen(fen);
  return b.evaluate(1.0, 0) * b.turn;
}

export function isSquareColorLight(sq: string): boolean {
  const file = FILES.indexOf(sq[0]);
  const rank = parseInt(sq[1], 10); // 1..8
  return (file + rank) % 2 === 0;
}
