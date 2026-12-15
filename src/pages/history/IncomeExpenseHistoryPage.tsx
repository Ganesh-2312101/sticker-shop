import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { formatDateIST, formatTimeIST } from '../../utils/date';
import type { Expense, Payment } from '../../types/database';

export const IncomeExpenseHistoryPage: React.FC<{ defaultTab?: 'income' | 'expense' }> = ({ defaultTab = 'income' }) => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { dataVersion, bumpDataVersion } = useSync();

  const [tab, setTab] = useState<'income' | 'expense'>(defaultTab);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    setLoading(true);
    Promise.all([
      supabase.from('payments').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid').order('paid_at', { ascending: false }).limit(100),
      supabase.from('expenses').select('*, category:expense_categories(*)').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid').order('expense_date', { ascending: false }).limit(100),
    ]).then(([pRes, eRes]) => {
      if (pRes.data) setPayments(pRes.data as Payment[]);
      if (eRes.data) setExpenses(eRes.data as Expense[]);
      setLoading(false);
    });
  }, [profile?.shop_id, dataVersion]);

  const deletePayment = async (p: Payment) => {
    if (!window.confirm(t('common.confirm') + '?')) return;
    await supabase.from('payments').update({ transaction_status: 'cancelled' }).eq('id', p.id);
    if (p.payment_type === 'full') {
      await supabase
        .from('jobs')
        .update({ work_status: 'cancelled', cancelled_at: new Date().toISOString() })
        .eq('id', p.job_id);
    }
    bumpDataVersion();
  };

  const deleteExpense = async (e: Expense) => {
    if (!window.confirm(t('common.confirm') + '?')) return;
    await supabase.from('expenses').update({ transaction_status: 'cancelled' }).eq('id', e.id);
    bumpDataVersion();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">{t('common.history')}</h1>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab('income')}
          className={`min-h-[44px] rounded-lg border font-semibold text-sm ${
            tab === 'income' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300'
          }`}
        >
          {t('dashboard.todays_income')}
        </button>
        <button
          type="button"
          onClick={() => setTab('expense')}
          className={`min-h-[44px] rounded-lg border font-semibold text-sm ${
            tab === 'expense' ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-700 border-gray-300'
          }`}
        >
          {t('expenses.title')}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500 text-center py-8">{t('common.loading')}</p>
      ) : tab === 'income' ? (
        <div className="space-y-2">
          {payments.map((p) => (
            <div key={p.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between bg-white">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {t(`payment_methods.${p.payment_method}`)} • {p.payment_type}
                </p>
                <p className="text-xs text-gray-500">
                  {formatDateIST(p.paid_at, lang)} {formatTimeIST(p.paid_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`font-bold ${p.payment_type === 'refund' ? 'text-red-600' : 'text-green-600'}`}>
                  {p.payment_type === 'refund' ? '-' : '+'}{formatINR(p.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => deletePayment(p)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {expenses.map((e) => (
            <div key={e.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between bg-white">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {lang === 'ta' ? e.category?.name_ta : e.category?.name_en}
                </p>
                <p className="text-xs text-gray-500">
                  {formatDateIST(e.expense_date, lang)} • {t(`payment_methods.${e.payment_method}`)}
                  {e.description ? ` • ${e.description}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-red-600">-{formatINR(e.amount)}</span>
                <button
                  type="button"
                  onClick={() => deleteExpense(e)}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
