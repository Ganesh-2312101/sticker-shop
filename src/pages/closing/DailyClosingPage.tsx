import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR, subtractMoney } from '../../utils/currency';
import { getTodayIST, toISTDateKey } from '../../utils/date';
import { calculateFinancialSummary } from '../../utils/finance';
import type { Expense, Job, Payment } from '../../types/database';

export const DailyClosingPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const { dataVersion, bumpDataVersion } = useSync();

  const [todayJobs, setTodayJobs] = useState<Job[]>([]);
  const [todayPayments, setTodayPayments] = useState<Payment[]>([]);
  const [todayExpenses, setTodayExpenses] = useState<Expense[]>([]);
  const [openingCash, setOpeningCash] = useState('0');
  const [actualCash, setActualCash] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  const today = getTodayIST();

  useEffect(() => {
    if (!profile?.shop_id) return;
    Promise.all([
      supabase.from('jobs').select('*').eq('shop_id', profile.shop_id).neq('work_status', 'cancelled'),
      supabase.from('payments').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
      supabase.from('expenses').select('*').eq('shop_id', profile.shop_id).eq('expense_date', today).eq('transaction_status', 'valid'),
    ]).then(([jRes, pRes, eRes]) => {
      if (jRes.data) setTodayJobs((jRes.data as Job[]).filter((j) => toISTDateKey(j.created_at) === today));
      if (pRes.data) setTodayPayments((pRes.data as Payment[]).filter((p) => toISTDateKey(p.paid_at) === today));
      if (eRes.data) setTodayExpenses(eRes.data as Expense[]);
    });
  }, [profile?.shop_id, today, dataVersion]);

  const openNum = parseFloat(openingCash) || 0;
  const summary = calculateFinancialSummary(todayJobs, todayPayments, todayExpenses, openNum);
  const actualNum = parseFloat(actualCash) || 0;
  const diff = actualCash ? subtractMoney(actualNum, summary.expectedCashInHand) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile?.shop_id) return;
    setSubmitting(true);

    const { data: existing } = await supabase
      .from('daily_closings')
      .select('revision_number')
      .eq('shop_id', profile.shop_id)
      .eq('closing_date', today)
      .order('revision_number', { ascending: false })
      .limit(1);

    const rev = existing?.length ? existing[0].revision_number + 1 : 1;

    const { error } = await supabase.from('daily_closings').insert({
      shop_id: profile.shop_id,
      closing_date: today,
      opening_cash: openNum,
      cash_received: summary.cashCollections,
      upi_received: summary.upiCollections,
      cash_expenses: summary.cashExpenses,
      expected_cash: summary.expectedCashInHand,
      actual_cash: actualNum,
      cash_difference: diff,
      closing_notes: notes || null,
      recorded_by: profile.id,
      revision_number: rev,
    });

    setSubmitting(false);
    if (!error) {
      setSaved(true);
      bumpDataVersion();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('closing.title')}</h1>

      {saved && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-800 text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-green-600" />
          <span>{t('closing.saved_success')}</span>
        </div>
      )}

      <div className="border border-gray-200 rounded-lg p-3 space-y-2 text-sm bg-white">
        <div className="flex justify-between">
          <span className="text-gray-600">{t('dashboard.todays_vehicles')}</span>
          <span className="font-bold">{todayJobs.length}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">{t('dashboard.cash_collections')}</span>
          <span className="font-bold text-green-600">{formatINR(summary.cashCollections)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">{t('dashboard.upi_collections')}</span>
          <span className="font-bold text-blue-600">{formatINR(summary.upiCollections)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">{t('dashboard.todays_expense')} (Cash)</span>
          <span className="font-bold text-red-600">{formatINR(summary.cashExpenses)}</span>
        </div>
        <div className="flex justify-between border-t border-gray-100 pt-2">
          <span className="font-semibold">{t('closing.expected_cash')}</span>
          <span className="font-bold text-gray-900">{formatINR(summary.expectedCashInHand)}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('closing.opening_cash')}</label>
          <input type="number" inputMode="numeric" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('closing.actual_cash')} *</label>
          <input type="number" inputMode="numeric" required value={actualCash} onChange={(e) => setActualCash(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg font-bold" />
        </div>
      </div>

      {actualCash && (
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex justify-between text-sm font-semibold">
          <span>{t('closing.difference')}</span>
          <span className={diff === 0 ? 'text-green-600' : 'text-red-600'}>{formatINR(diff)}</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('closing.closing_notes')}</label>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg" />
      </div>

      <button type="submit" disabled={submitting} className="w-full min-h-[56px] bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-lg">
        {submitting ? t('common.saving') : t('closing.submit_closing')}
      </button>
    </form>
  );
};
