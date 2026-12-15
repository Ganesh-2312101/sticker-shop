import React, { useEffect, useState } from 'react';
import { LogOut, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { offlineDB, type SyncQueueItem } from '../../offline/db';
import { formatDateIST, formatTimeIST } from '../../utils/date';

export const NotificationsPage: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; created_at: string; is_read: boolean }>>([]);

  useEffect(() => {
    if (!profile?.shop_id) return;
    supabase
      .from('notifications')
      .select('*')
      .eq('shop_id', profile.shop_id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setItems(data);
      });
  }, [profile?.shop_id]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('admin.notifications')}</h1>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.no_data')}</p>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div key={n.id} className="border border-gray-200 rounded-lg p-3 bg-white">
              <p className="font-bold text-sm text-gray-900">{n.title}</p>
              <p className="text-xs text-gray-600 mt-0.5">{n.message}</p>
              <p className="text-[11px] text-gray-400 mt-1">{formatDateIST(n.created_at, lang)} {formatTimeIST(n.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ActivityLogsPage: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const [logs, setLogs] = useState<Array<{ id: string; action: string; entity_type: string; created_at: string }>>([]);

  useEffect(() => {
    if (!profile?.shop_id) return;
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, created_at')
      .eq('shop_id', profile.shop_id)
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (data) setLogs(data);
      });
  }, [profile?.shop_id]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('admin.activity_logs')}</h1>
      <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 bg-white">
        {logs.map((l) => (
          <div key={l.id} className="p-3 flex items-center justify-between text-sm">
            <span className="font-semibold text-gray-800">{l.action} • {l.entity_type}</span>
            <span className="text-xs text-gray-500">{formatDateIST(l.created_at, lang)} {formatTimeIST(l.created_at)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ShopSettingsPage: React.FC = () => {
  const { shop, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const [shopName, setShopName] = useState(shop?.shop_name || '');
  const [phone, setPhone] = useState(shop?.phone || '');
  const [address, setAddress] = useState(shop?.address || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    await supabase.from('shops').update({ shop_name: shopName, phone, address }).eq('id', shop.id);
    await refreshProfile();
    setSaved(true);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('admin.shop_settings')}</h1>
      {saved && <p className="text-sm text-green-600 font-semibold">{t('common.success')}</p>}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Shop Name</label>
        <input type="text" value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
        <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
        <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg" />
      </div>
      <button type="submit" className="w-full min-h-[48px] bg-blue-600 text-white font-semibold rounded-lg">
        {t('common.save')}
      </button>
    </form>
  );
};

export const ProfileSettingsPage: React.FC = () => {
  const { profile, signOut, setPinLock } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('common.settings')}</h1>

      <div className="border border-gray-200 rounded-lg p-3 bg-white space-y-1">
        <p className="font-bold text-gray-900">{profile?.full_name}</p>
        <p className="text-xs text-gray-500 uppercase">{profile?.role}</p>
      </div>

      <div className="border border-gray-200 rounded-lg p-3 bg-white flex items-center justify-between">
        <span className="text-sm font-medium">Language / மொழி</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => setLang('ta')} className={`px-3 py-1.5 rounded text-xs font-semibold border ${lang === 'ta' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300'}`}>தமிழ்</button>
          <button type="button" onClick={() => setLang('en')} className={`px-3 py-1.5 rounded text-xs font-semibold border ${lang === 'en' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300'}`}>English</button>
        </div>
      </div>

      <div className="border border-gray-200 rounded-lg p-3 bg-white space-y-2">
        <p className="text-sm font-medium">{t('auth.pin_lock')}</p>
        <div className="flex gap-2">
          <input type="password" inputMode="numeric" maxLength={6} placeholder="4-6 digit PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="flex-1 min-h-[44px] px-3 border border-gray-300 rounded-lg text-sm" />
          <button
            type="button"
            onClick={() => {
              if (pin.trim().length < 4) return;
              setPinLock(pin.trim());
              setPin('');
              setPinMsg(lang === 'ta' ? 'PIN சேமிக்கப்பட்டது' : 'PIN saved');
            }}
            className="px-4 min-h-[44px] bg-gray-900 text-white text-xs font-semibold rounded-lg"
          >
            {t('common.save')}
          </button>
          <button
            type="button"
            onClick={() => {
              setPinLock(null);
              setPin('');
              setPinMsg(lang === 'ta' ? 'PIN நீக்கப்பட்டது' : 'PIN removed');
            }}
            className="px-3 min-h-[44px] border border-gray-300 text-gray-700 text-xs font-semibold rounded-lg"
          >
            {t('common.delete')}
          </button>
        </div>
        {pinMsg && <p className="text-xs text-green-600 font-semibold">{pinMsg}</p>}
      </div>

      <button
        type="button"
        onClick={() => signOut()}
        className="w-full min-h-[48px] bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        {t('auth.logout')}
      </button>
    </div>
  );
};

export const SyncStatusPage: React.FC = () => {
  const { isOnline, isSyncing, pendingCount, conflictCount, triggerSync } = useSync();
  const { t } = useLanguage();
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);

  useEffect(() => {
    offlineDB.syncQueue.toArray().then(setQueue);
  }, [pendingCount, isSyncing]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('sync.sync_now')}</h1>
        <button
          type="button"
          disabled={!isOnline || isSyncing}
          onClick={() => triggerSync()}
          className="min-h-[40px] px-3 bg-blue-600 disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          {t('sync.sync_now')}
        </button>
      </div>

      <div className="border border-gray-200 rounded-lg p-3 bg-white space-y-2 text-sm">
        <div className="flex justify-between"><span>Status</span><span className="font-bold">{isOnline ? t('sync.online') : t('sync.offline')}</span></div>
        <div className="flex justify-between"><span>{t('sync.pending_count')}</span><span className="font-bold">{pendingCount}</span></div>
        <div className="flex justify-between"><span>{t('sync.conflicts')}</span><span className="font-bold text-red-600">{conflictCount}</span></div>
      </div>

      {queue.length > 0 && (
        <div className="space-y-2">
          {queue.map((q) => (
            <div key={q.id} className="border border-gray-200 rounded-lg p-3 bg-white text-xs flex justify-between">
              <span className="font-semibold">{q.entity_type}</span>
              <span className={q.status === 'conflict' ? 'text-red-600 font-bold' : 'text-orange-600'}>{q.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
