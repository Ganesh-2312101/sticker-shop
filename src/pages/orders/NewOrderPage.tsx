import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { VoiceInputButton } from '../../components/common/VoiceInputButton';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { compressImage } from '../../utils/image';
import { formatINR, subtractMoney } from '../../utils/currency';
import { getTodayIST } from '../../utils/date';
import type { ServiceType, VehicleType } from '../../types/database';

export const NewOrderPage: React.FC = () => {
  const { profile } = useAuth();
  const { lang, t } = useLanguage();
  const { bumpDataVersion } = useSync();
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<ServiceType[]>([]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [vehicleTypeId, setVehicleTypeId] = useState('');
  const [serviceTypeId, setServiceTypeId] = useState('');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [stickerText, setStickerText] = useState('');
  const [stickerColour, setStickerColour] = useState('');
  const [stickerSize, setStickerSize] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(getTodayIST());
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');
  const [totalAmount, setTotalAmount] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [refPhoto, setRefPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.shop_id) return;
    Promise.all([
      supabase.from('vehicle_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true).order('sort_order'),
      supabase.from('service_types').select('*').eq('shop_id', profile.shop_id).eq('is_active', true),
    ]).then(([vRes, sRes]) => {
      if (vRes.data?.length) {
        setVehicles(vRes.data as VehicleType[]);
        setVehicleTypeId(vRes.data[0].id);
      }
      if (sRes.data?.length) {
        setServices(sRes.data as ServiceType[]);
        setServiceTypeId(sRes.data[0].id);
      }
    });
  }, [profile?.shop_id]);

  const totalNum = parseFloat(totalAmount) || 0;
  const advNum = parseFloat(advanceAmount) || 0;
  const remaining = Math.max(0, subtractMoney(totalNum, advNum));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !profile?.shop_id) return;
    if (!customerName.trim() || !customerPhone.trim() || totalNum <= 0) {
      setError(t('common.required'));
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Find or create customer
      let customerId: string | null = null;
      const { data: existingCust } = await supabase
        .from('customers')
        .select('id')
        .eq('shop_id', profile.shop_id)
        .eq('phone', customerPhone.trim())
        .maybeSingle();

      if (existingCust) {
        customerId = existingCust.id;
      } else {
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert({ shop_id: profile.shop_id, name: customerName.trim(), phone: customerPhone.trim() })
          .select('id')
          .single();
        if (custErr) throw custErr;
        customerId = newCust.id;
      }

      const jobId = crypto.randomUUID();
      const jobNumber = `ORD-${Date.now().toString().slice(-6)}`;

      const { error: rpcErr } = await supabase.rpc('create_job_with_payment', {
        p_job_id: jobId,
        p_job_number: jobNumber,
        p_customer_id: customerId,
        p_vehicle_type_id: vehicleTypeId,
        p_service_type_id: serviceTypeId,
        p_job_type: 'order',
        p_work_status: 'order_received',
        p_total_amount: totalNum,
        p_paid_amount: advNum,
        p_payment_method: paymentMethod,
        p_idempotency_key: `ord_${jobId}`,
        p_vehicle_brand: vehicleBrand || null,
        p_vehicle_model: null,
        p_vehicle_number: vehicleNumber || null,
        p_sticker_text: stickerText || null,
        p_sticker_colour: stickerColour || null,
        p_sticker_size: stickerSize || null,
        p_description: description || null,
        p_priority: priority,
        p_due_date: dueDate || null,
      });
      if (rpcErr) throw rpcErr;

      if (refPhoto) {
        const compressed = await compressImage(refPhoto);
        const path = `${profile.shop_id}/${jobId}/ref_${Date.now()}.jpg`;
        const { error: upErr } = await supabase.storage.from('shop-photos').upload(path, compressed, { contentType: 'image/jpeg' });
        if (!upErr) {
          await supabase.from('job_photos').insert({
            shop_id: profile.shop_id,
            job_id: jobId,
            storage_path: path,
            photo_type: 'reference',
          });
        }
      }

      bumpDataVersion();
      navigate(`/orders/${jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">{t('orders.new_order')}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg">
          {t('common.back')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.customer_name')} *</label>
          <div className="flex gap-1.5">
            <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="flex-1 min-h-[48px] px-3 border border-gray-300 rounded-lg" />
            <VoiceInputButton onResult={(text) => setCustomerName(text)} />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.customer_phone')} *</label>
          <input type="tel" required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.vehicle_type')}</label>
          <select value={vehicleTypeId} onChange={(e) => setVehicleTypeId(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{lang === 'ta' ? v.name_ta : v.name_en}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('quick_job.step_service')}</label>
          <select value={serviceTypeId} onChange={(e) => setServiceTypeId(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white">
            {services.map((s) => (
              <option key={s.id} value={s.id}>{lang === 'ta' ? s.name_ta : s.name_en}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.vehicle_number')}</label>
          <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="TN 01 AB 1234" className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.vehicle_brand')}</label>
          <input type="text" value={vehicleBrand} onChange={(e) => setVehicleBrand(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.sticker_text')}</label>
          <div className="flex gap-1.5">
            <input type="text" value={stickerText} onChange={(e) => setStickerText(e.target.value)} className="flex-1 min-h-[48px] px-3 border border-gray-300 rounded-lg" />
            <VoiceInputButton onResult={(text) => setStickerText(text)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.sticker_colour')}</label>
            <input type="text" value={stickerColour} onChange={(e) => setStickerColour(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.sticker_size')}</label>
            <input type="text" value={stickerSize} onChange={(e) => setStickerSize(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.due_date')}</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.priority')}</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value as 'normal' | 'urgent')} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white">
            <option value="normal">{t('orders.normal')}</option>
            <option value="urgent">{t('orders.urgent')}</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.design_requirements')}</label>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg" />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.reference_photo')}</label>
        <label className="flex items-center justify-center gap-2 min-h-[48px] border border-dashed border-gray-400 rounded-lg cursor-pointer bg-gray-50 text-sm text-gray-700">
          <Camera className="w-5 h-5" />
          <span>{refPhoto ? refPhoto.name : t('orders.reference_photo')}</span>
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setRefPhoto(e.target.files?.[0] || null)} />
        </label>
      </div>

      <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.total_amount')} *</label>
            <input type="number" inputMode="numeric" required value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white font-bold" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('orders.advance_amount')}</label>
            <input type="number" inputMode="numeric" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} className="w-full min-h-[48px] px-3 border border-gray-300 rounded-lg bg-white font-bold" />
          </div>
        </div>
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>{t('orders.remaining_amount')}:</span>
          <span className="text-red-600 text-base">{formatINR(remaining)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['cash', 'upi'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setPaymentMethod(m)} className={`min-h-[48px] rounded-lg border font-semibold ${paymentMethod === m ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white'}`}>
              {t(`payment_methods.${m}`)}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={submitting} className="w-full min-h-[56px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-lg rounded-lg">
        {submitting ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
};
