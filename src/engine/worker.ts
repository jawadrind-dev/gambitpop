import { searchPosition, type SearchOptions, type SearchResult } from './engine';

interface WorkerReq {
  id: number;
  opts: SearchOptions;
}

interface WorkerRes {
  id: number;
  result?: SearchResult;
  error?: string;
}

self.onmessage = (e: MessageEvent<WorkerReq>) => {
  const { id, opts } = e.data;
  try {
    const result = searchPosition(opts);
    const res: WorkerRes = { id, result };
    self.postMessage(res);
  } catch (err) {
    const res: WorkerRes = { id, error: String(err) };
    self.postMessage(res);
  }
};
