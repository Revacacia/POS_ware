// Selos sync engine (V1) — offline-first queue + pluggable server adapter.
//
// Every mutation is recorded as an append-only SyncEvent in a local queue.
// Checkout NEVER waits for the network: events queue on-device and flush
// when a connection (and a real backend) exists. Production swaps
// SimulatedServerAdapter for an HTTPS adapter (hosting account needed —
// see STRATEGY.md) without touching UI or domain code.

export type SyncEntity = 'sale' | 'product' | 'customer' | 'shift';
export interface SyncEvent {
  id: string;
  entity: SyncEntity;
  op: 'create' | 'update' | 'delete';
  recordId: string;
  payload: unknown;
  at: string;
  deviceId: string;
  status: 'queued' | 'synced' | 'failed';
}

export interface SyncAdapter {
  name: string;
  /** Push queued events; resolve with ids the server accepted. */
  push(events: SyncEvent[]): Promise<string[]>;
  /** Pull events newer than `since` (ISO). */
  pull(since: string): Promise<SyncEvent[]>;
}

const QUEUE_KEY = 'selos-v1-sync-queue';
const SERVER_KEY = 'selos-v1-simulated-server';
const DEVICE_KEY = 'selos-device-id';

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = 'till-' + Math.random().toString(36).slice(2, 8); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
export function loadQueue(): SyncEvent[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as SyncEvent[]; } catch { return []; }
}
function saveQueue(q: SyncEvent[]) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-500))); }
export function enqueue(entity: SyncEntity, op: SyncEvent['op'], recordId: string, payload: unknown): SyncEvent[] {
  const ev: SyncEvent = {
    id: Math.random().toString(36).slice(2, 10), entity, op, recordId, payload,
    at: new Date().toISOString(), deviceId: deviceId(), status: 'queued',
  };
  const q = [...loadQueue(), ev]; saveQueue(q); return q;
}
export function queuedCount(q: SyncEvent[]): number { return q.filter((e) => e.status === 'queued').length; }

/** Demo adapter: a second localStorage bucket acting as "the server", with
 *  latency, so the full queue → flush → ack loop is real and testable.
 *  Production: POST /sync/push + GET /sync/pull?since= on Selos hosting. */
export class SimulatedServerAdapter implements SyncAdapter {
  name = 'Simulated server (demo)';
  async push(events: SyncEvent[]): Promise<string[]> {
    await new Promise((r) => setTimeout(r, 450));
    const server: SyncEvent[] = JSON.parse(localStorage.getItem(SERVER_KEY) ?? '[]');
    const known = new Set(server.map((e) => e.id));
    for (const e of events) if (!known.has(e.id)) server.push({ ...e, status: 'synced' });
    localStorage.setItem(SERVER_KEY, JSON.stringify(server.slice(-1000)));
    return events.map((e) => e.id);
  }
  async pull(since: string): Promise<SyncEvent[]> {
    const server: SyncEvent[] = JSON.parse(localStorage.getItem(SERVER_KEY) ?? '[]');
    return server.filter((e) => e.at > since);
  }
}

export async function flushQueue(adapter: SyncAdapter): Promise<SyncEvent[]> {
  const q = loadQueue();
  const pending = q.filter((e) => e.status === 'queued');
  if (!pending.length) return q;
  try {
    const accepted = new Set(await adapter.push(pending));
    const next = q.map((e) => (accepted.has(e.id) ? { ...e, status: 'synced' as const } : e));
    saveQueue(next); return next;
  } catch {
    const next = q.map((e) => (e.status === 'queued' ? { ...e, status: 'failed' as const } : e));
    saveQueue(next); return next;
  }
}
