import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  ClipboardPlus,
  Clock,
  IndianRupee,
  Receipt,
  Calculator,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { formatDateIST, getTodayIST, toISTDateKey } from '../../utils/date';
import { calculateFinancialSummary, calculateJobRemainingAmount } from '../../utils/finance';
import { VehicleIcon } from '../../components/common/VehicleIcon';
import type { Expense, Job, Payment, VehicleType } from '../../types/database';

export const OperatorDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { dataVersion } = useSync();
  const navigate = useNavigate();

  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [todayJobs, setTodayJobs] = useState<Job[]>([]);
  const [pendingOrders, setPendingOrders] = useState<Job[]>([]);
  const [todayPayments, setTodayPayments] = useState<Payment[]>([]);
  const [todayExpenses, setTodayExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    const today = getTodayIST();

    const fetchData = async () => {
      setLoading(true);
      const [vtRes, jobsRes, pendingRes, payRes, expRes] = await Promise.all([
        supabase.from('vehicle_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true).order('sort_order'),
        supabase.from('jobs').select('*').eq('shop_id', profile.shop_id).neq('work_status', 'cancelled'),
        supabase.from('jobs').select('*, payments(*)').eq('shop_id', profile.shop_id).eq('job_type', 'order').not('work_status', 'in', '("completed","cancelled")'),
        supabase.from('payments').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
        supabase.from('expenses').select('*').eq('shop_id', profile.shop_id).eq('expense_date', today).eq('transaction_status', 'valid'),
      ]);

      if (vtRes.data) setVehicleTypes(vtRes.data as VehicleType[]);
      if (jobsRes.data) {
        setTodayJobs((jobsRes.data as Job[]).filter((j) => toISTDateKey(j.created_at) === today));
      }
      if (pendingRes.data) setPendingOrders(pendingRes.data as Job[]);
      if (payRes.data) {
        setTodayPayments((payRes.data as Payment[]).filter((p) => toISTDateKey(p.paid_at) === today));
      }
      if (expRes.data) setTodayExpenses(expRes.data as Expense[]);
      setLoading(false);
    };

    fetchData();
  }, [profile?.shop_id, dataVersion]);

  const summary = calculateFinancialSummary(todayJobs, todayPayments, todayExpenses);
  const totalPendingAmount = pendingOrders.reduce((acc, o) => acc + calculateJobRemainingAmount(o), 0);

  const countByVehicle = (vtId: string) => todayJobs.filter((j) => j.vehicle_type_id === vtId).length;

  const actions = [
    { label: t('dashboard.new_job'), icon: PlusCircle, to: '/jobs/quick', color: 'bg-green-600 hover:bg-green-700 text-white' },
    { label: t('dashboard.new_order'), icon: ClipboardPlus, to: '/orders/new', color: 'bg-blue-600 hover:bg-blue-700 text-white' },
    { label: t('dashboard.pending_orders'), icon: Clock, to: '/orders/pending', color: 'bg-orange-600 hover:bg-orange-700 text-white' },
    { label: t('dashboard.receive_payment'), icon: IndianRupee, to: '/payments/receive', color: 'bg-gray-900 hover:bg-gray-800 text-white' },
    { label: t('dashboard.add_expense'), icon: Receipt, to: '/expenses/add', color: 'bg-red-600 hover:bg-red-700 text-white' },
    { label: t('dashboard.todays_accounts'), icon: Calculator, to: '/closing', color: 'bg-white hover:bg-gray-50 text-gray-900 border border-gray-300' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-600">{formatDateIST(new Date(), lang)}</p>
        {loading && <span className="text-xs text-gray-400">{t('common.loading')}</span>}
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="border border-gray-200 rounded-lg p-3 bg-white">
          <p className="text-xs text-gray-600">{t('dashboard.todays_income')}</p>
          <p className="text-xl font-bold text-green-600 mt-1">{formatINR(summary.netCollections)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3 bg-white">
          <p className="text-xs text-gray-600">{t('dashboard.todays_expense')}</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatINR(summary.totalExpenses)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3 bg-white">
          <p className="text-xs text-gray-600">{t('dashboard.cash_surplus')}</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatINR(summary.cashSurplus)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3 bg-white">
          <p className="text-xs text-gray-600">{t('dashboard.todays_vehicles')}</p>
          <p className="text-xl font-bold text-blue-600 mt-1">{todayJobs.length}</p>
        </div>
        <div
          onClick={() => navigate('/orders/pending')}
          className="border border-orange-200 rounded-lg p-3 bg-orange-50/40 cursor-pointer"
        >
          <p className="text-xs text-orange-800">{t('dashboard.pending_orders')}</p>
          <p className="text-xl font-bold text-orange-600 mt-1">{pendingOrders.length}</p>
        </div>
        <div
          onClick={() => navigate('/payments/outstanding')}
          className="border border-red-200 rounded-lg p-3 bg-red-50/40 cursor-pointer"
        >
          <p className="text-xs text-red-800">{t('dashboard.pending_amount')}</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatINR(totalPendingAmount)}</p>
        </div>
      </div>

      {/* Vehicle Counts */}
      <div className="border border-gray-200 rounded-lg p-3">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {vehicleTypes.slice(0, 6).map((vt) => (
            <div key={vt.id} className="flex flex-col items-center p-2 rounded border border-gray-100 bg-gray-50">
              <VehicleIcon icon={vt.icon} className="w-6 h-6 text-gray-700" />
              <span className="text-xs font-medium text-gray-700 mt-1 truncate max-w-full">
                {lang === 'ta' ? vt.name_ta : vt.name_en}
              </span>
              <span className="text-base font-bold text-gray-900">{countByVehicle(vt.id)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Large Primary Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        {actions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.to}
              type="button"
              onClick={() => navigate(act.to)}
              className={`min-h-[64px] px-3 py-3 rounded-lg font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors ${act.color}`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-left leading-tight">{act.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
