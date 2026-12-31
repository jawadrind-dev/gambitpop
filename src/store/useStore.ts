import { useCallback, useEffect, useState } from 'react';
import { sound } from '../audio/sound';
import type { GameRecord, UserStats } from '../types/chess';

const STORAGE_KEY = 'gambitpop_save_v1';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function xpForLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function calcLevel(totalXp: number): { level: number; currentXp: number; nextXp: number } {
  let lvl = 1;
  let rem = Math.max(0, totalXp);
  while (rem >= xpForLevel(lvl)) {
    rem -= xpForLevel(lvl);
    lvl++;
  }
  return { level: lvl, currentXp: rem, nextXp: xpForLevel(lvl) };
}

const DEFAULT_STATS: UserStats = {
  xp: 0,
  level: 1,
  streakDays: 1,
  lastActiveDate: todayKey(),
  gamesPlayed: 0,
  gamesWon: 0,
  botWins: {},
  openingMastery: {},
  brillianciesStudied: [],
  lessonsCompleted: [],
  puzzleRating: 950,
  puzzleBestStreak: 0,
  puzzleSolvedIds: [],
  visionBest: {
    coords: 0,
    colors: 0,
    knight: 0,
    phantom: 0,
  },
  recentGames: [],
  settings: {
    boardTheme: 'tournament',
    pieceStyle: 'toon',
    lightMode: false,
    soundEnabled: true,
    soundPack: 'edit',
    editFx: true,
    showCoordinates: true,
    allowPremoves: true,
    showLegalDots: true,
    engineMode: 'gambitbot',
    autoQueen: true,
  },
};

function loadStats(): UserStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<UserStats>;
    const merged: UserStats = {
      ...DEFAULT_STATS,
      ...parsed,
      visionBest: { ...DEFAULT_STATS.visionBest, ...(parsed.visionBest || {}) },
      settings: { ...DEFAULT_STATS.settings, ...(parsed.settings || {}) },
    };
    // Update streak gracefully
    const t = todayKey();
    if (merged.lastActiveDate !== t) {
      merged.streakDays = merged.lastActiveDate === yesterdayKey() ? merged.streakDays + 1 : 1;
      merged.lastActiveDate = t;
    }
    return merged;
  } catch {
    return DEFAULT_STATS;
  }
}

export function useStore() {
  const [stats, setStats] = useState<UserStats>(() => loadStats());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Storage quota full or disabled
    }
  }, [stats]);

  useEffect(() => {
    sound.setEnabled(stats.settings.soundEnabled);
    sound.setPack(stats.settings.soundPack || 'edit');
    document.documentElement.classList.toggle('theme-light', stats.settings.lightMode);
  }, [stats.settings.soundEnabled, stats.settings.soundPack, stats.settings.lightMode]);

  const addXp = useCallback((amount: number) => {
    setStats((prev) => {
      const nextXp = prev.xp + amount;
      const lvl = calcLevel(nextXp).level;
      return {
        ...prev,
        xp: nextXp,
        level: lvl,
        lastActiveDate: todayKey(),
      };
    });
  }, []);

  const recordGame = useCallback((game: GameRecord) => {
    setStats((prev) => {
      const won = game.result === 'win';
      const xpGain = won ? 60 : game.result === 'draw' ? 30 : 18;
      const botWins = { ...prev.botWins };
      if (won && game.botId) {
        botWins[game.botId] = (botWins[game.botId] || 0) + 1;
      }
      const nextXp = prev.xp + xpGain;
      return {
        ...prev,
        xp: nextXp,
        level: calcLevel(nextXp).level,
        gamesPlayed: prev.gamesPlayed + 1,
        gamesWon: prev.gamesWon + (won ? 1 : 0),
        botWins,
        recentGames: [game, ...prev.recentGames].slice(0, 20),
      };
    });
  }, []);

  const updateOpeningMastery = useCallback((openingId: string, pct: number) => {
    setStats((prev) => ({
      ...prev,
      openingMastery: {
        ...prev.openingMastery,
        [openingId]: Math.max(prev.openingMastery[openingId] || 0, Math.min(100, Math.round(pct))),
      },
    }));
  }, []);

  const markBrilliancyStudied = useCallback((id: string) => {
    setStats((prev) => {
      if (prev.brillianciesStudied.includes(id)) return prev;
      const nextXp = prev.xp + 40;
      return {
        ...prev,
        xp: nextXp,
        level: calcLevel(nextXp).level,
        brillianciesStudied: [...prev.brillianciesStudied, id],
      };
    });
  }, []);

  const markLessonCompleted = useCallback((id: string) => {
    setStats((prev) => {
      if (prev.lessonsCompleted.includes(id)) return prev;
      const nextXp = prev.xp + 50;
      return {
        ...prev,
        xp: nextXp,
        level: calcLevel(nextXp).level,
        lessonsCompleted: [...prev.lessonsCompleted, id],
      };
    });
  }, []);

  const recordPuzzleSolve = useCallback((puzzleId: string, puzzleRating: number, solvedCleanly: boolean, streak: number) => {
    setStats((prev) => {
      const delta = solvedCleanly
        ? Math.max(8, Math.round((puzzleRating - prev.puzzleRating) / 14) + 16)
        : -Math.max(6, Math.round((prev.puzzleRating - puzzleRating) / 18) + 10);
      const solvedIds =
        solvedCleanly && !prev.puzzleSolvedIds.includes(puzzleId)
          ? [...prev.puzzleSolvedIds, puzzleId]
          : prev.puzzleSolvedIds;
      const nextXp = prev.xp + (solvedCleanly ? 22 : 4);
      return {
        ...prev,
        xp: nextXp,
        level: calcLevel(nextXp).level,
        puzzleRating: Math.max(400, prev.puzzleRating + delta),
        puzzleBestStreak: Math.max(prev.puzzleBestStreak, streak),
        puzzleSolvedIds: solvedIds,
      };
    });
  }, []);

  const recordVisionScore = useCallback((mode: keyof UserStats['visionBest'], score: number) => {
    setStats((prev) => {
      const nextXp = prev.xp + Math.min(40, Math.max(8, score * 2));
      return {
        ...prev,
        xp: nextXp,
        level: calcLevel(nextXp).level,
        visionBest: {
          ...prev.visionBest,
          [mode]: Math.max(prev.visionBest[mode], score),
        },
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<UserStats['settings']>) => {
    setStats((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setStats(DEFAULT_STATS);
  }, []);

  return {
    stats,
    addXp,
    recordGame,
    updateOpeningMastery,
    markBrilliancyStudied,
    markLessonCompleted,
    recordPuzzleSolve,
    recordVisionScore,
    updateSettings,
    resetProgress,
  };
}
