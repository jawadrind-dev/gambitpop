export type RouteId =
  | 'home'
  | 'play'
  | 'online'
  | 'openings'
  | 'brilliancies'
  | 'tactics'
  | 'vision'
  | 'lessons'
  | 'review';

export type SoundPackId = 'edit' | 'wood' | 'arcade';

export type BoardThemeId =
  | 'tournament'
  | 'sky'
  | 'bubblegum'
  | 'lava'
  | 'wood'
  | 'midnight';

export type PieceStyleId = 'toon' | 'candy' | 'classic';

export type EngineMode = 'gambitbot' | 'stockfish';

export type ColorSide = 'w' | 'b';

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'miss';

export type ArrowColor = 'green' | 'amber' | 'red' | 'cyan' | 'violet';

export interface BoardArrow {
  from: string;
  to: string;
  color: ArrowColor;
  label?: string;
}

export interface SquareHighlight {
  square: string;
  color: ArrowColor;
}

export interface TimeControl {
  id: string;
  label: string;
  category: 'bullet' | 'blitz' | 'rapid' | 'unlimited';
  initialSec: number;
  incrementSec: number;
  tagline: string;
}

export type BotMood =
  | 'idle'
  | 'thinking'
  | 'happy'
  | 'shocked'
  | 'smug'
  | 'brilliant'
  | 'defeated'
  | 'victory';

export interface BotPersonality {
  id: string;
  name: string;
  title: string;
  rating: number;
  styleTag: string;
  avatarKind: 'chick' | 'goblin' | 'badger' | 'fox' | 'dragon' | 'robot' | 'owl';
  accent: string;
  bgGradient: string;
  description: string;
  searchDepth: number;
  maxTimeMs: number;
  skillNoise: number; // centipawn temperature for human-like play
  blunderChance: number; // 0..1 chance to overlook tactics
  aggression: number; // weight multiplier for king attacks & center tension
  gambitBias: number; // prefers sacrificing/forcing opening lines
  preferStockfish?: boolean;
  stockfishSkill?: number; // 0..20
  openingIds: string[];
  bookMoves: Record<string, string[]>; // FEN key (first 4 parts) or move history key -> UCI/SAN options
  quotes: {
    start: string[];
    goodMove: string[];
    brilliant: string[];
    blunder: string[];
    capture: string[];
    check: string[];
    win: string[];
    lose: string[];
    lowTime: string[];
  };
}

export interface OpeningStep {
  san: string;
  note: string;
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  badge?: MoveClassification;
  altNote?: string;
}

export interface Opening {
  id: string;
  eco: string;
  name: string;
  side: ColorSide;
  category: 'gambit' | 'aggressive' | 'trap' | 'speed' | 'solid';
  difficulty: 1 | 2 | 3;
  tagline: string;
  summary: string;
  keyIdeas: string[];
  watchOut: string;
  winRateFeel: string;
  sharpness: number; // 1..5
  startFen?: string;
  steps: OpeningStep[];
}

export interface BrilliancyMove {
  san: string;
  comment: string;
  badge?: MoveClassification;
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  eval?: number; // white perspective centipawns (approx or engine-updated)
  isKeyMove?: boolean; // highlighted in "Predict the Move" mode
  hint?: string;
}

export interface BrilliancyGame {
  id: string;
  title: string;
  players: string;
  event: string;
  year: number;
  eco: string;
  theme: string;
  tagline: string;
  lesson: string;
  startFen?: string;
  moves: BrilliancyMove[];
}

export type PuzzleTheme =
  | 'sacrifice'
  | 'mate'
  | 'fork'
  | 'pin'
  | 'king-hunt'
  | 'trap'
  | 'deflection'
  | 'quiet-killer'
  | 'smothered'
  | 'greek-gift';

export interface Puzzle {
  id: string;
  title: string;
  fen: string;
  rating: number;
  themes: PuzzleTheme[];
  prompt: string;
  cctHint: {
    checks: string;
    captures: string;
    threats: string;
  };
  solution: string[]; // SAN moves alternating player, opponent, player...
  explanation: string;
  arrowsOnSolve?: BoardArrow[];
}

export interface LessonStep {
  title: string;
  fen: string;
  body: string;
  bulletPoints?: string[];
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  exercise?: {
    prompt: string;
    acceptedSans: string[];
    successMsg: string;
    hint: string;
  };
}

export interface Lesson {
  id: string;
  title: string;
  category: 'speed' | 'attack' | 'calculation' | 'openings' | 'visualization' | 'checkmates';
  duration: string;
  difficulty: 1 | 2 | 3;
  accent: string;
  icon: 'zap' | 'flame' | 'brain' | 'book' | 'eye' | 'crown';
  summary: string;
  steps: LessonStep[];
}

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  side: ColorSide;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number; // white perspective cp
  evalAfter: number; // white perspective cp
  bestMoveUci?: string;
  bestMoveSan?: string;
  mateBefore?: number | null;
  mateAfter?: number | null;
  cpLoss: number;
  classification: MoveClassification;
  comment: string;
  pvSan?: string[];
}

export interface GameRecord {
  id: string;
  date: string;
  botId?: string;
  botName: string;
  botRating?: number;
  playerColor: ColorSide;
  timeControlLabel: string;
  result: 'win' | 'loss' | 'draw';
  reason: string;
  pgn: string;
  movesCount: number;
  whiteAccuracy?: number;
  blackAccuracy?: number;
  openingName?: string;
  brilliantCount?: number;
  blunderCount?: number;
}

export interface PendingPlayLaunch {
  botId?: string;
  fen?: string;
  pgnMoves?: string[];
  timeControlId?: string;
  playerColor?: ColorSide;
  title?: string;
}

export interface PendingReviewLaunch {
  pgn: string;
  title?: string;
  gameId?: string;
}

export interface UserStats {
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string;
  gamesPlayed: number;
  gamesWon: number;
  botWins: Record<string, number>;
  openingMastery: Record<string, number>; // 0..100
  brillianciesStudied: string[];
  lessonsCompleted: string[];
  puzzleRating: number;
  puzzleBestStreak: number;
  puzzleSolvedIds: string[];
  visionBest: {
    coords: number;
    colors: number;
    knight: number;
    phantom: number;
  };
  recentGames: GameRecord[];
  settings: {
    boardTheme: BoardThemeId;
    pieceStyle: PieceStyleId;
    lightMode: boolean;
    soundEnabled: boolean;
    soundPack: SoundPackId;
    editFx: boolean;
    showCoordinates: boolean;
    allowPremoves: boolean;
    showLegalDots: boolean;
    engineMode: EngineMode;
    autoQueen: boolean;
  };
}
