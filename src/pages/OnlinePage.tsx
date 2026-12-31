import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Check,
  Copy,
  Flag,
  Handshake,
  LineChart,
  Link2,
  Loader2,
  MessageCircle,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { TIME_CONTROLS } from '../data/themes';
import { sound } from '../audio/sound';
import {
  getInviteUrl,
  normalizeRoomCode,
  P2PRoom,
  type ConnectionState,
  type NetMessage,
  type NetTransport,
} from '../network/p2p';
import { ChessBoard } from '../components/ChessBoard';
import { MoveList, type MoveEntry } from '../components/MoveList';
import { EvalBar } from '../components/EvalBar';
import { quickEval } from '../engine/engine';
import type { ColorSide, GameRecord, PendingReviewLaunch, UserStats } from '../types/chess';

const EMOJI_CHOICES = ['🔥', '😱', '👏', '🧠', '😂', '⚡', 'GG!'];
const AVATAR_EMOJIS = ['😎', '🦊', '🐉', '🦉', '🤖', '⚡', '👑', '🔥'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface OnlinePageProps {
  stats: UserStats;
  initialRoomCode?: string | null;
  onConsumeRoomCode: () => void;
  onRecordGame: (g: GameRecord) => void;
  onLaunchReview: (cfg: PendingReviewLaunch) => void;
  onCelebrate: (msg?: string) => void;
}

export const OnlinePage: React.FC<OnlinePageProps> = ({
  stats,
  initialRoomCode,
  onConsumeRoomCode,
  onRecordGame,
  onLaunchReview,
  onCelebrate,
}) => {
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('gambitpop_name') || 'Player';
    } catch {
      return 'Player';
    }
  });
  const [myEmoji, setMyEmoji] = useState('😎');
  const [joinInput, setJoinInput] = useState('');
  const [timeControlId, setTimeControlId] = useState('blitz-3-2');
  const [hostColorChoice, setHostColorChoice] = useState<'w' | 'b' | 'random'>('random');

  const [connState, setConnState] = useState<ConnectionState>('idle');
  const [statusMsg, setStatusMsg] = useState(
    'Zero accounts. Zero database. Play friends directly browser-to-browser via WebRTC or open two tabs!'
  );
  const [transport, setTransport] = useState<NetTransport>('none');
  const [roomCode, setRoomCode] = useState('');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [oppName, setOppName] = useState('Friend');
  const [oppEmoji, setOppEmoji] = useState('🦊');
  const [myColor, setMyColor] = useState<ColorSide>('w');
  const [flipped, setFlipped] = useState(false);

  const gameRef = useRef(new Chess());
  const roomRef = useRef<P2PRoom | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [viewPly, setViewPly] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [whiteTime, setWhiteTime] = useState(180);
  const [blackTime, setBlackTime] = useState(180);
  const [activeTcId, setActiveTcId] = useState('blitz-3-2');
  const [gameOver, setGameOver] = useState<{ result: 'win' | 'loss' | 'draw'; reason: string } | null>(null);
  const [drawOfferedByOpp, setDrawOfferedByOpp] = useState(false);
  const [drawSent, setDrawSent] = useState(false);
  const [rematchByOpp, setRematchByOpp] = useState(false);
  const [rematchSent, setRematchSent] = useState(false);
  const [showEval, setShowEval] = useState(false);

  const [floatingEmote, setFloatingEmote] = useState<{ emoji: string; key: number } | null>(null);
  const [editStamp, setEditStamp] = useState<{ text: string; color: string; key: number } | null>(null);
  const [chatLog, setChatLog] = useState<Array<{ sender: string; text: string; me: boolean }>>([]);
  const [chatInput, setChatInput] = useState('');
  const savedRef = useRef(false);
  const seqRef = useRef(0);

  const activeTc = TIME_CONTROLS.find((t) => t.id === activeTcId) || TIME_CONTROLS[4];

  const resetBoardForMatch = useCallback((tcId: string, assignedColor: ColorSide) => {
    const tc = TIME_CONTROLS.find((t) => t.id === tcId) || TIME_CONTROLS[4];
    gameRef.current = new Chess();
    setFen(gameRef.current.fen());
    setMoves([]);
    setViewPly(0);
    setLastMove(null);
    setPremove(null);
    setActiveTcId(tcId);
    setWhiteTime(tc.initialSec);
    setBlackTime(tc.initialSec);
    setMyColor(assignedColor);
    setFlipped(assignedColor === 'b');
    setGameOver(null);
    setDrawOfferedByOpp(false);
    setDrawSent(false);
    setRematchByOpp(false);
    setRematchSent(false);
    savedRef.current = false;
    seqRef.current = 0;
  }, []);

  const triggerStamp = (text: string, color: string) => {
    if (!stats.settings.editFx) return;
    const key = Date.now() + Math.random();
    setEditStamp({ text, color, key });
    setTimeout(() => setEditStamp((s) => (s?.key === key ? null : s)), 1050);
  };

  const finishMatch = useCallback(
    (result: 'win' | 'loss' | 'draw', reason: string) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setGameOver({ result, reason });
      setPremove(null);
      if (reason === 'Checkmate') sound.checkmate();
      else if (result === 'win') sound.victory();
      else if (result === 'loss') sound.defeat();
      else sound.pop();

      if (result === 'win') {
        onCelebrate(`VICTORY vs ${oppName}! +60 XP`);
      }

      onRecordGame({
        id: `p2p-${Date.now()}`,
        date: new Date().toISOString(),
        botName: `${oppName} (P2P)`,
        playerColor: myColor,
        timeControlLabel: activeTc.label,
        result,
        reason,
        pgn: gameRef.current.pgn(),
        movesCount: Math.ceil(gameRef.current.history().length / 2),
      });
    },
    [activeTc.label, myColor, onCelebrate, onRecordGame, oppName]
  );

  const checkEnd = useCallback(
    (g: Chess) => {
      if (g.isCheckmate()) {
        const winner = g.turn() === 'w' ? 'b' : 'w';
        finishMatch(winner === myColor ? 'win' : 'loss', 'Checkmate');
        return true;
      }
      if (g.isStalemate()) {
        finishMatch('draw', 'Stalemate');
        return true;
      }
      if (g.isInsufficientMaterial()) {
        finishMatch('draw', 'Insufficient material');
        return true;
      }
      if (g.isThreefoldRepetition()) {
        finishMatch('draw', 'Threefold repetition');
        return true;
      }
      if (g.isDraw()) {
        finishMatch('draw', '50-move draw');
        return true;
      }
      return false;
    },
    [finishMatch, myColor]
  );

  const handleNetMessage = useCallback(
    (msg: NetMessage) => {
      if (msg.type === 'hello') {
        setOppName(msg.name || 'Friend');
        setOppEmoji(msg.emoji || '🦊');
        return;
      }
      if (msg.type === 'config') {
        const guestColor: ColorSide = msg.hostColor === 'w' ? 'b' : 'w';
        resetBoardForMatch(msg.timeControlId, guestColor);
        sound.joined();
        triggerStamp('FIGHT!', '#81b64c');
        return;
      }
      if (msg.type === 'move') {
        const g = gameRef.current;
        try {
          const mv = g.move({
            from: msg.from as Square,
            to: msg.to as Square,
            promotion: msg.promo || 'q',
          });
          if (!mv) return;
          const ply = g.history().length;
          setFen(g.fen());
          setMoves((prev) => [...prev, { san: mv.san, ply }]);
          setViewPly(ply);
          setLastMove({ from: mv.from, to: mv.to });
          setWhiteTime(msg.whiteTime);
          setBlackTime(msg.blackTime);
          setDrawOfferedByOpp(false);
          setDrawSent(false);
          if (g.inCheck()) {
            sound.check();
            if (!g.isCheckmate()) triggerStamp('CHECK!', '#ff6b6b');
          } else if (mv.captured) sound.capture();
          else if (mv.flags.includes('k') || mv.flags.includes('q')) sound.castle();
          else if (mv.promotion) sound.promote();
          else sound.move(true);
          checkEnd(g);
        } catch {
          // ignore malformed move
        }
        return;
      }
      if (msg.type === 'resign') {
        finishMatch('win', 'Opponent resigned');
        return;
      }
      if (msg.type === 'draw-offer') {
        setDrawOfferedByOpp(true);
        sound.pop();
        return;
      }
      if (msg.type === 'draw-accept') {
        finishMatch('draw', 'Agreed draw');
        return;
      }
      if (msg.type === 'draw-decline') {
        setDrawSent(false);
        return;
      }
      if (msg.type === 'rematch-request') {
        setRematchByOpp(true);
        sound.pop();
        return;
      }
      if (msg.type === 'rematch-accept') {
        const isHost = roomRef.current?.isHost;
        resetBoardForMatch(
          activeTcId,
          isHost ? msg.nextHostColor : msg.nextHostColor === 'w' ? 'b' : 'w'
        );
        sound.joined();
        triggerStamp('REMATCH!', '#26c6da');
        return;
      }
      if (msg.type === 'emote') {
        sound.emote();
        const key = Date.now() + Math.random();
        setFloatingEmote({ emoji: msg.emoji, key });
        setTimeout(() => setFloatingEmote((e) => (e?.key === key ? null : e)), 1550);
        return;
      }
      if (msg.type === 'chat') {
        sound.pop();
        setChatLog((prev) => [...prev.slice(-30), { sender: msg.sender, text: msg.text, me: false }]);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTcId, checkEnd, finishMatch, resetBoardForMatch, stats.settings.editFx]
  );

  // Save player name
  useEffect(() => {
    try {
      localStorage.setItem('gambitpop_name', playerName);
    } catch {
      // ignore
    }
  }, [playerName]);

  // Ref for latest message callback so P2PRoom never goes stale
  const msgHandlerRef = useRef(handleNetMessage);
  msgHandlerRef.current = handleNetMessage;

  const myNameRef = useRef(playerName);
  myNameRef.current = playerName;
  const myEmojiRef = useRef(myEmoji);
  myEmojiRef.current = myEmoji;
  const tcRef = useRef(timeControlId);
  tcRef.current = timeControlId;
  const hostColorChoiceRef = useRef(hostColorChoice);
  hostColorChoiceRef.current = hostColorChoice;

  const initRoomObject = useCallback(() => {
    roomRef.current?.destroy();
    const room = new P2PRoom({
      onState: (st, info) => {
        setConnState(st);
        if (info) setStatusMsg(info);
        if (st === 'connected') {
          sound.joined();
          room.send({ type: 'hello', name: myNameRef.current || 'Player', emoji: myEmojiRef.current });
          if (room.isHost) {
            const assigned: ColorSide =
              hostColorChoiceRef.current === 'random'
                ? Math.random() < 0.5
                  ? 'w'
                  : 'b'
                : hostColorChoiceRef.current;
            resetBoardForMatch(tcRef.current, assigned);
            room.send({ type: 'config', timeControlId: tcRef.current, hostColor: assigned });
            triggerStamp('GAME ON!', '#81b64c');
          }
        }
      },
      onTransport: (t) => setTransport(t),
      onMessage: (m) => msgHandlerRef.current(m),
      onLatency: (ms) => setLatencyMs(ms),
    });
    roomRef.current = room;
    return room;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetBoardForMatch]);

  const handleHost = useCallback(() => {
    sound.unlock();
    const room = initRoomObject();
    room.host();
    setRoomCode(room.roomCode);
    setChatLog([]);
  }, [initRoomObject]);

  const handleJoin = useCallback(
    (codeOverride?: string) => {
      sound.unlock();
      const target = normalizeRoomCode(codeOverride ?? joinInput);
      if (!target) return;
      setJoinInput(target);
      const room = initRoomObject();
      room.join(target);
      setRoomCode(target);
      setChatLog([]);
    },
    [initRoomObject, joinInput]
  );

  // Auto-join when opened via shareable invite link (#/online?room=XXXXX)
  useEffect(() => {
    if (initialRoomCode) {
      handleJoin(initialRoomCode);
      onConsumeRoomCode();
    }
    return () => {
      roomRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clocks when connected
  useEffect(() => {
    if (connState !== 'connected' || gameOver || activeTc.category === 'unlimited' || moves.length === 0) {
      return;
    }
    const id = window.setInterval(() => {
      const turn = gameRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((t) => {
          const next = t - 0.1;
          if (Math.ceil(t) !== Math.ceil(next) && next <= 10 && next > 0 && myColor === 'w') {
            sound.tick(next <= 5);
          }
          if (next <= 0) {
            finishMatch(myColor === 'w' ? 'loss' : 'win', 'Flagged (time out)');
            return 0;
          }
          return next;
        });
      } else {
        setBlackTime((t) => {
          const next = t - 0.1;
          if (Math.ceil(t) !== Math.ceil(next) && next <= 10 && next > 0 && myColor === 'b') {
            sound.tick(next <= 5);
          }
          if (next <= 0) {
            finishMatch(myColor === 'b' ? 'loss' : 'win', 'Flagged (time out)');
            return 0;
          }
          return next;
        });
      }
    }, 100);
    return () => clearInterval(id);
  }, [connState, gameOver, activeTc.category, moves.length, myColor, finishMatch]);

  const handleMyMove = useCallback(
    (from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') => {
      if (connState !== 'connected' || gameOver) return false;
      const g = gameRef.current;
      if (g.turn() !== myColor) return false;
      let mv;
      try {
        mv = g.move({ from: from as Square, to: to as Square, promotion: promo || 'q' });
      } catch {
        sound.illegal();
        return false;
      }
      if (!mv) {
        sound.illegal();
        return false;
      }

      const ply = g.history().length;
      const nextW = myColor === 'w' && ply > 1 ? whiteTime + activeTc.incrementSec : whiteTime;
      const nextB = myColor === 'b' && ply > 1 ? blackTime + activeTc.incrementSec : blackTime;
      setWhiteTime(nextW);
      setBlackTime(nextB);
      setFen(g.fen());
      setMoves((prev) => [...prev, { san: mv.san, ply }]);
      setViewPly(ply);
      setLastMove({ from: mv.from, to: mv.to });
      setPremove(null);
      setDrawOfferedByOpp(false);
      seqRef.current++;

      if (mv.promotion) sound.promote();
      else if (g.inCheck()) {
        sound.check();
        if (!g.isCheckmate()) triggerStamp('CHECK!', '#ff6b6b');
      } else if (mv.captured) sound.capture();
      else if (mv.flags.includes('k') || mv.flags.includes('q')) sound.castle();
      else sound.move(false);

      roomRef.current?.send({
        type: 'move',
        from: mv.from,
        to: mv.to,
        promo: mv.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        san: mv.san,
        whiteTime: nextW,
        blackTime: nextB,
        seq: seqRef.current,
      });

      checkEnd(g);
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [connState, gameOver, myColor, whiteTime, blackTime, activeTc.incrementSec, checkEnd]
  );

  // Execute queued premove automatically when opponent moves!
  useEffect(() => {
    if (premove && connState === 'connected' && !gameOver && gameRef.current.turn() === myColor) {
      const ok = handleMyMove(premove.from, premove.to, 'q');
      if (!ok) setPremove(null);
    }
  }, [fen, premove, connState, gameOver, myColor, handleMyMove]);

  const sendEmote = (emoji: string) => {
    roomRef.current?.send({ type: 'emote', emoji });
    sound.emote();
    const key = Date.now() + Math.random();
    setFloatingEmote({ emoji, key });
    setTimeout(() => setFloatingEmote((e) => (e?.key === key ? null : e)), 1550);
  };

  const sendChat = () => {
    const clean = chatInput.trim().slice(0, 120);
    if (!clean || connState !== 'connected') return;
    roomRef.current?.send({ type: 'chat', text: clean, sender: playerName || 'Player' });
    setChatLog((prev) => [...prev.slice(-30), { sender: playerName || 'You', text: clean, me: true }]);
    setChatInput('');
    sound.pop();
  };

  const handleCopy = (kind: 'code' | 'link') => {
    const txt = kind === 'code' ? roomCode : getInviteUrl(roomCode);
    navigator.clipboard?.writeText(txt);
    sound.pop();
    if (kind === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1600);
    }
  };

  const displayFen = useMemo(() => {
    if (viewPly === moves.length) return fen;
    const g = new Chess();
    for (let i = 0; i < viewPly && i < moves.length; i++) g.move(moves[i].san);
    return g.fen();
  }, [fen, moves, viewPly]);

  const liveEval = useMemo(() => (showEval ? quickEval(displayFen) : 0), [showEval, displayFen]);

  const renderBanner = (side: ColorSide) => {
    const isMe = side === myColor;
    const sec = side === 'w' ? whiteTime : blackTime;
    const active = connState === 'connected' && !gameOver && gameRef.current.turn() === side;
    const low = activeTc.category !== 'unlimited' && sec <= 12 && active;
    return (
      <div
        className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2 border-2"
        style={{ background: 'var(--gp-surface)', borderColor: active ? '#81b64c' : 'var(--gp-border)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#26c6da] to-[#007c91] border-2 border-[#083344] flex items-center justify-center text-xl shrink-0">
            {isMe ? myEmoji : oppEmoji}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base truncate">
              {isMe ? `${playerName || 'You'} (You)` : oppName}
            </div>
            <div className="text-[11px] font-bold" style={{ color: 'var(--gp-text-dim)' }}>
              {side === 'w' ? '♔ White' : '♚ Black'}
              {!isMe && latencyMs !== null ? ` · ${latencyMs}ms` : ''}
            </div>
          </div>
        </div>
        {activeTc.category !== 'unlimited' && (
          <div
            className={`font-mono font-bold text-lg sm:text-xl px-3 py-1 rounded-xl border-2 tabular-nums ${
              low ? 'animate-pulse bg-rose-600 text-white border-rose-900' : ''
            }`}
            style={
              low
                ? undefined
                : active
                ? { background: side === 'w' ? '#f8f5ec' : '#1b1d24', color: side === 'w' ? '#1c1f26' : '#fff', borderColor: '#81b64c' }
                : { background: 'var(--gp-bg)', color: 'var(--gp-text-dim)', borderColor: 'var(--gp-border)' }
            }
          >
            {formatClock(sec)}
          </div>
        )}
      </div>
    );
  };

  // Lobby View when not connected
  if (connState !== 'connected') {
    return (
      <div className="flex flex-col gap-6 pb-8 max-w-4xl mx-auto anim-slide-in">
        <div className="toon-card bg-checks p-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="toon-pill bg-cyan-500/20 text-cyan-300 border-cyan-500/40">
              <Radio size={13} /> Zero Database · Pure P2P
            </span>
            <span className="toon-pill bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
              Works on Web &amp; 2 Browser Tabs!
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Play Friends <span className="text-[#26c6da]">Online!</span>
          </h1>
          <p className="text-sm sm:text-base font-semibold max-w-2xl" style={{ color: 'var(--gp-text-muted)' }}>
            Create a room and send the invite link! Moves, clocks, rematches, emotes &amp; chat travel directly
            browser-to-browser via WebRTC DataChannels — no sign-up, no server database, 100% free.
          </p>

          {/* Identity row */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.slice(0, 18))}
              placeholder="Your nickname"
              className="rounded-xl border-2 px-3.5 py-2 font-display font-bold text-sm outline-none w-48"
              style={{ background: 'var(--gp-bg)', borderColor: 'var(--gp-border)', color: 'var(--gp-text)' }}
            />
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_EMOJIS.map((em) => (
                <button
                  key={em}
                  onClick={() => { setMyEmoji(em); sound.pop(); }}
                  className={`h-9 w-9 rounded-xl border-2 text-lg cursor-pointer transition-transform ${
                    myEmoji === em ? 'scale-110 border-cyan-400 bg-cyan-500/20' : 'border-black/40 bg-black/20'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Waiting Room Banner if Hosting/Joining */}
        {(connState === 'hosting' || connState === 'joining') && (
          <div className="toon-card p-5 border-cyan-400/70 flex flex-col gap-3 items-center text-center anim-pop">
            <div className="flex items-center gap-2 font-display font-bold text-lg text-cyan-300">
              <Loader2 size={20} className="animate-spin" />
              {statusMsg}
            </div>
            {connState === 'hosting' && roomCode && (
              <>
                <div className="font-mono text-4xl sm:text-5xl font-extrabold tracking-[0.22em] text-white px-6 py-3 rounded-2xl border-[3px] border-cyan-400/60 bg-black/35">
                  {roomCode}
                </div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button onClick={() => handleCopy('code')} className="toon-btn toon-btn-surface px-4 py-2 text-sm">
                    {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                    {copiedCode ? 'Code Copied!' : 'Copy Code'}
                  </button>
                  <button onClick={() => handleCopy('link')} className="toon-btn toon-btn-cyan px-5 py-2 text-sm">
                    {copiedLink ? <Check size={16} /> : <Link2 size={16} />}
                    {copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}
                  </button>
                  <button
                    onClick={() => window.open(getInviteUrl(roomCode), '_blank')}
                    className="toon-btn toon-btn-violet px-4 py-2 text-sm"
                  >
                    <Users size={16} /> Test in New Tab
                  </button>
                </div>
              </>
            )}
            <button
              onClick={() => {
                roomRef.current?.destroy();
                setConnState('idle');
                setRoomCode('');
              }}
              className="toon-btn toon-btn-surface px-3.5 py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>
        )}

        {connState === 'error' && (
          <div className="toon-card p-4 border-rose-500/60 text-sm font-bold text-rose-300 flex items-center justify-between gap-3">
            <span>{statusMsg}</span>
            <button onClick={() => setConnState('idle')} className="toon-btn toon-btn-surface px-3 py-1 text-xs">
              OK
            </button>
          </div>
        )}

        {connState === 'disconnected' && (
          <div className="toon-card p-4 border-amber-500/60 text-sm font-bold text-amber-300 flex items-center justify-between gap-3">
            <span>{statusMsg}</span>
            <button onClick={() => setConnState('idle')} className="toon-btn toon-btn-amber px-3 py-1 text-xs">
              Back to Lobby
            </button>
          </div>
        )}

        {/* Host / Join Split Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="toon-card p-5 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <Users className="text-emerald-400" /> Host a Room
            </h2>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gp-text-dim)' }}>
                Time Control
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_CONTROLS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTimeControlId(t.id)}
                    className={`toon-btn py-2 text-xs ${
                      timeControlId === t.id ? 'toon-btn-amber' : 'toon-btn-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--gp-text-dim)' }}>
                Your Side
              </span>
              <div className="flex gap-2">
                {([
                  ['w', '♔ White'],
                  ['random', '🎲 Random'],
                  ['b', '♚ Black'],
                ] as const).map(([c, lbl]) => (
                  <button
                    key={c}
                    onClick={() => setHostColorChoice(c)}
                    className={`toon-btn flex-1 py-2 text-xs ${
                      hostColorChoice === c ? 'toon-btn-cyan' : 'toon-btn-surface'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={handleHost} className="toon-btn toon-btn-green w-full py-3.5 text-base mt-auto">
              Create Room Code!
            </button>
          </div>

          <div className="toon-card p-5 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <Link2 className="text-cyan-400" /> Join a Friend
            </h2>
            <p className="text-sm font-semibold" style={{ color: 'var(--gp-text-muted)' }}>
              Enter the 5-letter room code your friend shared (or simply open their invite link!).
            </p>
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && joinInput.length >= 4 && handleJoin()}
              placeholder="e.g. K7X2M"
              className="rounded-2xl border-[3px] px-4 py-3 font-mono text-2xl font-extrabold text-center tracking-[0.22em] uppercase outline-none"
              style={{ background: 'var(--gp-bg)', borderColor: 'var(--gp-border)', color: 'var(--gp-text)' }}
            />
            <button
              onClick={() => handleJoin()}
              disabled={joinInput.length < 4}
              className="toon-btn toon-btn-cyan w-full py-3.5 text-base mt-auto"
            >
              Join Match!
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Multiplayer Match View!
  const topSide: ColorSide = flipped ? 'w' : 'b';
  const bottomSide: ColorSide = flipped ? 'b' : 'w';

  return (
    <div className="flex flex-col xl:flex-row gap-5 items-start justify-center pb-8 anim-slide-in">
      <div className="flex flex-col gap-2 w-full max-w-[545px] mx-auto xl:mx-0">
        {renderBanner(topSide)}

        <div className="flex gap-2.5 items-stretch">
          {showEval && <EvalBar evalWhite={liveEval} flipped={flipped} />}
          <div className="flex-1 min-w-0">
            <ChessBoard
              fen={displayFen}
              orientation={flipped ? 'b' : 'w'}
              themeId={stats.settings.boardTheme}
              pieceStyle={stats.settings.pieceStyle}
              showCoordinates={stats.settings.showCoordinates}
              showLegalDots={stats.settings.showLegalDots}
              autoQueen={stats.settings.autoQueen}
              editFx={stats.settings.editFx}
              editStamp={editStamp}
              floatingEmote={floatingEmote}
              playerColor={myColor}
              allowPremoves={stats.settings.allowPremoves}
              premove={premove}
              lastMove={viewPly === moves.length ? lastMove : null}
              interactive={!gameOver}
              onMove={handleMyMove}
              onPremove={(from, to) => setPremove({ from, to })}
              maxWidth={510}
            />
          </div>
        </div>

        {renderBanner(bottomSide)}

        {/* Quick Emote Bar + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                onClick={() => sendEmote(em)}
                className="toon-btn toon-btn-surface px-2.5 py-1.5 text-sm"
                title={`Send ${em}`}
              >
                {em}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setFlipped((f) => !f)} className="toon-btn toon-btn-surface px-2.5 py-1.5 text-xs" title="Flip">
              <RotateCw size={14} />
            </button>
            <button onClick={() => setShowEval((e) => !e)} className={`toon-btn px-2.5 py-1.5 text-xs ${showEval ? 'toon-btn-cyan' : 'toon-btn-surface'}`}>
              Eval
            </button>
            {!gameOver && (
              <>
                <button
                  onClick={() => {
                    roomRef.current?.send({ type: 'draw-offer' });
                    setDrawSent(true);
                  }}
                  disabled={drawSent}
                  className="toon-btn toon-btn-surface px-2.5 py-1.5 text-xs"
                >
                  <Handshake size={14} /> {drawSent ? 'Sent' : 'Draw'}
                </button>
                <button
                  onClick={() => {
                    roomRef.current?.send({ type: 'resign' });
                    finishMatch('loss', 'You resigned');
                  }}
                  className="toon-btn toon-btn-red px-2.5 py-1.5 text-xs"
                >
                  <Flag size={14} /> Resign
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Room Status, Offers, Moves & Chat */}
      <div className="w-full xl:w-[375px] shrink-0 flex flex-col gap-3.5">
        <div className="toon-card p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            {transport === 'none' ? (
              <WifiOff size={16} className="text-rose-400" />
            ) : (
              <Wifi size={16} className="text-emerald-400" />
            )}
            <span>
              Room <strong className="font-mono text-cyan-300">{roomCode}</strong> ·{' '}
              {transport === 'local-tab' ? 'Local Tabs' : 'WebRTC P2P'}
            </span>
          </div>
          <button
            onClick={() => {
              roomRef.current?.destroy();
              setConnState('idle');
            }}
            className="toon-btn toon-btn-surface px-2.5 py-1 text-[11px]"
          >
            Leave
          </button>
        </div>

        {drawOfferedByOpp && !gameOver && (
          <div className="toon-card p-3.5 border-amber-400 flex items-center justify-between gap-2">
            <span className="font-display font-bold text-sm">{oppName} offers a draw!</span>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  roomRef.current?.send({ type: 'draw-accept' });
                  finishMatch('draw', 'Agreed draw');
                }}
                className="toon-btn toon-btn-green px-3 py-1 text-xs"
              >
                Accept
              </button>
              <button
                onClick={() => {
                  roomRef.current?.send({ type: 'draw-decline' });
                  setDrawOfferedByOpp(false);
                }}
                className="toon-btn toon-btn-surface px-3 py-1 text-xs"
              >
                No
              </button>
            </div>
          </div>
        )}

        {gameOver && (
          <div className="toon-card p-4 border-emerald-500/70 flex flex-col gap-3 anim-pop">
            <div className="flex items-center gap-3">
              <span className="text-3xl">
                {gameOver.result === 'win' ? '🏆' : gameOver.result === 'draw' ? '🤝' : '💥'}
              </span>
              <div>
                <h3 className="font-display text-xl font-bold">
                  {gameOver.result === 'win' ? 'Victory!' : gameOver.result === 'draw' ? 'Draw!' : 'Defeat!'}
                </h3>
                <div className="text-xs font-bold" style={{ color: 'var(--gp-text-muted)' }}>
                  {gameOver.reason}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {rematchByOpp ? (
                <button
                  onClick={() => {
                    const nextHostColor: ColorSide = myColor === 'w' ? 'b' : 'w';
                    roomRef.current?.send({ type: 'rematch-accept', nextHostColor });
                    resetBoardForMatch(activeTcId, roomRef.current?.isHost ? nextHostColor : myColor === 'w' ? 'b' : 'w');
                    sound.joined();
                    triggerStamp('REMATCH!', '#26c6da');
                  }}
                  className="toon-btn toon-btn-green flex-1 py-2 text-xs"
                >
                  <RotateCcw size={14} /> Accept Rematch!
                </button>
              ) : (
                <button
                  onClick={() => {
                    roomRef.current?.send({ type: 'rematch-request' });
                    setRematchSent(true);
                  }}
                  disabled={rematchSent}
                  className="toon-btn toon-btn-green flex-1 py-2 text-xs"
                >
                  <RotateCcw size={14} /> {rematchSent ? 'Waiting...' : 'Rematch'}
                </button>
              )}
              <button
                onClick={() => onLaunchReview({ pgn: gameRef.current.pgn(), title: `Online vs ${oppName}` })}
                className="toon-btn toon-btn-cyan flex-1 py-2 text-xs"
              >
                <LineChart size={14} /> Review
              </button>
            </div>
          </div>
        )}

        <div className="toon-card p-3.5">
          <h3 className="font-display font-bold text-sm mb-2">Moves ({moves.length})</h3>
          <MoveList moves={moves} activePly={viewPly} onJump={(p) => setViewPly(p)} maxHeight={165} />
        </div>

        {/* Live P2P Chat */}
        <div className="toon-card p-3.5 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <MessageCircle size={15} className="text-cyan-400" /> Live Chat
          </div>
          <div
            className="h-[135px] overflow-y-auto rounded-xl border-2 p-2.5 flex flex-col gap-1.5 text-xs font-semibold"
            style={{ background: 'var(--gp-bg)', borderColor: 'var(--gp-border)' }}
          >
            {chatLog.length === 0 ? (
              <span style={{ color: 'var(--gp-text-dim)' }}>Say hi or send a flame reaction!</span>
            ) : (
              chatLog.map((c, idx) => (
                <div key={idx} className={c.me ? 'text-right' : 'text-left'}>
                  <span
                    className="inline-block rounded-xl px-2.5 py-1"
                    style={{
                      background: c.me ? '#81b64c' : 'var(--gp-surface-2)',
                      color: c.me ? '#fff' : 'var(--gp-text)',
                    }}
                  >
                    {!c.me && <strong className="mr-1 text-cyan-300">{c.sender}:</strong>}
                    {c.text}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendChat()}
              placeholder="Trash talk nicely..."
              className="flex-1 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold outline-none"
              style={{ background: 'var(--gp-bg)', borderColor: 'var(--gp-border)', color: 'var(--gp-text)' }}
            />
            <button onClick={sendChat} disabled={!chatInput.trim()} className="toon-btn toon-btn-cyan px-3 py-1.5 text-xs" aria-label="Send message">
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
