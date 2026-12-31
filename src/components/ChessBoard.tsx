import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ARROW_COLORS, BOARD_THEMES, HIGHLIGHT_COLORS } from '../data/themes';
import { sound } from '../audio/sound';
import type {
  ArrowColor,
  BoardArrow,
  BoardThemeId,
  MoveClassification,
  PieceStyleId,
  SquareHighlight,
} from '../types/chess';
import { ChessPiece } from './ChessPieces';
import { BADGE_META } from './BadgeIcon';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface ChessBoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  themeId?: BoardThemeId;
  pieceStyle?: PieceStyleId;
  showCoordinates?: boolean;
  showLegalDots?: boolean;
  interactive?: boolean;
  playerColor?: 'w' | 'b' | 'both';
  allowPremoves?: boolean;
  autoQueen?: boolean;
  lastMove?: { from: string; to: string } | null;
  moveBadge?: { square: string; type: MoveClassification } | null;
  arrows?: BoardArrow[];
  highlights?: SquareHighlight[];
  premove?: { from: string; to: string } | null;
  arrowDrawMode?: boolean;
  arrowDrawColor?: ArrowColor;
  visibilityMode?: 'normal' | 'dim' | 'blind';
  editFx?: boolean;
  editStamp?: { text: string; color: string; key: number } | null;
  floatingEmote?: { emoji: string; key: number } | null;
  shakeKey?: number;
  maxWidth?: number;
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => boolean | void;
  onPremove?: (from: string, to: string) => void;
  onSquareClick?: (square: string) => void;
  onUserArrowsChange?: (arrows: BoardArrow[]) => void;
  userArrowsControlled?: BoardArrow[];
}

interface BurstParticle {
  id: number;
  square: string;
  color: string;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  themeId = 'tournament',
  pieceStyle = 'toon',
  showCoordinates = true,
  showLegalDots = true,
  interactive = true,
  playerColor = 'both',
  allowPremoves = false,
  autoQueen = true,
  lastMove = null,
  moveBadge = null,
  arrows = [],
  highlights = [],
  premove = null,
  arrowDrawMode = false,
  arrowDrawColor = 'cyan',
  visibilityMode = 'normal',
  editFx = true,
  editStamp = null,
  floatingEmote = null,
  shakeKey = 0,
  maxWidth,
  onMove,
  onPremove,
  onSquareClick,
  onUserArrowsChange,
  userArrowsControlled,
}) => {
  const theme = BOARD_THEMES[themeId] || BOARD_THEMES.tournament;
  const boardRef = useRef<HTMLDivElement | null>(null);

  const { game, fenGrid } = useMemo(() => {
    const grid = new Map<string, { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b' }>();
    const placement = fen.split(' ')[0] || '';
    const rows = placement.split('/');
    if (rows.length === 8) {
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') c += ch.charCodeAt(0) - 48;
          else {
            const lower = ch.toLowerCase();
            if ('pnbrqk'.includes(lower) && c < 8) {
              grid.set(FILES[c] + RANKS[r], {
                type: lower as 'p' | 'n' | 'b' | 'r' | 'q' | 'k',
                color: ch === lower ? 'b' : 'w',
              });
            }
            c++;
          }
        }
      }
    }
    try {
      return { game: new Chess(fen), fenGrid: grid };
    } catch {
      return { game: null, fenGrid: grid };
    }
  }, [fen]);

  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [userArrowsInternal, setUserArrowsInternal] = useState<BoardArrow[]>([]);
  const [userHighlights, setUserHighlights] = useState<SquareHighlight[]>([]);
  const [dragging, setDragging] = useState<{
    from: string;
    piece: { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b' };
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const [arrowDrag, setArrowDrag] = useState<{
    from: string;
    to: string;
    color: ArrowColor;
  } | null>(null);
  const arrowDragRef = useRef<{ from: string; to: string; color: ArrowColor } | null>(null);
  const [promoPending, setPromoPending] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const [shockwaves, setShockwaves] = useState<Array<{ id: number; square: string; color: string }>>([]);
  const [dropRings, setDropRings] = useState<Array<{ id: number; square: string }>>([]);
  const [flash, setFlash] = useState<{ id: number; color: string } | null>(null);
  const [autoStamp, setAutoStamp] = useState<{ id: number; text: string; color: string } | null>(null);
  const [punchKey, setPunchKey] = useState(0);
  const [hardShakeKey, setHardShakeKey] = useState(0);
  const [popSq, setPopSq] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const userArrows = userArrowsControlled ?? userArrowsInternal;
  const setUserArrows = (next: BoardArrow[]) => {
    if (userArrowsControlled === undefined) setUserArrowsInternal(next);
    onUserArrowsChange?.(next);
  };

  // Clear selection/user drawings when FEN changes significantly (new move)
  useEffect(() => {
    setSelectedSq(null);
    setPromoPending(null);
    if (lastMove) {
      setPopSq(lastMove.to);
      if (editFx) {
        const rid = Date.now() + Math.random();
        setDropRings((prev) => [...prev.slice(-3), { id: rid, square: lastMove.to }]);
        setTimeout(() => setDropRings((prev) => prev.filter((r) => r.id !== rid)), 460);
      }
      const t = setTimeout(() => setPopSq(null), 240);
      return () => clearTimeout(t);
    }
  }, [fen, lastMove, editFx]);

  useEffect(() => {
    if (shakeKey > 0 && editFx) {
      setShaking(true);
      const t = setTimeout(() => setShaking(false), 300);
      return () => clearTimeout(t);
    }
  }, [shakeKey, editFx]);

  // Viral Chess-Edit impulse on Checkmate / Brilliant / Great / Blunder!
  useEffect(() => {
    if (!editFx || !game) return;
    if (game.isCheckmate()) {
      const id = Date.now();
      setHardShakeKey(id);
      setFlash({ id, color: 'rgba(255, 212, 59, 0.55)' });
      setAutoStamp({ id, text: 'CHECKMATE!', color: '#ffd43b' });
      setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), 480);
      setTimeout(() => setAutoStamp((s) => (s?.id === id ? null : s)), 1050);
    }
  }, [fen, editFx, game]);

  useEffect(() => {
    if (!moveBadge) return;
    if (moveBadge.type === 'brilliant') {
      const id = Date.now() + Math.random();
      setBursts((prev) => [...prev, { id, square: moveBadge.square, color: '#26c6da' }]);
      if (editFx) {
        setShockwaves((prev) => [...prev, { id, square: moveBadge.square, color: '#26c6da' }]);
        setFlash({ id, color: 'rgba(38, 198, 218, 0.42)' });
        setAutoStamp({ id, text: 'BRILLIANT!!', color: '#38effc' });
        setPunchKey(id);
        setTimeout(() => setShockwaves((prev) => prev.filter((s) => s.id !== id)), 720);
        setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), 420);
        setTimeout(() => setAutoStamp((s) => (s?.id === id ? null : s)), 980);
      }
      const t = setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 760);
      return () => clearTimeout(t);
    }
    if (editFx && moveBadge.type === 'great') {
      const id = Date.now() + Math.random();
      setShockwaves((prev) => [...prev, { id, square: moveBadge.square, color: '#4ba3ff' }]);
      setFlash({ id, color: 'rgba(75, 163, 255, 0.28)' });
      setPunchKey(id);
      setTimeout(() => setShockwaves((prev) => prev.filter((s) => s.id !== id)), 650);
      setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), 360);
    } else if (editFx && moveBadge.type === 'blunder') {
      const id = Date.now() + Math.random();
      setFlash({ id, color: 'rgba(240, 75, 75, 0.34)' });
      setShaking(true);
      setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), 360);
      setTimeout(() => setShaking(false), 300);
    }
  }, [moveBadge, editFx]);

  const legalTargets = useMemo(() => {
    if (!selectedSq || !showLegalDots || !game) return new Map<string, boolean>();
    const map = new Map<string, boolean>();
    try {
      const ms = game.moves({ square: selectedSq as Square, verbose: true });
      for (const m of ms) map.set(m.to, Boolean(m.captured));
    } catch {
      // ignore
    }
    return map;
  }, [game, selectedSq, showLegalDots]);

  const checkedKingSq = useMemo(() => {
    if (!game || !game.inCheck()) return null;
    const turn = game.turn();
    const b = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = b[r][c];
        if (cell && cell.type === 'k' && cell.color === turn) {
          return FILES[c] + RANKS[r];
        }
      }
    }
    return null;
  }, [game]);

  const orderedFiles = orientation === 'w' ? FILES : [...FILES].reverse();
  const orderedRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();

  const sqCenterPct = (sq: string): { x: number; y: number } => {
    const f = orderedFiles.indexOf(sq[0]);
    const r = orderedRanks.indexOf(sq[1]);
    return { x: (f + 0.5) * 12.5, y: (r + 0.5) * 12.5 };
  };

  const getSquareFromClient = (clientX: number, clientY: number): string | null => {
    if (!boardRef.current) return null;
    const rect = boardRef.current.getBoundingClientRect();
    const rx = (clientX - rect.left) / rect.width;
    const ry = (clientY - rect.top) / rect.height;
    if (rx < 0 || rx >= 1 || ry < 0 || ry >= 1) return null;
    const fi = Math.min(7, Math.max(0, Math.floor(rx * 8)));
    const ri = Math.min(7, Math.max(0, Math.floor(ry * 8)));
    return orderedFiles[fi] + orderedRanks[ri];
  };

  const isMyTurn = (color: 'w' | 'b') =>
    Boolean(game) && (playerColor === 'both' || (playerColor === color && game!.turn() === color));

  const attemptMove = (from: string, to: string) => {
    if (from === to || !game) return false;
    const piece = game.get(from as Square);
    if (!piece) return false;

    // Premove flow when waiting for bot
    if (playerColor !== 'both' && piece.color === playerColor && game.turn() !== playerColor) {
      if (allowPremoves && onPremove) {
        onPremove(from, to);
        sound.premove();
        setSelectedSq(null);
        return true;
      }
      return false;
    }

    if (!isMyTurn(piece.color)) return false;

    const legal = game.moves({ square: from as Square, verbose: true });
    const match = legal.filter((m) => m.to === to);
    if (match.length === 0) return false;

    const isPromo = match.some((m) => m.promotion);
    if (isPromo && !autoQueen) {
      setPromoPending({ from, to, color: piece.color });
      setSelectedSq(null);
      return true;
    }

    const promo = isPromo ? 'q' : undefined;
    const targetPiece = game.get(to as Square);
    const res = onMove?.(from, to, promo);
    if (res !== false) {
      setUserArrows([]);
      setUserHighlights([]);
      if (targetPiece) {
        const id = Date.now() + Math.random();
        setBursts((prev) => [...prev, { id, square: to, color: '#ffd43b' }]);
        setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 520);
      }
    }
    setSelectedSq(null);
    return res !== false;
  };

  const colorFromModifiers = (e: React.MouseEvent | React.PointerEvent): ArrowColor => {
    if (e.shiftKey) return 'red';
    if (e.altKey) return 'cyan';
    if (e.ctrlKey || e.metaKey) return 'amber';
    return arrowDrawMode ? arrowDrawColor : 'green';
  };

  const handlePointerDown = (e: React.PointerEvent, sq: string) => {
    // Clear previous right-click drawings on left interaction if not arrow mode
    if (e.button === 2 || (arrowDrawMode && e.button === 0)) {
      e.preventDefault();
      const c = colorFromModifiers(e);
      const drag = { from: sq, to: sq, color: c };
      arrowDragRef.current = drag;
      setArrowDrag(drag);
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      return;
    }

    if (onSquareClick && !interactive) {
      onSquareClick(sq);
      return;
    }

    if (onSquareClick && arrowDrawMode) return;

    if (!interactive) return;

    if (e.button !== 0) return;

    // Clear drawings on normal click
    if (userArrows.length > 0 || userHighlights.length > 0) {
      setUserArrows([]);
      setUserHighlights([]);
    }

    const piece = fenGrid.get(sq);

    if (selectedSq && selectedSq !== sq) {
      const moved = attemptMove(selectedSq, sq);
      if (moved) return;
    }

    if (piece && (playerColor === 'both' || piece.color === playerColor)) {
      const rect = boardRef.current?.getBoundingClientRect();
      if (rect) {
        setSelectedSq(sq);
        setDragging({
          from: sq,
          piece,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          moved: false,
        });
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }
    } else {
      setSelectedSq(null);
      if (onSquareClick) onSquareClick(sq);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (arrowDragRef.current) {
      const sq = getSquareFromClient(e.clientX, e.clientY);
      if (sq && sq !== arrowDragRef.current.to) {
        const next = { ...arrowDragRef.current, to: sq };
        arrowDragRef.current = next;
        setArrowDrag(next);
      }
      return;
    }
    if (dragging && boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      const dist = Math.hypot(nx - dragging.x, ny - dragging.y);
      setDragging((prev) =>
        prev ? { ...prev, x: nx, y: ny, moved: prev.moved || dist > 4 } : null
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const activeArrow = arrowDragRef.current;
    if (activeArrow) {
      const endSq = getSquareFromClient(e.clientX, e.clientY) || activeArrow.to;
      if (endSq === activeArrow.from) {
        // Toggle square highlight
        setUserHighlights((prev) => {
          const exists = prev.find((h) => h.square === endSq);
          if (exists) return prev.filter((h) => h.square !== endSq);
          return [...prev, { square: endSq, color: activeArrow.color }];
        });
        sound.arrow();
      } else {
        // Toggle arrow
        const exists = userArrows.find(
          (a) => a.from === activeArrow.from && a.to === endSq
        );
        if (exists) {
          setUserArrows(
            userArrows.filter((a) => !(a.from === activeArrow.from && a.to === endSq))
          );
        } else {
          setUserArrows([
            ...userArrows,
            { from: activeArrow.from, to: endSq, color: activeArrow.color },
          ]);
        }
        sound.arrow();
      }
      arrowDragRef.current = null;
      setArrowDrag(null);
      return;
    }

    if (dragging) {
      const dropSq = getSquareFromClient(e.clientX, e.clientY);
      if (dropSq && dropSq !== dragging.from) {
        attemptMove(dragging.from, dropSq);
      } else if (!dragging.moved && onSquareClick) {
        onSquareClick(dragging.from);
      }
      setDragging(null);
    }
  };

  const allArrows = [
    ...arrows,
    ...userArrows,
    ...(arrowDrag && arrowDrag.from !== arrowDrag.to
      ? [{ from: arrowDrag.from, to: arrowDrag.to, color: arrowDrag.color }]
      : []),
  ];

  const allHighlightsMap = new Map<string, ArrowColor>();
  for (const h of highlights) allHighlightsMap.set(h.square, h.color);
  for (const h of userHighlights) allHighlightsMap.set(h.square, h.color);

  const renderArrow = (a: BoardArrow, idx: number) => {
    const p1 = sqCenterPct(a.from);
    const p2 = sqCenterPct(a.to);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;
    const strokeCol = ARROW_COLORS[a.color] || ARROW_COLORS.green;
    const markerId = `gp-ah-${a.color}-${idx}`;

    // Check if knight L-move for curved elbow arrow!
    const f1 = FILES.indexOf(a.from[0]), r1 = RANKS.indexOf(a.from[1]);
    const f2 = FILES.indexOf(a.to[0]), r2 = RANKS.indexOf(a.to[1]);
    const isKnight =
      (Math.abs(f1 - f2) === 1 && Math.abs(r1 - r2) === 2) ||
      (Math.abs(f1 - f2) === 2 && Math.abs(r1 - r2) === 1);

    let dPath = '';
    if (isKnight) {
      const midX = Math.abs(f1 - f2) === 2 ? p2.x : p1.x;
      const midY = Math.abs(f1 - f2) === 2 ? p1.y : p2.y;
      const ex = p2.x - Math.sign(p2.x - midX) * 3.1;
      const ey = p2.y - Math.sign(p2.y - midY) * 3.1;
      dPath = `M ${p1.x} ${p1.y} L ${midX} ${midY} L ${ex} ${ey}`;
    } else {
      const ux = dx / len;
      const uy = dy / len;
      const sx = p1.x + ux * 2.2;
      const sy = p1.y + uy * 2.2;
      const ex = p2.x - ux * 3.7;
      const ey = p2.y - uy * 3.7;
      dPath = `M ${sx} ${sy} L ${ex} ${ey}`;
    }

    return (
      <g key={`${a.from}-${a.to}-${idx}`}>
        <defs>
          <marker
            id={markerId}
            markerWidth="4.2"
            markerHeight="4.2"
            refX="1.9"
            refY="2.1"
            orient="auto"
          >
            <polygon points="0 0, 4.2 2.1, 0 4.2" fill={strokeCol} />
          </marker>
        </defs>
        <path
          d={dPath}
          stroke={strokeCol}
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          markerEnd={`url(#${markerId})`}
        />
      </g>
    );
  };

  const badgeMeta = moveBadge ? BADGE_META[moveBadge.type] : null;
  const badgePos = moveBadge ? sqCenterPct(moveBadge.square) : null;

  const activeStamp = editStamp
    ? { id: editStamp.key, text: editStamp.text, color: editStamp.color }
    : autoStamp;

  const animClass = hardShakeKey
    ? 'anim-edit-shake-hard'
    : shaking
    ? 'anim-shake'
    : punchKey
    ? 'anim-edit-punch'
    : '';

  return (
    <div
      key={hardShakeKey ? `hs-${hardShakeKey}` : punchKey ? `pk-${punchKey}` : 'base'}
      className={`board-frame no-select aspect-square w-full ${animClass}`}
      style={{
        maxWidth: maxWidth ?? 560,
        borderColor: theme.frameAccent,
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={boardRef}
        className="relative grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[12px] touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setDragging(null);
          arrowDragRef.current = null;
          setArrowDrag(null);
        }}
      >
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, fIdx) => {
            const sq = file + rank;
            const origFileIdx = FILES.indexOf(file);
            const origRankNum = parseInt(rank, 10);
            const isLight = (origFileIdx + origRankNum) % 2 === 0;
            const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isSelected = selectedSq === sq;
            const isPremoveSq = premove && (premove.from === sq || premove.to === sq);
            const isCheckedKing = checkedKingSq === sq;
            const hlColor = allHighlightsMap.get(sq);
            const legalCap = legalTargets.get(sq);
            const hasLegal = legalTargets.has(sq);
            const piece = fenGrid.get(sq);
            const isDraggedFrom = dragging?.moved && dragging.from === sq;

            let bg = isLight ? theme.light : theme.dark;
            if (isLast) bg = isLight ? theme.lastLight : theme.lastDark;
            if (isSelected) bg = theme.selected;

            return (
              <div
                key={sq}
                data-square={sq}
                className="relative flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: bg }}
                onPointerDown={(e) => handlePointerDown(e, sq)}
              >
                {/* Premove highlight */}
                {isPremoveSq && (
                  <div className="absolute inset-0 bg-rose-500/45 border-2 border-rose-300/70" />
                )}

                {/* User / hint highlight */}
                {hlColor && (
                  <div
                    className="absolute inset-0"
                    style={{ background: HIGHLIGHT_COLORS[hlColor] }}
                  />
                )}

                {/* Check glow */}
                {isCheckedKing && (
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,40,40,0.92) 0%, rgba(255,40,40,0.48) 54%, transparent 78%)',
                    }}
                  />
                )}

                {/* Legal move dot / capture ring */}
                {hasLegal && !legalCap && (
                  <span className="pointer-events-none absolute h-[28%] w-[28%] rounded-full bg-black/22" />
                )}
                {hasLegal && legalCap && (
                  <span className="pointer-events-none absolute inset-[6%] rounded-full border-[5px] border-black/24" />
                )}

                {/* Coordinates */}
                {showCoordinates && fIdx === 0 && (
                  <span
                    className="pointer-events-none absolute top-[8%] left-[10%] font-display font-bold leading-none text-[10px] sm:text-[11px]"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {rank}
                  </span>
                )}
                {showCoordinates && rIdx === 7 && (
                  <span
                    className="pointer-events-none absolute bottom-[6%] right-[10%] font-display font-bold leading-none text-[10px] sm:text-[11px]"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {file}
                  </span>
                )}

                {/* Piece */}
                {piece && !isDraggedFrom && visibilityMode !== 'blind' && (
                  <div
                    className={`pointer-events-none h-[89%] w-[89%] transition-opacity duration-200 ${
                      popSq === sq ? 'anim-pop' : ''
                    }`}
                    style={{ opacity: visibilityMode === 'dim' ? 0.22 : 1 }}
                  >
                    <ChessPiece type={piece.type} color={piece.color} styleId={pieceStyle} />
                  </div>
                )}

                {/* Drop ripple ring */}
                {dropRings
                  .filter((r) => r.square === sq)
                  .map((r) => (
                    <span
                      key={r.id}
                      className="pointer-events-none absolute inset-[10%] rounded-full border-[3px] border-white/75"
                      style={{ animation: 'gp-drop-ring 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
                    />
                  ))}

                {/* Capture / Brilliant particle burst */}
                {bursts
                  .filter((b) => b.square === sq)
                  .map((b) => (
                    <div key={b.id} className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                      {Array.from({ length: 12 }).map((_, i) => {
                        const ang = (Math.PI * 2 * i) / 12;
                        const dist = i % 2 === 0 ? 46 : 30;
                        const tx = `${Math.cos(ang) * dist}px`;
                        const ty = `${Math.sin(ang) * dist}px`;
                        return (
                          <span
                            key={i}
                            className="absolute h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: i % 3 === 0 ? b.color : i % 3 === 1 ? '#ffffff' : '#ffd43b',
                              boxShadow: `0 0 8px ${b.color}`,
                              ['--tx' as string]: tx,
                              ['--ty' as string]: ty,
                              animation: 'gp-particle 580ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
              </div>
            );
          })
        )}

        {/* SVG Arrows overlay */}
        {allArrows.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full z-20"
          >
            {allArrows.map((a, i) => renderArrow(a, i))}
          </svg>
        )}

        {/* Move Classification Badge (!!, !, ?, ??, ★) */}
        {badgeMeta && badgePos && (
          <div
            className="pointer-events-none absolute z-30 flex items-center justify-center rounded-full font-display font-extrabold border-2 shadow-lg anim-badge-pop"
            style={{
              left: `calc(${Math.min(93, badgePos.x + 4.3)}%)`,
              top: `calc(${Math.max(7, badgePos.y - 4.3)}%)`,
              transform: 'translate(-50%, -50%)',
              width: 28,
              height: 28,
              fontSize: badgeMeta.symbol.length > 1 ? 11 : 13,
              backgroundColor: badgeMeta.bg,
              color: badgeMeta.fg,
              borderColor: badgeMeta.border,
            }}
          >
            {badgeMeta.symbol}
          </div>
        )}

        {/* Dragged ghost piece */}
        {dragging && dragging.moved && visibilityMode !== 'blind' && (
          <div
            className="pointer-events-none absolute z-40"
            style={{
              left: dragging.x,
              top: dragging.y,
              width: '13.5%',
              height: '13.5%',
              transform: 'translate(-50%, -56%) scale(1.12)',
            }}
          >
            <ChessPiece type={dragging.piece.type} color={dragging.piece.color} styleId={pieceStyle} />
          </div>
        )}

        {/* Edit Shockwave Rings */}
        {shockwaves.map((sw) => {
          const p = sqCenterPct(sw.square);
          return (
            <div
              key={sw.id}
              className="pointer-events-none absolute z-30 rounded-full border-solid"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: '18%',
                height: '18%',
                borderColor: sw.color,
                boxShadow: `0 0 22px ${sw.color}`,
                animation: 'gp-shockwave 660ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
              }}
            />
          );
        })}

        {/* Dramatic Edit Screen Flash */}
        {flash && (
          <div
            key={flash.id}
            className="pointer-events-none absolute inset-0 z-30"
            style={{
              background: `radial-gradient(circle, ${flash.color} 0%, transparent 72%)`,
              animation: 'gp-edit-flash 420ms ease-out forwards',
            }}
          />
        )}

        {/* Kinetic Edit Impact Stamp (BRILLIANT!! / CHECKMATE!) */}
        {activeStamp && (
          <div
            key={activeStamp.id}
            className="pointer-events-none absolute left-1/2 top-1/2 z-40 font-display font-extrabold text-3xl sm:text-5xl whitespace-nowrap uppercase anim-edit-stamp select-none"
            style={{
              color: activeStamp.color,
              WebkitTextStroke: '3px #0e1116',
              textShadow: `0 6px 0 #0e1116, 0 0 28px ${activeStamp.color}`,
            }}
          >
            {activeStamp.text}
          </div>
        )}

        {/* Floating Live Multiplayer Emote */}
        {floatingEmote && (
          <div
            key={floatingEmote.key}
            className="pointer-events-none absolute left-1/2 top-[38%] z-40 text-6xl drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)] anim-emote-float"
          >
            {floatingEmote.emoji}
          </div>
        )}

        {/* Promotion modal */}
        {promoPending && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <div className="toon-card p-3 flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((pt) => (
                <button
                  key={pt}
                  className="toon-btn toon-btn-surface h-16 w-16 p-1.5"
                  onClick={() => {
                    onMove?.(promoPending.from, promoPending.to, pt);
                    setPromoPending(null);
                  }}
                >
                  <ChessPiece type={pt} color={promoPending.color} styleId={pieceStyle} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
