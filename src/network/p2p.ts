import Peer, { type DataConnection } from 'peerjs';
import type { ColorSide } from '../types/chess';

// Database-free peer-to-peer multiplayer transport!
// Uses BOTH:
//  1. PeerJS WebRTC DataChannels (browser-to-browser across the internet — zero database/backend!)
//  2. BroadcastChannel API (instant 0ms connection between two browser tabs on the same device!)

export type NetTransport = 'webrtc' | 'local-tab' | 'none';

export type NetMessage =
  | { type: 'hello'; name: string; emoji: string }
  | { type: 'config'; timeControlId: string; hostColor: ColorSide; startFen?: string }
  | {
      type: 'move';
      from: string;
      to: string;
      promo?: 'q' | 'r' | 'b' | 'n';
      san: string;
      whiteTime: number;
      blackTime: number;
      seq: number;
    }
  | { type: 'resign' }
  | { type: 'draw-offer' }
  | { type: 'draw-accept' }
  | { type: 'draw-decline' }
  | { type: 'rematch-request' }
  | { type: 'rematch-accept'; nextHostColor: ColorSide }
  | { type: 'emote'; emoji: string }
  | { type: 'chat'; text: string; sender: string }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number }
  | { type: 'bye' };

export type ConnectionState =
  | 'idle'
  | 'hosting'
  | 'joining'
  | 'connected'
  | 'disconnected'
  | 'error';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'gambitpop-room-';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/^GP-?/i, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function getInviteUrl(code: string): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}#/online?room=${code}`;
}

export interface RoomCallbacks {
  onState: (state: ConnectionState, info?: string) => void;
  onTransport: (t: NetTransport) => void;
  onMessage: (msg: NetMessage) => void;
  onLatency?: (ms: number) => void;
}

export class P2PRoom {
  public roomCode = '';
  public isHost = false;
  public transport: NetTransport = 'none';

  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private bc: BroadcastChannel | null = null;
  private cb: RoomCallbacks;
  private myTabId = Math.random().toString(36).slice(2, 10);
  private remoteTabId: string | null = null;
  private pingTimer: number | null = null;
  private closed = false;

  constructor(cb: RoomCallbacks) {
    this.cb = cb;
  }

  private setupLocalChannel(code: string) {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel(`gambitpop_p2p_${code}`);
      this.bc.onmessage = (e: MessageEvent) => {
        const pkt = e.data as {
          fromTab?: string;
          kind?: 'host-here' | 'join-req' | 'join-ack' | 'msg';
          payload?: NetMessage;
        };
        if (!pkt || pkt.fromTab === this.myTabId) return;

        if (this.isHost && pkt.kind === 'join-req' && this.transport !== 'webrtc') {
          this.remoteTabId = pkt.fromTab || null;
          this.transport = 'local-tab';
          this.cb.onTransport('local-tab');
          this.bc?.postMessage({ fromTab: this.myTabId, kind: 'join-ack' });
          this.cb.onState('connected', 'Connected locally (2 tabs)');
          this.startPing();
        } else if (!this.isHost && pkt.kind === 'join-ack' && this.transport === 'none') {
          this.remoteTabId = pkt.fromTab || null;
          this.transport = 'local-tab';
          this.cb.onTransport('local-tab');
          this.cb.onState('connected', 'Connected locally (2 tabs)');
          this.startPing();
        } else if (pkt.kind === 'msg' && pkt.payload && this.transport === 'local-tab') {
          this.handleIncoming(pkt.payload);
        }
      };
    } catch {
      // Ignore if BroadcastChannel blocked
    }
  }

  private createPeerInstance(peerId?: string): Peer {
    const opts = {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' },
        ],
      },
    };
    return peerId ? new Peer(peerId, opts) : new Peer(opts);
  }

  public host(code?: string) {
    this.destroy();
    this.closed = false;
    this.isHost = true;
    this.roomCode = normalizeRoomCode(code || generateRoomCode());
    this.cb.onState('hosting', `Waiting for opponent to join ${this.roomCode}...`);
    this.setupLocalChannel(this.roomCode);

    try {
      const p = this.createPeerInstance(`${PEER_PREFIX}${this.roomCode}`);
      this.peer = p;

      p.on('open', () => {
        if (this.closed) return;
        this.cb.onState('hosting', `Room ${this.roomCode} ready! Share code or link.`);
      });

      p.on('connection', (c) => {
        if (this.closed) return;
        if (this.conn && this.conn.open) {
          c.close();
          return;
        }
        this.attachWebRtcConn(c);
      });

      p.on('error', (err) => {
        if (this.closed) return;
        if (this.transport === 'local-tab') return;
        if (err.type === 'unavailable-id') {
          // Retry with a fresh random code automatically!
          this.host(generateRoomCode());
        } else {
          this.cb.onState(
            'hosting',
            `Room ${this.roomCode} ready for Local Tabs (P2P broker offline: ${err.type}).`
          );
        }
      });
    } catch {
      this.cb.onState('hosting', `Room ${this.roomCode} ready (local tab mode).`);
    }
  }

  public join(rawCode: string) {
    this.destroy();
    this.closed = false;
    this.isHost = false;
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      this.cb.onState('error', 'Enter a valid room code!');
      return;
    }
    this.roomCode = code;
    this.cb.onState('joining', `Connecting to room ${code}...`);
    this.setupLocalChannel(code);

    // 1. Try instant same-device tab discovery first!
    this.bc?.postMessage({ fromTab: this.myTabId, kind: 'join-req' });

    // 2. Simultaneously dial WebRTC peer over the internet (if not already connected locally after 220ms)
    window.setTimeout(() => {
      if (this.closed || this.transport === 'local-tab') return;
      try {
        const p = this.createPeerInstance();
        this.peer = p;

        const failTimer = window.setTimeout(() => {
          if (!this.closed && this.transport === 'none') {
            this.cb.onState(
              'error',
              `Could not find room ${code}. Make sure your friend has the room open!`
            );
          }
        }, 12000);

        p.on('open', () => {
          if (this.closed || this.transport === 'local-tab') {
            clearTimeout(failTimer);
            return;
          }
          const c = p.connect(`${PEER_PREFIX}${code}`, { reliable: true });
          this.attachWebRtcConn(c, () => clearTimeout(failTimer));
        });

        p.on('error', (err) => {
          clearTimeout(failTimer);
          if (this.closed || this.transport !== 'none') return;
          this.cb.onState(
            'error',
            err.type === 'peer-unavailable'
              ? `Room ${code} not found! Check the code or ask host to create a room.`
              : `Connection error (${err.type}). Check internet or firewall.`
          );
        });
      } catch {
        this.cb.onState('error', 'WebRTC is unavailable in this browser.');
      }
    }, 220);
  }

  private attachWebRtcConn(c: DataConnection, onOpened?: () => void) {
    this.conn = c;
    c.on('open', () => {
      if (this.closed) return;
      onOpened?.();
      this.transport = 'webrtc';
      this.cb.onTransport('webrtc');
      this.cb.onState('connected', 'Connected Peer-to-Peer (WebRTC)!');
      this.startPing();
    });
    c.on('data', (raw) => {
      if (this.closed) return;
      if (raw && typeof raw === 'object' && 'type' in raw) {
        this.handleIncoming(raw as NetMessage);
      }
    });
    c.on('close', () => {
      if (this.closed) return;
      this.stopPing();
      this.transport = 'none';
      this.cb.onTransport('none');
      this.cb.onState('disconnected', 'Opponent disconnected.');
    });
    c.on('error', () => {
      if (this.closed) return;
      this.cb.onState('error', 'Data connection hiccuped.');
    });
  }

  private handleIncoming(msg: NetMessage) {
    if (msg.type === 'ping') {
      this.send({ type: 'pong', ts: msg.ts });
      return;
    }
    if (msg.type === 'pong') {
      this.cb.onLatency?.(Math.max(1, Math.round(performance.now() - msg.ts)));
      return;
    }
    if (msg.type === 'bye') {
      this.stopPing();
      this.transport = 'none';
      this.cb.onTransport('none');
      this.cb.onState('disconnected', 'Opponent left the room.');
      return;
    }
    this.cb.onMessage(msg);
  }

  public send(msg: NetMessage) {
    if (this.transport === 'webrtc' && this.conn?.open) {
      this.conn.send(msg);
    } else if (this.transport === 'local-tab' && this.bc) {
      this.bc.postMessage({ fromTab: this.myTabId, kind: 'msg', payload: msg });
    }
  }

  private startPing() {
    this.stopPing();
    this.send({ type: 'ping', ts: performance.now() });
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', ts: performance.now() });
    }, 3500);
  }

  private stopPing() {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public destroy() {
    this.closed = true;
    this.stopPing();
    if (this.transport !== 'none') {
      try {
        this.send({ type: 'bye' });
      } catch {
        // ignore
      }
    }
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
    this.bc?.close();
    this.bc = null;
    this.transport = 'none';
    this.remoteTabId = null;
    void this.remoteTabId;
  }
}
