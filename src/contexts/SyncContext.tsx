import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { offlineDB, type SyncQueueItem } from '../offline/db';
import { useAuth } from './AuthContext';

interface SyncContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncAt: string | null;
  dataVersion: number;
  triggerSync: () => Promise<void>;
  bumpDataVersion: () => void;
}

const SyncContext = createContext<SyncContextValue | undefined>(undefined);

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [conflictCount, setConflictCount] = useState<number>(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState<number>(0);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const refreshQueueCounts = useCallback(async () => {
    const pending = await offlineDB.syncQueue.where('status').anyOf(['pending', 'failed']).count();
    const conflicts = await offlineDB.syncQueue.where('status').equals('conflict').count();
    setPendingCount(pending);
    setConflictCount(conflicts);
  }, []);

  const processItem = async (item: SyncQueueItem): Promise<void> => {
    if (item.entity_type === 'quick_job') {
      const p = item.payload;
      const { error } = await supabase.rpc('create_job_with_payment', {
        p_job_id: p.job_id,
        p_job_number: p.job_number,
        p_customer_id: null,
        p_vehicle_type_id: p.vehicle_type_id,
        p_service_type_id: p.service_type_id,
        p_job_type: 'quick',
        p_work_status: 'completed',
        p_total_amount: p.total_amount,
        p_paid_amount: p.paid_amount,
        p_payment_method: p.payment_method,
        p_idempotency_key: item.idempotency_key,
      });
      if (error) throw error;
    } else if (item.entity_type === 'expense') {
      const p = item.payload;
      const { error } = await supabase.from('expenses').upsert(
        {
          id: p.id,
          shop_id: p.shop_id,
          category_id: p.category_id,
          amount: p.amount,
          payment_method: p.payment_method,
          description: p.description || null,
          expense_date: p.expense_date,
          recorded_by: p.recorded_by,
          idempotency_key: item.idempotency_key,
        },
        { onConflict: 'idempotency_key' }
      );
      if (error) throw error;
    } else if (item.entity_type === 'order_payment') {
      const p = item.payload;
      const { error } = await supabase.rpc('record_order_payment', {
        p_job_id: p.job_id,
        p_amount: p.amount,
        p_payment_method: p.payment_method,
        p_payment_type: p.payment_type,
        p_notes: p.notes || '',
        p_idempotency_key: item.idempotency_key,
      });
      if (error) throw error;
    } else if (item.entity_type === 'order_status') {
      const p = item.payload;
      const { data: current } = await supabase
        .from('jobs')
        .select('version')
        .eq('id', p.job_id)
        .single();

      if (current && p.expected_version && current.version > (p.expected_version as number)) {
        await offlineDB.syncQueue.update(item.id, {
          status: 'conflict',
          error_message: 'Record modified on another device',
        });
        return;
      }

      const { error } = await supabase
        .from('jobs')
        .update({
          work_status: p.work_status,
          completed_at: p.work_status === 'completed' ? new Date().toISOString() : null,
          version: ((p.expected_version as number) || 1) + 1,
        })
        .eq('id', p.job_id);
      if (error) throw error;
    }

    await offlineDB.syncQueue.delete(item.id);
  };

  const triggerSync = useCallback(async () => {
    if (!navigator.onLine || isSyncing) return;
    setIsSyncing(true);
    try {
      const items = await offlineDB.syncQueue
        .where('status')
        .anyOf(['pending', 'failed'])
        .sortBy('created_at');

      for (const item of items) {
        try {
          await offlineDB.syncQueue.update(item.id, { status: 'syncing' });
          await processItem(item);
        } catch (err) {
          await offlineDB.syncQueue.update(item.id, {
            status: 'failed',
            retries: item.retries + 1,
            error_message: err instanceof Error ? err.message : 'Sync failed',
          });
        }
      }
      setLastSyncAt(new Date().toISOString());
      bumpDataVersion();
    } finally {
      setIsSyncing(false);
      await refreshQueueCounts();
    }
  }, [isSyncing, bumpDataVersion, refreshQueueCounts]);

  useEffect(() => {
    refreshQueueCounts();
    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSync, refreshQueueCounts]);

  // Real-time Supabase subscriptions for instant cross-device updates
  useEffect(() => {
    if (!profile?.shop_id) return;
    const channel = supabase
      .channel(`shop-realtime-${profile.shop_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs', filter: `shop_id=eq.${profile.shop_id}` }, () => {
        setLastSyncAt(new Date().toISOString());
        bumpDataVersion();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', filter: `shop_id=eq.${profile.shop_id}` }, () => {
        setLastSyncAt(new Date().toISOString());
        bumpDataVersion();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter: `shop_id=eq.${profile.shop_id}` }, () => {
        setLastSyncAt(new Date().toISOString());
        bumpDataVersion();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_closings', filter: `shop_id=eq.${profile.shop_id}` }, () => {
        bumpDataVersion();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'materials', filter: `shop_id=eq.${profile.shop_id}` }, () => {
        bumpDataVersion();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.shop_id, bumpDataVersion]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        isSyncing,
        pendingCount,
        conflictCount,
        lastSyncAt,
        dataVersion,
        triggerSync,
        bumpDataVersion,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
};

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
