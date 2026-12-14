import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { enqueueOfflineAction } from '../../offline/db';
import { VehicleIcon } from '../../components/common/VehicleIcon';
import type { ServiceType, VehicleType } from '../../types/database';

const DEFAULT_AMOUNTS = [20, 30, 50, 100, 150, 200, 250, 300, 500, 1000];

export const QuickJobPage: React.FC = () => {
  const { profile, settings } = useAuth();
  const { lang, t } = useLanguage();
  const { isOnline, bumpDataVersion } = useSync();
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<ServiceType[]>([]);
  const [vehicleId, setVehicleId] = useState<string>('');
  const [serviceId, setServiceId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'partial' | 'unpaid'>('cash');
  const [partialAmount, setPartialAmount] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [savedJobId, setSavedJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const quickAmounts = settings?.quick_amounts?.length ? settings.quick_amounts : DEFAULT_AMOUNTS;

  useEffect(() => {
    if (!profile?.shop_id) return;
    Promise.all([
      supabase.from('vehicle_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true).order('sort_order'),
      supabase.from('service_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true),
    ]).then(([vRes, sRes]) => {
      if (vRes.data?.length) {
        setVehicles(vRes.data as VehicleType[]);
        setVehicleId(vRes.data[0].id);
      }
      if (sRes.data?.length) {
        setServices(sRes.data as ServiceType[]);
        const defId = settings?.default_service_id || sRes.data[0].id;
        setServiceId(defId);
      }
    });
  }, [profile?.shop_id, settings?.default_service_id]);

  const handleSave = async () => {
    if (submitting || !profile?.shop_id) return;
    const total = parseFloat(amount);
    if (!vehicleId || !serviceId || Number.isNaN(total) || total <= 0) {
      setError(t('common.required'));
      return;
    }

    let paid = 0;
    let method: 'cash' | 'upi' = 'cash';
    if (paymentMode === 'cash') {
      paid = total;
      method = 'cash';
    } else if (paymentMode === 'upi') {
      paid = total;
      method = 'upi';
    } else if (paymentMode === 'partial') {
      paid = parseFloat(partialAmount) || 0;
      method = 'cash';
    }

    setSubmitting(true);
    setError(null);
    const jobId = crypto.randomUUID();
    const idempotencyKey = `qj_${jobId}`;
    const jobNumber = `QJ-${Date.now().toString().slice(-6)}`;

    try {
      if (!isOnline) {
        await enqueueOfflineAction(
          'quick_job',
          {
            job_id: jobId,
            job_number: jobNumber,
            vehicle_type_id: vehicleId,
            service_type_id: serviceId,
            total_amount: total,
            paid_amount: paid,
            payment_method: method,
          },
          idempotencyKey
        );
      } else {
        const { error: rpcError } = await supabase.rpc('create_job_with_payment', {
          p_job_id: jobId,
          p_job_number: jobNumber,
          p_customer_id: null,
          p_vehicle_type_id: vehicleId,
          p_service_type_id: serviceId,
          p_job_type: 'quick',
          p_work_status: 'completed',
          p_total_amount: total,
          p_paid_amount: paid,
          p_payment_method: method,
          p_idempotency_key: idempotencyKey,
        });
        if (rpcError) throw rpcError;
      }

      setSavedJobId(jobId);
      setAmount('');
      setPartialAmount('');
      bumpDataVersion();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUndo = async () => {
    if (!savedJobId) return;
    await supabase.from('jobs').update({ work_status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', savedJobId);
    setSavedJobId(null);
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('quick_job.title')}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm text-gray-600 px-3 py-1.5 border border-gray-300 rounded-lg">
          {t('common.back')}
        </button>
      </div>

      {savedJobId && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-800 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
            <span>{t('quick_job.saved_success')}</span>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-white border border-red-200 px-2.5 py-1.5 rounded"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('common.undo')}
          </button>
        </div>
      )}

      {/* Step 1: Vehicle */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('quick_job.step_vehicle')}</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {vehicles.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setVehicleId(v.id)}
              className={`min-h-[64px] p-2 rounded-lg border flex flex-col items-center justify-center gap-1 ${
                vehicleId === v.id
                  ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-gray-200 bg-white text-gray-700'
              }`}
            >
              <VehicleIcon icon={v.icon} className="w-6 h-6" />
              <span className="text-xs truncate max-w-full">{lang === 'ta' ? v.name_ta : v.name_en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Service */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('quick_job.step_service')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setServiceId(s.id)}
              className={`min-h-[48px] px-3 py-2 rounded-lg border text-sm text-left ${
                serviceId === s.id
                  ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-gray-200 bg-white text-gray-800'
              }`}
            >
              {lang === 'ta' ? s.name_ta : s.name_en}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: Amount */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('quick_job.step_amount')}</p>
        <input
          type="number"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="₹ 0"
          className="w-full min-h-[56px] text-2xl font-bold px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-600 mb-2"
        />
        <div className="grid grid-cols-5 gap-2">
          {quickAmounts.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setAmount(String(amt))}
              className={`min-h-[48px] rounded-lg border text-sm font-semibold ${
                amount === String(amt)
                  ? 'border-green-600 bg-green-50 text-green-700'
                  : 'border-gray-200 bg-gray-50 text-gray-800'
              }`}
            >
              ₹{amt}
            </button>
          ))}
        </div>
      </div>

      {/* Step 4: Payment Method */}
      <div>
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('quick_job.step_payment')}</p>
        <div className="grid grid-cols-4 gap-2">
          {(['cash', 'upi', 'partial', 'unpaid'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPaymentMode(mode)}
              className={`min-h-[48px] px-2 rounded-lg border text-sm font-semibold ${
                paymentMode === mode
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-gray-200 bg-white text-gray-700'
              }`}
            >
              {t(`payment_methods.${mode}`)}
            </button>
          ))}
        </div>
        {paymentMode === 'partial' && (
          <input
            type="number"
            inputMode="numeric"
            value={partialAmount}
            onChange={(e) => setPartialAmount(e.target.value)}
            placeholder={t('quick_job.received_amount')}
            className="mt-2 w-full min-h-[48px] px-3 py-2 border border-gray-300 rounded-lg"
          />
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="button"
        disabled={submitting}
        onClick={handleSave}
        className="w-full min-h-[56px] bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-lg font-bold rounded-lg"
      >
        {submitting ? t('common.saving') : t('common.save')}
      </button>
    </div>
  );
};
