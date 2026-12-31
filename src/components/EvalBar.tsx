import React from 'react';
import { evalToWinPercent, formatEval } from '../engine/analyzer';

interface EvalBarProps {
  evalWhite: number; // centipawns
  mateWhite?: number | null;
  flipped?: boolean;
  height?: number | string;
  compact?: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  evalWhite,
  mateWhite = null,
  flipped = false,
  compact = false,
}) => {
  let whitePct = evalToWinPercent(evalWhite);
  if (mateWhite !== null && mateWhite !== 0) {
    whitePct = mateWhite > 0 ? 100 : 0;
  } else if (Math.abs(evalWhite) >= 28000) {
    whitePct = evalWhite > 0 ? 100 : 0;
  }
  const label = formatEval(evalWhite, mateWhite);
  const whiteWinning = whitePct >= 50;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border-[2.5px] border-[#14161b] shadow-inner select-none ${
        compact ? 'w-5' : 'w-7'
      }`}
      style={{ background: '#262930', alignSelf: 'stretch', minHeight: 220 }}
      title={`Evaluation: ${label}`}
    >
      {/* White portion */}
      <div
        className="absolute left-0 right-0 transition-all duration-500 ease-out"
        style={{
          background: 'linear-gradient(180deg, #ffffff 0%, #ebe7dc 100%)',
          height: `${whitePct}%`,
          ...(flipped ? { top: 0 } : { bottom: 0 }),
        }}
      />
      {/* Score label positioned safely on winning side */}
      <div
        className={`absolute left-0 right-0 text-center font-mono font-bold leading-none ${
          compact ? 'text-[8px]' : 'text-[9.5px]'
        } tabular-nums`}
        style={{
          color: whiteWinning ? '#22262e' : '#f4f6fa',
          ...(whiteWinning
            ? flipped
              ? { top: 6 }
              : { bottom: 6 }
            : flipped
            ? { bottom: 6 }
            : { top: 6 }),
        }}
      >
        {label.replace('+', '')}
      </div>
    </div>
  );
};
