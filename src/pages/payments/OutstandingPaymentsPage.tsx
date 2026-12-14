import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IndianRupee } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { calculateJobRemainingAmount } from '../../utils/finance';
import type { Job } from '../../types/database';

export const OutstandingPaymentsPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const { dataVersion } = useSync();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    setLoading(true);
    supabase
      .from('jobs')
      .select('*, customer:customers(*), payments(*)')
      .eq('shop_id', profile.shop_id)
      .neq('work_status', 'cancelled')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          setOrders((data as Job[]).filter((j) => calculateJobRemainingAmount(j) > 0));
        }
        setLoading(false);
      });
  }, [profile?.shop_id, dataVersion]);

  const totalOutstanding = orders.reduce((acc, o) => acc + calculateJobRemainingAmount(o), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('dashboard.pending_amount')}</h1>
        <span className="text-lg font-bold text-red-600">{formatINR(totalOutstanding)}</span>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.loading')}</p>
      ) : orders.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.no_data')}</p>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => {
            const rem = calculateJobRemainingAmount(o);
            return (
              <div key={o.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between bg-white">
                <div>
                  <p className="font-bold text-gray-900">{o.customer?.name || o.job_number}</p>
                  <p className="text-xs text-gray-500">{o.job_number} {o.customer?.phone ? `• ${o.customer.phone}` : ''}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-red-600">{formatINR(rem)}</span>
                  <button
                    type="button"
                    onClick={() => navigate(`/payments/receive?jobId=${o.id}`)}
                    className="min-h-[40px] px-3 bg-green-600 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    {t('common.save')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
