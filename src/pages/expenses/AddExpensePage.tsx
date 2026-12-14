import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { VoiceInputButton } from '../../components/common/VoiceInputButton';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { enqueueOfflineAction } from '../../offline/db';
import { getTodayIST } from '../../utils/date';
import type { ExpenseCategory } from '../../types/database';

export const AddExpensePage: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { isOnline, bumpDataVersion } = useSync();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'upi'>('cash');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayIST());
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.shop_id) return;
    supabase
      .from('expense_categories')
      .select('*')
      .eq('shop_id', profile.shop_id)
      .eq('is_active', true)
      .then(({ data }) => {
        if (data?.length) {
          setCategories(data as ExpenseCategory[]);
          setCategoryId(data[0].id);
        }
      });
  }, [profile?.shop_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile?.shop_id) return;
    const amt = parseFloat(amount);
    if (!categoryId || Number.isNaN(amt) || amt <= 0) {
      setError(t('common.required'));
      return;
    }

    setSubmitting(true);
    setError(null);
    const id = crypto.randomUUID();
    const idempotencyKey = `exp_${id}`;

    try {
      if (!isOnline) {
        await enqueueOfflineAction(
          'expense',
          {
            id,
            shop_id: profile.shop_id,
            category_id: categoryId,
            amount: amt,
            payment_method: method,
            description: description || null,
            expense_date: expenseDate,
            recorded_by: profile.id,
          },
          idempotencyKey
        );
      } else {
        const { error: insErr } = await supabase.from('expenses').insert({
          id,
          shop_id: profile.shop_id,
          category_id: categoryId,
          amount: amt,
          payment_method: method,
          description: description || null,
          expense_date: expenseDate,
          recorded_by: profile.id,
          idempotency_key: idempotencyKey,
        });
        if (insErr) throw insErr;
      }

      setSaved(true);
      setAmount('');
      setDescription('');
      bumpDataVersion();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('expenses.add_expense')}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg">
          {t('common.back')}
        </button>
      </div>

      {saved && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-800 text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-green-600" />
          <span>{t('expenses.saved_success')}</span>
        </div>
      )}

      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('expenses.category')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={`min-h-[48px] px-3 py-2 rounded-lg border text-sm text-left ${
                categoryId === c.id
                  ? 'border-red-600 bg-red-50 text-red-700 font-semibold'
                  : 'border-gray-200 bg-white text-gray-800'
              }`}
            >
              {lang === 'ta' ? c.name_ta : c.name_en}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('common.amount')} *</label>
        <input
          type="number"
          inputMode="numeric"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="₹ 0"
          className="w-full min-h-[52px] text-2xl font-bold px-3 border border-gray-300 rounded-lg"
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('common.date')}</label>
          <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('expenses.description')}</label>
          <div className="flex gap-1.5">
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="flex-1 min-h-[48px] px-3 border border-gray-300 rounded-lg" />
            <VoiceInputButton onResult={(text) => setDescription(text)} />
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[56px] bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-lg rounded-lg"
      >
        {submitting ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
};
