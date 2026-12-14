import Dexie, { type Table } from 'dexie';

export interface SyncQueueItem {
  id: string;
  entity_type: 'quick_job' | 'order_payment' | 'expense' | 'order_status';
  payload: Record<string, unknown>;
  idempotency_key: string;
  created_at: string;
  retries: number;
  status: 'pending' | 'syncing' | 'failed' | 'conflict';
  error_message?: string;
}

class StickerShopDB extends Dexie {
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super('StickerShopOfflineDB');
    this.version(1).stores({
      syncQueue: 'id, entity_type, status, created_at',
    });
  }
}

export const offlineDB = new StickerShopDB();

export async function enqueueOfflineAction(
  entity_type: SyncQueueItem['entity_type'],
  payload: Record<string, unknown>,
  idempotency_key: string
): Promise<SyncQueueItem> {
  const item: SyncQueueItem = {
    id: crypto.randomUUID(),
    entity_type,
    payload,
    idempotency_key,
    created_at: new Date().toISOString(),
    retries: 0,
    status: 'pending',
  };
  await offlineDB.syncQueue.put(item);
  return item;
}
