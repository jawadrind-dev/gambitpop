import React from 'react';
import type { MoveClassification } from '../types/chess';

export const BADGE_META: Record<
  MoveClassification,
  { symbol: string; label: string; bg: string; fg: string; border: string }
> = {
  brilliant: { symbol: '!!', label: 'Brilliant', bg: '#1baca6', fg: '#ffffff', border: '#0d6b67' },
  great: { symbol: '!', label: 'Great', bg: '#4ba3ff', fg: '#ffffff', border: '#1d64b3' },
  best: { symbol: '★', label: 'Best', bg: '#81b64c', fg: '#ffffff', border: '#4e7724' },
  excellent: { symbol: '●', label: 'Excellent', bg: '#96bc4b', fg: '#ffffff', border: '#5c7c22' },
  good: { symbol: '○', label: 'Good', bg: '#7fa183', fg: '#ffffff', border: '#4b664f' },
  book: { symbol: 'B', label: 'Book', bg: '#a88865', fg: '#ffffff', border: '#6e563b' },
  inaccuracy: { symbol: '?!', label: 'Inaccuracy', bg: '#f7c045', fg: '#2b1c00', border: '#ad7d0d' },
  mistake: { symbol: '?', label: 'Mistake', bg: '#f08232', fg: '#ffffff', border: '#a34c0d' },
  miss: { symbol: '×', label: 'Miss', bg: '#e86a5e', fg: '#ffffff', border: '#9c362c' },
  blunder: { symbol: '??', label: 'Blunder', bg: '#e53935', fg: '#ffffff', border: '#941a18' },
};

interface BadgeIconProps {
  type: MoveClassification;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const BadgeIcon: React.FC<BadgeIconProps> = ({ type, size = 'sm', showLabel = false }) => {
  const m = BADGE_META[type];
  const dim =
    size === 'xs'
      ? 'h-4 min-w-4 text-[9px] px-1'
      : size === 'sm'
      ? 'h-5 min-w-5 text-[10px] px-1'
      : size === 'md'
      ? 'h-6 min-w-6 text-xs px-1.5'
      : 'h-8 min-w-8 text-sm px-2';

  if (showLabel) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full font-display font-bold px-2.5 py-0.5 text-xs border-2 shadow-sm"
        style={{ background: m.bg, color: m.fg, borderColor: m.border }}
      >
        <span>{m.symbol}</span>
        <span>{m.label}</span>
      </span>
    );
  }

  return (
    <span
      title={m.label}
      className={`inline-flex items-center justify-center rounded-full font-display font-extrabold border-2 shadow-sm leading-none ${dim}`}
      style={{ background: m.bg, color: m.fg, borderColor: m.border }}
    >
      {m.symbol}
    </span>
  );
};
