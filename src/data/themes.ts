import type { BoardThemeId, PieceStyleId, TimeControl } from '../types/chess';

export interface BoardThemeDef {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  lastLight: string;
  lastDark: string;
  selected: string;
  coordLight: string;
  coordDark: string;
  frameAccent: string;
  emoji: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeDef> = {
  tournament: {
    id: 'tournament',
    name: 'Classic Green',
    light: '#eeeed2',
    dark: '#769656',
    lastLight: '#f6f669',
    lastDark: '#baca2b',
    selected: '#f7d84a',
    coordLight: '#769656',
    coordDark: '#eeeed2',
    frameAccent: '#4b6333',
    emoji: '🟢',
  },
  sky: {
    id: 'sky',
    name: 'Sky Splash',
    light: '#eaf4ff',
    dark: '#5d99d6',
    lastLight: '#ffe88a',
    lastDark: '#9bc456',
    selected: '#ffd43b',
    coordLight: '#4981b8',
    coordDark: '#eaf4ff',
    frameAccent: '#366494',
    emoji: '💧',
  },
  bubblegum: {
    id: 'bubblegum',
    name: 'Bubblegum',
    light: '#fff0f6',
    dark: '#e07aa8',
    lastLight: '#ffec99',
    lastDark: '#e6b84c',
    selected: '#ffd43b',
    coordLight: '#b95584',
    coordDark: '#fff0f6',
    frameAccent: '#8e3d63',
    emoji: '🍬',
  },
  lava: {
    id: 'lava',
    name: 'Lava Blitz',
    light: '#ffe8cc',
    dark: '#c85a3a',
    lastLight: '#ffe066',
    lastDark: '#d99b26',
    selected: '#fff066',
    coordLight: '#a64126',
    coordDark: '#ffe8cc',
    frameAccent: '#7c2e19',
    emoji: '🔥',
  },
  wood: {
    id: 'wood',
    name: 'Cozy Wood',
    light: '#f0d9b5',
    dark: '#b58863',
    lastLight: '#f7ec74',
    lastDark: '#cfaf3f',
    selected: '#ffe066',
    coordLight: '#8c623f',
    coordDark: '#f0d9b5',
    frameAccent: '#69472a',
    emoji: '🪵',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Mint',
    light: '#cfe3dd',
    dark: '#3b6b64',
    lastLight: '#9bf0cf',
    lastDark: '#3ba386',
    selected: '#ffd43b',
    coordLight: '#315953',
    coordDark: '#cfe3dd',
    frameAccent: '#1f3f3a',
    emoji: '🌙',
  },
};

export interface PiecePaletteDef {
  id: PieceStyleId;
  name: string;
  wFill: string;
  wShade: string;
  wStroke: string;
  wHighlight: string;
  bFill: string;
  bShade: string;
  bStroke: string;
  bHighlight: string;
  cuteEyes: boolean;
}

export const PIECE_STYLES: Record<PieceStyleId, PiecePaletteDef> = {
  toon: {
    id: 'toon',
    name: 'Toony Neo',
    wFill: '#fffaf0',
    wShade: '#e3d5ba',
    wStroke: '#23242a',
    wHighlight: '#ffffff',
    bFill: '#434a59',
    bShade: '#282d38',
    bStroke: '#111318',
    bHighlight: '#7a869e',
    cuteEyes: false,
  },
  candy: {
    id: 'candy',
    name: 'Candy Eyes',
    wFill: '#fff7e8',
    wShade: '#f5d2a4',
    wStroke: '#382524',
    wHighlight: '#ffffff',
    bFill: '#5d4b7c',
    bShade: '#3d2e57',
    bStroke: '#1c1429',
    bHighlight: '#9b86c4',
    cuteEyes: true,
  },
  classic: {
    id: 'classic',
    name: 'Wood Classic',
    wFill: '#f9f4e6',
    wShade: '#dfd3b5',
    wStroke: '#2f2419',
    wHighlight: '#fffdf7',
    bFill: '#4f3a2c',
    bShade: '#302219',
    bStroke: '#18100a',
    bHighlight: '#856750',
    cuteEyes: false,
  },
};

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'bullet-1-0', label: '1+0', category: 'bullet', initialSec: 60, incrementSec: 0, tagline: 'Pure chaos speed' },
  { id: 'bullet-1-1', label: '1+1', category: 'bullet', initialSec: 60, incrementSec: 1, tagline: 'Fast with flag armor' },
  { id: 'bullet-2-1', label: '2+1', category: 'bullet', initialSec: 120, incrementSec: 1, tagline: 'Spicy hyperspeed' },
  { id: 'blitz-3-0', label: '3+0', category: 'blitz', initialSec: 180, incrementSec: 0, tagline: 'Classic adrenaline blitz' },
  { id: 'blitz-3-2', label: '3+2', category: 'blitz', initialSec: 180, incrementSec: 2, tagline: 'Sharp & tactical blitz' },
  { id: 'blitz-5-0', label: '5+0', category: 'blitz', initialSec: 300, incrementSec: 0, tagline: 'Room to calculate' },
  { id: 'rapid-10-0', label: '10+0', category: 'rapid', initialSec: 600, incrementSec: 0, tagline: 'Deep attacking study' },
  { id: 'unlimited', label: 'Untimed', category: 'unlimited', initialSec: 0, incrementSec: 0, tagline: 'Chill coaching mode' },
];

export const ARROW_COLORS = {
  green: 'rgba(135, 206, 62, 0.88)',
  amber: 'rgba(255, 178, 43, 0.88)',
  red: 'rgba(244, 78, 78, 0.86)',
  cyan: 'rgba(38, 198, 218, 0.90)',
  violet: 'rgba(176, 118, 255, 0.88)',
};

export const HIGHLIGHT_COLORS = {
  green: 'rgba(129, 201, 56, 0.56)',
  amber: 'rgba(255, 178, 43, 0.56)',
  red: 'rgba(244, 72, 72, 0.58)',
  cyan: 'rgba(38, 198, 218, 0.54)',
  violet: 'rgba(176, 118, 255, 0.54)',
};
