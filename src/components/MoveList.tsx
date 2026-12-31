import React, { useEffect, useRef } from 'react';
import type { MoveClassification } from '../types/chess';
import { BadgeIcon } from './BadgeIcon';

export interface MoveEntry {
  san: string;
  ply: number; // 1-indexed
  badge?: MoveClassification;
}

interface MoveListProps {
  moves: MoveEntry[];
  activePly: number;
  onJump?: (ply: number) => void;
  maxHeight?: number;
}

export const MoveList: React.FC<MoveListProps> = ({
  moves,
  activePly,
  onJump,
  maxHeight = 250,
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activePly]);

  const rows: Array<{ num: number; w?: MoveEntry; b?: MoveEntry }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      num: Math.floor(i / 2) + 1,
      w: moves[i],
      b: moves[i + 1],
    });
  }

  return (
    <div
      className="overflow-y-auto rounded-2xl border-2 p-1.5"
      style={{
        maxHeight,
        background: 'var(--gp-bg)',
        borderColor: 'var(--gp-border)',
      }}
    >
      {rows.length === 0 ? (
        <div className="py-6 text-center text-sm font-semibold" style={{ color: 'var(--gp-text-dim)' }}>
          Moves appear here as you play!
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {rows.map((r) => (
            <div
              key={r.num}
              className="grid grid-cols-[34px_1fr_1fr] items-center gap-1 text-sm font-semibold rounded-lg px-1 py-0.5"
              style={{
                background: r.num % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent',
              }}
            >
              <span className="font-mono text-xs tabular-nums text-right pr-1" style={{ color: 'var(--gp-text-dim)' }}>
                {r.num}.
              </span>
              {r.w ? (
                <button
                  ref={activePly === r.w.ply ? activeRef : undefined}
                  onClick={() => onJump?.(r.w!.ply)}
                  className="flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-left cursor-pointer transition-colors font-mono text-[13px]"
                  style={
                    activePly === r.w.ply
                      ? { background: '#81b64c', color: '#fff' }
                      : { color: 'var(--gp-text)' }
                  }
                >
                  <span>{r.w.san}</span>
                  {r.w.badge && <BadgeIcon type={r.w.badge} size="xs" />}
                </button>
              ) : (
                <span />
              )}
              {r.b ? (
                <button
                  ref={activePly === r.b.ply ? activeRef : undefined}
                  onClick={() => onJump?.(r.b!.ply)}
                  className="flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-left cursor-pointer transition-colors font-mono text-[13px]"
                  style={
                    activePly === r.b.ply
                      ? { background: '#81b64c', color: '#fff' }
                      : { color: 'var(--gp-text)' }
                  }
                >
                  <span>{r.b.san}</span>
                  {r.b.badge && <BadgeIcon type={r.b.badge} size="xs" />}
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
