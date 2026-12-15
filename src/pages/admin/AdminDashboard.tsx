import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Users, Package, FileBarChart, Settings, Activity, PlusCircle, ClipboardPlus, Clock, IndianRupee, Receipt, Calculator } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { getTodayIST, toISTDateKey, isOverdue, formatTimeIST } from '../../utils/date';
import { calculateFinancialSummary, calculateJobRemainingAmount } from '../../utils/finance';
import type { Expense, Job, Payment, VehicleType } from '../../types/database';

export const AdminDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { dataVersion, lastSyncAt } = useSync();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [vehicles, setVehicles] = useState<VehicleType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.shop_id) return;
    setLoading(true);
    Promise.all([
      supabase.from('jobs').select('*, payments(*)').eq('shop_id', profile.shop_id).order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
      supabase.from('expenses').select('*').eq('shop_id', profile.shop_id).eq('transaction_status', 'valid'),
      supabase.from('vehicle_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true).order('sort_order'),
    ]).then(([jRes, pRes, eRes, vRes]) => {
      if (jRes.data) setJobs(jRes.data as Job[]);
      if (pRes.data) setPayments(pRes.data as Payment[]);
      if (eRes.data) setExpenses(eRes.data as Expense[]);
      if (vRes.data) setVehicles(vRes.data as VehicleType[]);
      setLoading(false);
    });
  }, [profile?.shop_id, dataVersion]);

  const today = getTodayIST();
  const monthPrefix = today.slice(0, 7);

  const validJobs = jobs.filter((j) => j.work_status !== 'cancelled');
  const todayJobs = validJobs.filter((j) => toISTDateKey(j.created_at) === today);
  const todayPayments = payments.filter((p) => toISTDateKey(p.paid_at) === today);
  const todayExpenses = expenses.filter((e) => e.expense_date === today);

  const monthJobs = validJobs.filter((j) => toISTDateKey(j.created_at).startsWith(monthPrefix));
  const monthPayments = payments.filter((p) => toISTDateKey(p.paid_at).startsWith(monthPrefix));
  const monthExpenses = expenses.filter((e) => e.expense_date.startsWith(monthPrefix));

  const todaySummary = calculateFinancialSummary(todayJobs, todayPayments, todayExpenses);
  const monthSummary = calculateFinancialSummary(monthJobs, monthPayments, monthExpenses);

  const pendingOrders = validJobs.filter((j) => j.job_type === 'order' && j.work_status !== 'completed');
  const overdueOrders = pendingOrders.filter((j) => isOverdue(j.due_date, j.work_status));
  const totalOutstanding = validJobs.reduce((acc, j) => acc + calculateJobRemainingAmount(j), 0);

  const vehicleChartData = vehicles.map((v) => ({
    name: lang === 'ta' ? v.name_ta : v.name_en,
    count: monthJobs.filter((j) => j.vehicle_type_id === v.id).length,
  }));

  const shopActions = [
    { to: '/jobs/quick', icon: PlusCircle, label: t('dashboard.new_job'), color: 'bg-green-600 text-white' },
    { to: '/orders/new', icon: ClipboardPlus, label: t('dashboard.new_order'), color: 'bg-blue-600 text-white' },
    { to: '/orders/pending', icon: Clock, label: t('dashboard.pending_orders'), color: 'bg-orange-600 text-white' },
    { to: '/payments/receive', icon: IndianRupee, label: t('dashboard.receive_payment'), color: 'bg-gray-900 text-white' },
    { to: '/expenses/add', icon: Receipt, label: t('dashboard.add_expense'), color: 'bg-red-600 text-white' },
    { to: '/closing', icon: Calculator, label: t('dashboard.daily_closing'), color: 'bg-white text-gray-900 border border-gray-300' },
  ];

  const quickLinks = [
    { to: '/customers', icon: Users, label: t('admin.customers') },
    { to: '/inventory', icon: Package, label: t('admin.inventory') },
    { to: '/reports', icon: FileBarChart, label: t('admin.reports') },
    { to: '/admin/logs', icon: Activity, label: t('admin.activity_logs') },
    { to: '/admin/settings', icon: Settings, label: t('admin.shop_settings') },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('common.home')} (Admin)</h1>
        <span className="text-xs text-gray-500">
          {lastSyncAt ? `${t('sync.last_sync')}: ${formatTimeIST(lastSyncAt)}` : loading ? t('common.loading') : ''}
        </span>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.todays_income')}</p>
          <p className="text-lg font-bold text-green-600">{formatINR(todaySummary.netCollections)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.todays_expense')}</p>
          <p className="text-lg font-bold text-red-600">{formatINR(todaySummary.totalExpenses)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.monthly_income')}</p>
          <p className="text-lg font-bold text-green-700">{formatINR(monthSummary.netCollections)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.monthly_expense')}</p>
          <p className="text-lg font-bold text-red-700">{formatINR(monthSummary.totalExpenses)}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.todays_vehicles')}</p>
          <p className="text-lg font-bold text-blue-600">{todayJobs.length}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.pending_orders')}</p>
          <p className="text-lg font-bold text-orange-600">{pendingOrders.length}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.overdue_orders')}</p>
          <p className="text-lg font-bold text-red-600">{overdueOrders.length}</p>
        </div>
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">{t('dashboard.pending_amount')}</p>
          <p className="text-lg font-bold text-red-600">{formatINR(totalOutstanding)}</p>
        </div>
      </div>

      {/* Shop Quick Actions (for when Admin works in shop) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {shopActions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className={`min-h-[48px] px-3 py-2 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 ${act.color}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{act.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Vehicle Count Chart */}
      <div className="border border-gray-200 rounded-lg p-3">
        <h2 className="text-sm font-bold text-gray-800 mb-3">{t('admin.analytics')} ({t('common.this_month')})</h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={vehicleChartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Admin Quick Links */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {quickLinks.map((lnk) => {
          const Icon = lnk.icon;
          return (
            <Link
              key={lnk.to}
              to={lnk.to}
              className="min-h-[48px] px-3 py-2 border border-gray-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <Icon className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">{lnk.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Recent Activity */}
      <div className="border border-gray-200 rounded-lg p-3">
        <h2 className="text-sm font-bold text-gray-800 mb-2">{t('dashboard.recent_activity')}</h2>
        <div className="divide-y divide-gray-100">
          {jobs.slice(0, 8).map((j) => (
            <Link key={j.id} to={`/orders/${j.id}`} className="py-2 flex items-center justify-between text-sm hover:bg-gray-50">
              <div>
                <span className="font-mono text-xs text-gray-500 mr-2">{j.job_number}</span>
                <span className="font-medium text-gray-800">{t(`order_status.${j.work_status}`)}</span>
              </div>
              <span className="font-bold text-gray-900">{formatINR(j.total_amount)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
