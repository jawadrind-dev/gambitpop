import React from 'react';
import { PIECE_STYLES } from '../data/themes';
import type { PieceStyleId } from '../types/chess';

interface PieceProps {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
  styleId?: PieceStyleId;
  className?: string;
}

// Hand-crafted chunky toony Chess.com-neo inspired SVG pieces.
// Zero external dependencies, razor sharp at every DPI, bold outlines + playful highlights!
export const ChessPiece: React.FC<PieceProps> = ({
  type,
  color,
  styleId = 'toon',
  className = '',
}) => {
  const pal = PIECE_STYLES[styleId] || PIECE_STYLES.toon;
  const fill = color === 'w' ? pal.wFill : pal.bFill;
  const shade = color === 'w' ? pal.wShade : pal.bShade;
  const stroke = color === 'w' ? pal.wStroke : pal.bStroke;
  const hi = color === 'w' ? pal.wHighlight : pal.bHighlight;
  const eyeColor = color === 'w' ? '#23242a' : '#fff7e8';
  const blush = color === 'w' ? 'rgba(255,112,150,0.45)' : 'rgba(255,140,185,0.45)';
  const sw = 4.2;

  const renderCuteEyes = (cx: number, cy: number, spread = 8) =>
    pal.cuteEyes ? (
      <g>
        <circle cx={cx - spread} cy={cy} r={2.8} fill={eyeColor} />
        <circle cx={cx + spread} cy={cy} r={2.8} fill={eyeColor} />
        <circle cx={cx - spread + 0.8} cy={cy - 0.9} r={0.9} fill="#fff" />
        <circle cx={cx + spread + 0.8} cy={cy - 0.9} r={0.9} fill="#fff" />
        <ellipse cx={cx - spread - 4} cy={cy + 3.2} rx={2.5} ry={1.4} fill={blush} />
        <ellipse cx={cx + spread + 4} cy={cy + 3.2} rx={2.5} ry={1.4} fill={blush} />
      </g>
    ) : null;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'visible',
        filter: 'drop-shadow(0 3px 2px rgba(0,0,0,0.28))',
      }}
      aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}
    >
      {type === 'p' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Base */}
          <path
            d="M24 88 C24 76 32 71 38 69 L38 55 C32 54 29 50 32 45 C35 42 38 42 40 42 C34 38 32 29 37 22 C41 16 59 16 63 22 C68 29 66 38 60 42 C62 42 65 42 68 45 C71 50 68 54 62 55 L62 69 C68 71 76 76 76 88 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Right shade */}
          <path
            d="M54 20 C62 24 63 36 56 42 L61 45 C65 49 62 53 57 54 L58 69 C66 72 72 77 73 85 L52 85 L51 54 L50 20 Z"
            fill={shade}
            opacity="0.72"
          />
          {/* Base rim */}
          <rect x="20" y="81" width="60" height="10" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M52 83 H75 C77 83 78 89 75 89 H52 Z" fill={shade} opacity="0.6" />
          {/* Glossy shine */}
          <ellipse cx="43" cy="26" rx="4.5" ry="6.5" transform="rotate(-22 43 26)" fill={hi} opacity="0.82" />
          <path d="M32 76 Q39 71 45 71" stroke={hi} strokeWidth="3.5" fill="none" opacity="0.65" />
          {renderCuteEyes(50, 34, 6.2)}
        </g>
      )}

      {type === 'r' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Battlements & tower body */}
          <path
            d="M22 16 H34 V26 H44 V16 H56 V26 H66 V16 H78 V35 L68 43 L70 72 L78 80 V88 H22 V80 L30 72 L32 43 L22 35 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Shade */}
          <path
            d="M54 28 H67 V18 H76 V34 L66 42 L68 72 L75 79 V85 H52 V28 Z"
            fill={shade}
            opacity="0.68"
          />
          {/* Collar + base */}
          <rect x="25" y="34" width="50" height="9" rx="4" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x="19" y="80" width="62" height="11" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M33 44 H67" stroke={stroke} strokeWidth="2.8" opacity="0.4" />
          <rect x="33" y="51" width="6" height="16" rx="3" fill={hi} opacity="0.72" />
          {/* Little arched door */}
          <path
            d="M44 80 V69 A6 6 0 0 1 56 69 V80 Z"
            fill={stroke}
            opacity={pal.cuteEyes ? '0.18' : '0.26'}
          />
          {renderCuteEyes(50, 56, 8)}
        </g>
      )}

      {type === 'n' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Chunky heroic horse silhouette */}
          <path
            d="M24 88 V79 C24 73 30 69 36 66 C38 56 44 48 48 44 C41 44 33 50 28 53 C21 57 16 53 16 47 C16 41 21 35 28 29 L33 21 L36 12 L46 19 C57 19 68 25 73 37 C77 48 76 62 72 72 L78 80 V88 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Mane crest */}
          <path
            d="M46 19 C57 19 68 25 73 37 C77 48 76 62 72 72 L61 72 C66 58 66 43 58 31 C54 25 49 22 46 19 Z"
            fill={shade}
            opacity="0.82"
          />
          {/* Base rim */}
          <rect x="20" y="80" width="60" height="11" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Inner ear */}
          <path d="M36 16 L40 24 L33 23 Z" fill={shade} />
          {/* Cheek / snout detail */}
          <path d="M22 45 C22 43 24 42 26 43" stroke={stroke} strokeWidth="3.2" fill="none" />
          <path d="M49 44 C56 38 61 45 55 56" stroke={stroke} strokeWidth="3.2" fill="none" opacity="0.55" />
          {/* Bold Eye */}
          <circle cx="38" cy="31" r={pal.cuteEyes ? 4.4 : 3.7} fill={eyeColor} />
          <circle cx="39.3" cy="29.6" r="1.4" fill={color === 'w' ? '#fff' : '#23242a'} />
          {/* Glossy highlight */}
          <path d="M47 24 Q55 26 60 35" stroke={hi} strokeWidth="4" fill="none" opacity="0.65" />
        </g>
      )}

      {type === 'b' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Mitre top finial */}
          <circle cx="50" cy="14" r="6" fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Body */}
          <path
            d="M50 20 C67 28 73 45 64 59 C61 64 60 68 62 72 C70 74 75 78 75 84 L25 84 C25 78 30 74 38 72 C40 68 39 64 36 59 C27 45 33 28 50 20 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Right shade */}
          <path
            d="M50 22 C65 30 70 46 61 58 C58 63 58 68 60 72 H51 V22 Z"
            fill={shade}
            opacity="0.72"
          />
          {/* Classic diagonal slash */}
          <path d="M51 35 L62 46" stroke={stroke} strokeWidth="4.4" fill="none" />
          {/* Small collar */}
          <path d="M35 62 Q50 67 65 62" stroke={stroke} strokeWidth="4" fill="none" />
          {/* Ribbon base */}
          <rect x="20" y="80" width="60" height="11" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Gloss */}
          <path d="M39 36 C36 42 36 48 39 54" stroke={hi} strokeWidth="4.2" fill="none" opacity="0.72" />
          {renderCuteEyes(50, 46, 7)}
        </g>
      )}

      {type === 'q' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Crown skirt */}
          <path
            d="M24 78 L14 34 L34 49 L38 22 L50 45 L62 22 L66 49 L86 34 L76 78 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Shade */}
          <path
            d="M50 46 L62 25 L66 50 L83 36 L73 75 H50 Z"
            fill={shade}
            opacity="0.68"
          />
          {/* Crown jewel pearls */}
          <circle cx="14" cy="30" r="6" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx="38" cy="18" r="6.5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx="62" cy="18" r="6.5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx="86" cy="30" r="6" fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Accent gold gem inside band */}
          <rect x="22" y="72" width="56" height="10" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x="19" y="80" width="62" height="11" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx="50" cy="77" r="4" fill="#ffd43b" stroke={stroke} strokeWidth="2.4" />
          {/* Gloss */}
          <path d="M26 49 L31 66" stroke={hi} strokeWidth="4" fill="none" opacity="0.68" />
          {renderCuteEyes(50, 58, 9)}
        </g>
      )}

      {type === 'k' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Bold crown cross */}
          <path
            d="M46 8 H54 V16 H63 V24 H54 V32 H46 V24 H37 V16 H46 Z"
            fill={color === 'w' ? '#ffd43b' : '#b197fc'}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Chunky rounded shoulders */}
          <path
            d="M50 32 C68 25 84 36 81 55 C79 65 73 72 70 77 L30 77 C27 72 21 65 19 55 C16 36 32 25 50 32 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {/* Shade */}
          <path
            d="M50 33 C67 27 81 37 78 54 C76 64 71 71 68 75 H50 Z"
            fill={shade}
            opacity="0.72"
          />
          {/* Center ridge */}
          <path d="M50 32 V73" stroke={stroke} strokeWidth="3.2" opacity="0.38" />
          {/* Crown collar & base */}
          <rect x="23" y="72" width="54" height="10" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x="19" y="80" width="62" height="11" rx="5" fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Gloss */}
          <path d="M30 42 C24 47 24 55 29 63" stroke={hi} strokeWidth="4.4" fill="none" opacity="0.72" />
          {renderCuteEyes(50, 53, 11)}
        </g>
      )}
    </svg>
  );
};
