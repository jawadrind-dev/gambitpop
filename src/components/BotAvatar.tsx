import React from 'react';
import type { BotMood, BotPersonality } from '../types/chess';

interface BotAvatarProps {
  kind: BotPersonality['avatarKind'];
  mood?: BotMood;
  bg?: string;
  size?: number;
  className?: string;
}

// Expressive custom SVG cartoon mascots for all 7 GambitPop bots!
export const BotAvatar: React.FC<BotAvatarProps> = ({
  kind,
  mood = 'idle',
  bg = 'linear-gradient(135deg, #ffd43b, #f59f00)',
  size = 56,
  className = '',
}) => {
  const isShocked = mood === 'shocked' || mood === 'brilliant';
  const isHappy = mood === 'happy' || mood === 'victory' || mood === 'smug';
  const isDefeated = mood === 'defeated';
  const isThinking = mood === 'thinking';

  const renderMouth = (cx: number, cy: number, color = '#241d17') => {
    if (isShocked) {
      return <ellipse cx={cx} cy={cy + 1} rx="4.5" ry="5.5" fill={color} />;
    }
    if (isDefeated) {
      return <path d={`M${cx - 6} ${cy + 4} Q${cx} ${cy - 3} ${cx + 6} ${cy + 4}`} stroke={color} strokeWidth="2.8" fill="none" strokeLinecap="round" />;
    }
    if (mood === 'smug') {
      return <path d={`M${cx - 5} ${cy + 1} Q${cx + 2} ${cy + 5} ${cx + 7} ${cy - 2}`} stroke={color} strokeWidth="2.8" fill="none" strokeLinecap="round" />;
    }
    if (isHappy) {
      return <path d={`M${cx - 7} ${cy - 1} Q${cx} ${cy + 8} ${cx + 7} ${cy - 1} Z`} fill={color} />;
    }
    return <path d={`M${cx - 5} ${cy} Q${cx} ${cy + 4} ${cx + 5} ${cy}`} stroke={color} strokeWidth="2.6" fill="none" strokeLinecap="round" />;
  };

  const renderEyes = (lx: number, rx: number, y: number, eyeFill = '#1e1b18') => {
    if (isDefeated) {
      return (
        <g stroke={eyeFill} strokeWidth="2.6" strokeLinecap="round">
          <path d={`M${lx - 3} ${y - 3} l6 6 M${lx + 3} ${y - 3} l-6 6`} />
          <path d={`M${rx - 3} ${y - 3} l6 6 M${rx + 3} ${y - 3} l-6 6`} />
        </g>
      );
    }
    if (mood === 'brilliant') {
      return (
        <g fill="#22d3ee" stroke="#083344" strokeWidth="1.5">
          <polygon points={`${lx},${y - 5} ${lx + 4},${y} ${lx},${y + 5} ${lx - 4},${y}`} />
          <polygon points={`${rx},${y - 5} ${rx + 4},${y} ${rx},${y + 5} ${rx - 4},${y}`} />
        </g>
      );
    }
    const r = isShocked ? 4.5 : 3.4;
    const shiftX = isThinking ? 1.5 : 0;
    const shiftY = isThinking ? -1.5 : 0;
    return (
      <g>
        {isShocked && (
          <>
            <circle cx={lx} cy={y} r="6.5" fill="#fff" stroke={eyeFill} strokeWidth="2" />
            <circle cx={rx} cy={y} r="6.5" fill="#fff" stroke={eyeFill} strokeWidth="2" />
          </>
        )}
        <circle cx={lx + shiftX} cy={y + shiftY} r={r} fill={eyeFill} />
        <circle cx={rx + shiftX} cy={y + shiftY} r={r} fill={eyeFill} />
        <circle cx={lx + shiftX + 1.2} cy={y + shiftY - 1.2} r="1.2" fill="#fff" />
        <circle cx={rx + shiftX + 1.2} cy={y + shiftY - 1.2} r="1.2" fill="#fff" />
      </g>
    );
  };

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-2xl border-[2.5px] border-[#14161b] shadow-md flex items-center justify-center ${className}`}
      style={{ width: size, height: size, background: bg }}
    >
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        {kind === 'chick' && (
          <g strokeLinejoin="round">
            <path d="M27 14 Q32 4 38 14 Q35 19 32 14" fill="#ffe066" stroke="#241d17" strokeWidth="2.8" />
            <ellipse cx="32" cy="38" rx="22" ry="20" fill="#fff3bf" stroke="#241d17" strokeWidth="3" />
            <ellipse cx="19" cy="40" rx="5" ry="3" fill="#ff8787" opacity="0.55" />
            <ellipse cx="45" cy="40" rx="5" ry="3" fill="#ff8787" opacity="0.55" />
            {renderEyes(24, 40, 34)}
            <polygon points="27,40 37,40 32,48" fill="#ff922b" stroke="#241d17" strokeWidth="2.4" />
          </g>
        )}

        {kind === 'goblin' && (
          <g strokeLinejoin="round">
            <polygon points="6,26 20,30 16,42" fill="#8ce99a" stroke="#182b1c" strokeWidth="2.8" />
            <polygon points="58,26 44,30 48,42" fill="#8ce99a" stroke="#182b1c" strokeWidth="2.8" />
            <rect x="14" y="18" width="36" height="34" rx="14" fill="#69db7c" stroke="#182b1c" strokeWidth="3" />
            <path d="M18 26 L29 30 M46 26 L35 30" stroke="#182b1c" strokeWidth="3" strokeLinecap="round" />
            {renderEyes(25, 39, 34, '#182b1c')}
            {renderMouth(32, 44, '#182b1c')}
            <polygon points="27,44 29,48 31,44" fill="#fff" />
          </g>
        )}

        {kind === 'badger' && (
          <g strokeLinejoin="round">
            <circle cx="17" cy="20" r="7" fill="#343a40" stroke="#14161b" strokeWidth="2.8" />
            <circle cx="47" cy="20" r="7" fill="#343a40" stroke="#14161b" strokeWidth="2.8" />
            <ellipse cx="32" cy="36" rx="22" ry="19" fill="#f1f3f5" stroke="#14161b" strokeWidth="3" />
            <path d="M18 20 Q23 32 23 50 Q14 44 13 33 Z" fill="#343a40" />
            <path d="M46 20 Q41 32 41 50 Q50 44 51 33 Z" fill="#343a40" />
            {renderEyes(23, 41, 32, '#fff')}
            <ellipse cx="32" cy="40" rx="5" ry="3.5" fill="#212529" />
            {renderMouth(32, 47, '#212529')}
          </g>
        )}

        {kind === 'fox' && (
          <g strokeLinejoin="round">
            <polygon points="10,10 28,22 14,34" fill="#ff922b" stroke="#2a1608" strokeWidth="2.8" />
            <polygon points="54,10 36,22 50,34" fill="#ff922b" stroke="#2a1608" strokeWidth="2.8" />
            <polygon points="15,15 24,22 17,28" fill="#fff4e6" />
            <polygon points="49,15 40,22 47,28" fill="#fff4e6" />
            <path d="M12 34 Q32 18 52 34 L32 56 Z" fill="#ff922b" stroke="#2a1608" strokeWidth="3" />
            <path d="M15 36 Q24 41 32 54 Q40 41 49 36 Q42 36 32 44 Q22 36 15 36 Z" fill="#fff4e6" />
            {renderEyes(24, 40, 33, '#2a1608')}
            <polygon points="28,43 36,43 32,48" fill="#2a1608" />
          </g>
        )}

        {kind === 'dragon' && (
          <g strokeLinejoin="round">
            <polygon points="16,20 12,8 26,18" fill="#ffd43b" stroke="#360909" strokeWidth="2.6" />
            <polygon points="48,20 52,8 38,18" fill="#ffd43b" stroke="#360909" strokeWidth="2.6" />
            <rect x="12" y="18" width="40" height="36" rx="14" fill="#fa5252" stroke="#360909" strokeWidth="3" />
            <path d="M18 27 L28 31 M46 27 L36 31" stroke="#360909" strokeWidth="3.2" strokeLinecap="round" />
            {renderEyes(24, 40, 35, '#ffe066')}
            {renderMouth(32, 46, '#360909')}
            {/* Tiny flame cheek puff when happy/brilliant */}
            {(isShocked || isHappy) && (
              <path d="M51 44 Q59 40 56 32 Q62 38 58 49 Z" fill="#ffd43b" stroke="#e8590c" strokeWidth="1.5" />
            )}
          </g>
        )}

        {kind === 'robot' && (
          <g strokeLinejoin="round">
            <line x1="32" y1="7" x2="32" y2="17" stroke="#102a38" strokeWidth="3" />
            <circle cx="32" cy="7" r="4" fill="#ffe066" stroke="#102a38" strokeWidth="2.4" />
            <rect x="12" y="17" width="40" height="36" rx="10" fill="#e6fcf5" stroke="#102a38" strokeWidth="3" />
            <rect x="18" y="24" width="28" height="17" rx="6" fill="#0b3445" stroke="#102a38" strokeWidth="2.4" />
            {isDefeated ? (
              renderEyes(25, 39, 32.5, '#ff6b6b')
            ) : (
              <g fill={mood === 'brilliant' ? '#ffe066' : '#38d9a9'}>
                <rect x="21" y="29" width="8" height={isShocked ? 9 : 6} rx="3" />
                <rect x="35" y="29" width="8" height={isShocked ? 9 : 6} rx="3" />
              </g>
            )}
            <rect x="24" y="45" width="16" height="4" rx="2" fill="#0b3445" />
          </g>
        )}

        {kind === 'owl' && (
          <g strokeLinejoin="round">
            <polygon points="14,18 22,26 14,28" fill="#845ef7" stroke="#1c1236" strokeWidth="2.6" />
            <polygon points="50,18 42,26 50,28" fill="#845ef7" stroke="#1c1236" strokeWidth="2.6" />
            <ellipse cx="32" cy="36" rx="21" ry="20" fill="#d0bfff" stroke="#1c1236" strokeWidth="3" />
            {/* Cute spectacles */}
            <circle cx="24" cy="33" r="9" fill="#fff" stroke="#ffd43b" strokeWidth="3" />
            <circle cx="40" cy="33" r="9" fill="#fff" stroke="#ffd43b" strokeWidth="3" />
            <line x1="33" y1="33" x2="31" y2="33" stroke="#ffd43b" strokeWidth="3" />
            {renderEyes(24, 40, 33, '#1c1236')}
            <polygon points="29,40 35,40 32,47" fill="#ff922b" stroke="#1c1236" strokeWidth="2.2" />
          </g>
        )}
      </svg>

      {isThinking && (
        <span className="absolute top-1 right-1 flex gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300 animate-bounce" />
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:120ms]" />
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300 animate-bounce [animation-delay:240ms]" />
        </span>
      )}
    </div>
  );
};
