import type { EngineMode } from '../types/chess';
import { searchPosition, type EngineLine, type SearchOptions, type SearchResult } from './engine';

// Singleton Web Worker client for our built-in GambitBot TS engine
let gambitWorker: Worker | null = null;
let reqSeq = 1;
const pendingGambit = new Map<
  number,
  { resolve: (r: SearchResult) => void; reject: (e: unknown) => void }
>();

function getGambitWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!gambitWorker) {
    try {
      gambitWorker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      gambitWorker.onmessage = (e: MessageEvent<{ id: number; result?: SearchResult; error?: string }>) => {
        const { id, result, error } = e.data;
        const entry = pendingGambit.get(id);
        if (!entry) return;
        pendingGambit.delete(id);
        if (result) entry.resolve(result);
        else entry.reject(error || 'Engine error');
      };
      gambitWorker.onerror = () => {
        // Fallback gracefully if worker fails
        gambitWorker = null;
      };
    } catch {
      return null;
    }
  }
  return gambitWorker;
}

export async function runGambitEngine(opts: SearchOptions): Promise<SearchResult> {
  const worker = getGambitWorker();
  if (!worker) {
    return Promise.resolve(searchPosition(opts));
  }
  return new Promise((resolve, reject) => {
    const id = reqSeq++;
    const timer = setTimeout(() => {
      if (pendingGambit.has(id)) {
        pendingGambit.delete(id);
        resolve(searchPosition({ ...opts, depth: Math.min(opts.depth ?? 4, 3), maxTimeMs: 250 }));
      }
    }, Math.max(2500, (opts.maxTimeMs ?? 600) + 2000));

    pendingGambit.set(id, {
      resolve: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    worker.postMessage({ id, opts });
  });
}

// Optional Stockfish UCI Web Worker bridge (uses ./stockfish/stockfish.js — zero COOP/COEP required!)
class StockfishClient {
  private worker: Worker | null = null;
  private ready = false;
  private failed = false;
  private queue: Array<{
    fen: string;
    depth: number;
    maxTimeMs: number;
    skillLevel: number;
    multiPv: number;
    resolve: (r: SearchResult) => void;
  }> = [];
  private busy = false;

  public isFailed() {
    return this.failed;
  }

  private ensureWorker(): Promise<Worker | null> {
    if (this.failed || typeof Worker === 'undefined') return Promise.resolve(null);
    if (this.worker && this.ready) return Promise.resolve(this.worker);

    return new Promise((resolve) => {
      try {
        const w = new Worker('./stockfish/stockfish.js');
        const initTimeout = setTimeout(() => {
          this.failed = true;
          resolve(null);
        }, 5500);

        w.onmessage = (e: MessageEvent<string>) => {
          const line = typeof e.data === 'string' ? e.data : '';
          if (line.includes('uciok')) {
            w.postMessage('isready');
          } else if (line.includes('readyok') && !this.ready) {
            clearTimeout(initTimeout);
            this.ready = true;
            this.worker = w;
            resolve(w);
          }
        };
        w.onerror = () => {
          clearTimeout(initTimeout);
          this.failed = true;
          resolve(null);
        };
        w.postMessage('uci');
      } catch {
        this.failed = true;
        resolve(null);
      }
    });
  }

  public async search(
    fen: string,
    depth = 10,
    maxTimeMs = 800,
    skillLevel = 20,
    multiPv = 1
  ): Promise<SearchResult | null> {
    const w = await this.ensureWorker();
    if (!w) return null;

    return new Promise((resolve) => {
      this.queue.push({ fen, depth, maxTimeMs, skillLevel, multiPv, resolve });
      this.pump();
    });
  }

  private pump() {
    if (this.busy || this.queue.length === 0 || !this.worker) return;
    const job = this.queue.shift()!;
    this.busy = true;
    const w = this.worker;
    const t0 = performance.now();
    const isWhite = (job.fen.split(' ')[1] || 'w') === 'w';
    const linesMap = new Map<number, EngineLine>();
    let bestUci = '';
    let maxDepthSeen = 0;

    const finish = () => {
      clearTimeout(safetyTimer);
      w.onmessage = null;
      this.busy = false;
      const lines = Array.from(linesMap.values()).sort((a, b) => b.sideScore - a.sideScore);
      const best = lines.find((l) => l.uci === bestUci) || lines[0] || (bestUci ? {
        uci: bestUci,
        from: bestUci.slice(0, 2),
        to: bestUci.slice(2, 4),
        promo: bestUci[4] || undefined,
        score: 0,
        sideScore: 0,
        mate: null,
        pv: [bestUci],
        depth: maxDepthSeen,
      } : null);

      job.resolve({
        bestMove: best,
        lines: lines.slice(0, job.multiPv),
        nodes: 0,
        depth: maxDepthSeen,
        timeMs: Math.round(performance.now() - t0),
        evalWhite: best?.score ?? 0,
        mateWhite: best?.mate ?? null,
      });
      this.pump();
    };

    const safetyTimer = setTimeout(() => {
      w.postMessage('stop');
      finish();
    }, job.maxTimeMs + 1600);

    w.onmessage = (e: MessageEvent<string>) => {
      const msg = typeof e.data === 'string' ? e.data : '';
      if (msg.startsWith('info ') && msg.includes(' pv ')) {
        const depthM = msg.match(/\bdepth (\d+)/);
        const pvIdxM = msg.match(/\bmultipv (\d+)/);
        const cpM = msg.match(/\bscore cp (-?\d+)/);
        const mateM = msg.match(/\bscore mate (-?\d+)/);
        const pvM = msg.match(/\bpv (.+)$/);
        if (pvM) {
          const pv = pvM[1].trim().split(/\s+/);
          const uci = pv[0];
          const d = depthM ? parseInt(depthM[1], 10) : 0;
          if (d > maxDepthSeen) maxDepthSeen = d;
          const idx = pvIdxM ? parseInt(pvIdxM[1], 10) : 1;
          let sideScore = 0;
          let mate: number | null = null;
          if (mateM) {
            const mVal = parseInt(mateM[1], 10);
            mate = isWhite ? mVal : -mVal;
            sideScore = mVal > 0 ? 30000 - Math.abs(mVal) * 20 : -30000 + Math.abs(mVal) * 20;
          } else if (cpM) {
            sideScore = parseInt(cpM[1], 10);
          }
          linesMap.set(idx, {
            uci,
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promo: uci[4] || undefined,
            score: isWhite ? sideScore : -sideScore,
            sideScore,
            mate,
            pv: pv.slice(0, 7),
            depth: d,
          });
        }
      } else if (msg.startsWith('bestmove ')) {
        bestUci = msg.split(' ')[1] || '';
        if (bestUci === '(none)') bestUci = '';
        finish();
      }
    };

    w.postMessage(`setoption name Skill Level value ${Math.max(0, Math.min(20, job.skillLevel))}`);
    w.postMessage(`setoption name MultiPV value ${Math.max(1, Math.min(3, job.multiPv))}`);
    w.postMessage(`position fen ${job.fen}`);
    w.postMessage(`go depth ${job.depth} movetime ${job.maxTimeMs}`);
  }
}

export const stockfish = new StockfishClient();

export async function analyzeWithPreferredEngine(
  mode: EngineMode,
  opts: SearchOptions & { stockfishDepth?: number; stockfishSkill?: number }
): Promise<{ result: SearchResult; engineUsed: EngineMode }> {
  if (mode === 'stockfish' && !stockfish.isFailed()) {
    const sfRes = await stockfish.search(
      opts.fen,
      opts.stockfishDepth ?? 10,
      opts.maxTimeMs ?? 700,
      opts.stockfishSkill ?? 20,
      opts.multiPv ?? 1
    );
    if (sfRes && sfRes.bestMove) {
      return { result: sfRes, engineUsed: 'stockfish' };
    }
  }
  const tsRes = await runGambitEngine(opts);
  return { result: tsRes, engineUsed: 'gambitbot' };
}
