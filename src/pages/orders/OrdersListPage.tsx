import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Phone, MessageCircle, Plus, Search } from 'lucide-react';
import { VoiceInputButton } from '../../components/common/VoiceInputButton';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { isOverdue, formatDateIST } from '../../utils/date';
import { calculateJobPaidAmount, calculateJobRemainingAmount, calculatePaymentStatus } from '../../utils/finance';
import { WorkStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import type { Job } from '../../types/database';

export const OrdersListPage: React.FC<{ defaultFilter?: 'all' | 'pending' }> = ({ defaultFilter = 'all' }) => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { dataVersion } = useSync();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Job[]>([]);
  const [filter, setFilter] = useState<string>(defaultFilter);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    setLoading(true);
    supabase
      .from('jobs')
      .select('*, customer:customers(*), vehicle_type:vehicle_types(*), service_type:service_types(*), payments(*)')
      .eq('shop_id', profile.shop_id)
      .eq('job_type', 'order')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setOrders(data as Job[]);
        setLoading(false);
      });
  }, [profile?.shop_id, dataVersion]);

  const filtered = orders.filter((o) => {
    if (filter === 'pending' && (o.work_status === 'completed' || o.work_status === 'cancelled')) return false;
    if (filter === 'completed' && o.work_status !== 'completed') return false;
    if (filter === 'overdue' && !isOverdue(o.due_date, o.work_status)) return false;
    if (filter === 'unpaid' && calculateJobRemainingAmount(o) <= 0) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        o.job_number.toLowerCase().includes(q) ||
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.phone?.includes(q) ||
        o.vehicle_number?.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('orders.title')}</h1>
        <button
          type="button"
          onClick={() => navigate('/orders/new')}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 bg-blue-600 text-white text-sm font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          {t('dashboard.new_order')}
        </button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('orders.search_placeholder')}
            className="w-full min-h-[44px] pl-9 pr-3 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <VoiceInputButton onResult={(text) => setSearch(text)} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['all', 'pending', 'overdue', 'unpaid', 'completed'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
              filter === f ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300'
            }`}
          >
            {f === 'all' && t('common.all')}
            {f === 'pending' && t('dashboard.pending_orders')}
            {f === 'overdue' && t('orders.overdue')}
            {f === 'unpaid' && t('payment_status.unpaid')}
            {f === 'completed' && t('order_status.completed')}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-gray-500 py-8 text-center">{t('common.loading')}</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-500 py-8 text-center">{t('common.no_data')}</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const paid = calculateJobPaidAmount(o.payments);
            const rem = calculateJobRemainingAmount(o);
            const overdue = isOverdue(o.due_date, o.work_status);
            return (
              <div key={o.id} className={`border rounded-lg p-3 bg-white ${overdue ? 'border-red-300 bg-red-50/20' : 'border-gray-200'}`}>
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/orders/${o.id}`} className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-gray-500">{o.job_number}</span>
                      {overdue && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-red-600 text-white rounded">
                          {t('orders.overdue')}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-gray-900 mt-0.5 truncate">{o.customer?.name || '-'}</p>
                    <p className="text-xs text-gray-600">
                      {lang === 'ta' ? o.vehicle_type?.name_ta : o.vehicle_type?.name_en} •{' '}
                      {lang === 'ta' ? o.service_type?.name_ta : o.service_type?.name_en}
                      {o.vehicle_number ? ` • ${o.vehicle_number}` : ''}
                    </p>
                  </Link>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-gray-900">{formatINR(o.total_amount)}</p>
                    {rem > 0 && <p className="text-xs font-semibold text-red-600">{t('orders.remaining_amount')}: {formatINR(rem)}</p>}
                    {paid > 0 && rem === 0 && <p className="text-xs text-green-600">{t('payment_status.fully_paid')}</p>}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-100 gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <WorkStatusBadge status={o.work_status} />
                    <PaymentStatusBadge status={calculatePaymentStatus(o)} />
                  </div>
                  <div className="flex items-center gap-2">
                    {o.due_date && <span className="text-xs text-gray-500">{formatDateIST(o.due_date, lang)}</span>}
                    {o.customer?.phone && (
                      <>
                        <a href={`tel:${o.customer.phone}`} className="p-2 border border-gray-200 rounded-lg text-gray-700" aria-label={t('common.call')}>
                          <Phone className="w-4 h-4" />
                        </a>
                        <a
                          href={`https://wa.me/91${o.customer.phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Order ${o.job_number}: ${t(`order_status.${o.work_status}`)}`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 border border-green-200 bg-green-50 rounded-lg text-green-700"
                          aria-label={t('common.whatsapp')}
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
