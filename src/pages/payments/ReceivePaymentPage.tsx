import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { enqueueOfflineAction } from '../../offline/db';
import { formatINR } from '../../utils/currency';
import { calculateJobRemainingAmount } from '../../utils/finance';
import type { Job } from '../../types/database';

export const ReceivePaymentPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const { isOnline, bumpDataVersion } = useSync();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedId = searchParams.get('jobId') || '';

  const [orders, setOrders] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(preselectedId);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'upi'>('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.shop_id) return;
    supabase
      .from('jobs')
      .select('*, customer:customers(*), payments(*)')
      .eq('shop_id', profile.shop_id)
      .neq('work_status', 'cancelled')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          const unpaid = (data as Job[]).filter((j) => calculateJobRemainingAmount(j) > 0);
          setOrders(unpaid);
          if (!selectedJobId && unpaid.length > 0) setSelectedJobId(unpaid[0].id);
        }
      });
  }, [profile?.shop_id, selectedJobId]);

  const selectedJob = orders.find((o) => o.id === selectedJobId);
  const maxRemaining = selectedJob ? calculateJobRemainingAmount(selectedJob) : 0;

  useEffect(() => {
    if (maxRemaining > 0 && !amount) {
      setAmount(String(maxRemaining));
    }
  }, [maxRemaining]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !selectedJob) return;
    const payNum = parseFloat(amount);
    if (Number.isNaN(payNum) || payNum <= 0 || payNum > maxRemaining) {
      setError(`Max: ${formatINR(maxRemaining)}`);
      return;
    }

    setSubmitting(true);
    setError(null);
    const idempotencyKey = `pay_${crypto.randomUUID()}`;

    try {
      if (!isOnline) {
        await enqueueOfflineAction(
          'order_payment',
          {
            job_id: selectedJob.id,
            amount: payNum,
            payment_method: method,
            payment_type: payNum >= maxRemaining ? 'remaining' : 'advance',
            notes,
          },
          idempotencyKey
        );
      } else {
        const { error: rpcErr } = await supabase.rpc('record_order_payment', {
          p_job_id: selectedJob.id,
          p_amount: payNum,
          p_payment_method: method,
          p_payment_type: payNum >= maxRemaining ? 'remaining' : 'advance',
          p_notes: notes,
          p_idempotency_key: idempotencyKey,
        });
        if (rpcErr) throw rpcErr;
      }
      bumpDataVersion();
      navigate(`/orders/${selectedJob.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('dashboard.receive_payment')}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg">
          {t('common.back')}
        </button>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.title')}</label>
        <select
          value={selectedJobId}
          onChange={(e) => {
            setSelectedJobId(e.target.value);
            setAmount('');
          }}
          className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white"
        >
          {orders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.job_number} - {o.customer?.name || 'Quick Job'} ({formatINR(calculateJobRemainingAmount(o))})
            </option>
          ))}
        </select>
      </div>

      {selectedJob && (
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex justify-between text-sm">
          <span>{t('orders.remaining_amount')}</span>
          <span className="font-bold text-red-600">{formatINR(maxRemaining)}</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('common.amount')} *</label>
        <input
          type="number"
          inputMode="numeric"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full min-h-[52px] text-xl font-bold px-3 border border-gray-300 rounded-lg"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(['cash', 'upi'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethod(m)}
            className={`min-h-[48px] rounded-lg border font-semibold ${
              method === m ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white'
            }`}
          >
            {t(`payment_methods.${m}`)}
          </button>
        ))}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('common.notes')}</label>
        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting || !selectedJob}
        className="w-full min-h-[56px] bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-bold text-lg rounded-lg"
      >
        {submitting ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
};
