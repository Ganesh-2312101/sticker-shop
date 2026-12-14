import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatINR } from '../../utils/currency';
import { getTodayIST, toISTDateKey } from '../../utils/date';
import { calculateFinancialSummary } from '../../utils/finance';
import type { Expense, Job, Payment } from '../../types/database';

export const ReportsPage: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();

  const today = getTodayIST();
  const [fromDate, setFromDate] = useState(today.slice(0, 7) + '-01');
  const [toDate, setToDate] = useState(today);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  useEffect(() => {
    if (!profile?.shop_id) return;
    Promise.all([
      supabase.from('jobs').select('*, payments(*)').eq('shop_id', profile.shop_id).neq('work_status', 'cancelled'),
      supabase.from('payments').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
      supabase.from('expenses').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
    ]).then(([jRes, pRes, eRes]) => {
      if (jRes.data) setJobs(jRes.data as Job[]);
      if (pRes.data) setPayments(pRes.data as Payment[]);
      if (eRes.data) setExpenses(eRes.data as Expense[]);
    });
  }, [profile?.shop_id]);

  const fJobs = jobs.filter((j) => {
    const d = toISTDateKey(j.created_at);
    return d >= fromDate && d <= toDate;
  });
  const fPayments = payments.filter((p) => {
    const d = toISTDateKey(p.paid_at);
    return d >= fromDate && d <= toDate;
  });
  const fExpenses = expenses.filter((e) => e.expense_date >= fromDate && e.expense_date <= toDate);

  const summary = calculateFinancialSummary(fJobs, fPayments, fExpenses);

  const exportCSV = () => {
    const rows = [
      ['Metric', 'Amount (INR)'],
      ['Total Job Value', summary.totalJobValue],
      ['Received Income', summary.receivedIncome],
      ['Cash Collections', summary.cashCollections],
      ['UPI Collections', summary.upiCollections],
      ['Total Expenses', summary.totalExpenses],
      ['Cash Surplus', summary.cashSurplus],
      ['Outstanding Amount', summary.outstandingAmount],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sticker-shop-report-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-lg font-bold text-gray-900">{t('admin.reports')}</h1>
        <div className="flex gap-2">
          <button type="button" onClick={exportCSV} className="min-h-[40px] px-3 border border-gray-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" />
            {t('common.export_csv')}
          </button>
          <button type="button" onClick={() => window.print()} className="min-h-[40px] px-3 border border-gray-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5">
            <Printer className="w-4 h-4" />
            {t('common.print_pdf')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-600 mb-1">From</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full min-h-[44px] px-3 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">To</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full min-h-[44px] px-3 border border-gray-300 rounded-lg text-sm" />
        </div>
      </div>

      <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 bg-white text-sm">
        <div className="p-3 flex justify-between"><span>{t('dashboard.todays_vehicles')}</span><span className="font-bold">{fJobs.length}</span></div>
        <div className="p-3 flex justify-between"><span>Total Job Value</span><span className="font-bold">{formatINR(summary.totalJobValue)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.todays_income')}</span><span className="font-bold text-green-600">{formatINR(summary.netCollections)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.cash_collections')}</span><span className="font-bold">{formatINR(summary.cashCollections)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.upi_collections')}</span><span className="font-bold">{formatINR(summary.upiCollections)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.todays_expense')}</span><span className="font-bold text-red-600">{formatINR(summary.totalExpenses)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.cash_surplus')}</span><span className="font-bold text-gray-900">{formatINR(summary.cashSurplus)}</span></div>
        <div className="p-3 flex justify-between"><span>{t('dashboard.pending_amount')}</span><span className="font-bold text-red-600">{formatINR(summary.outstandingAmount)}</span></div>
      </div>
    </div>
  );
};
