import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Phone, IndianRupee } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { useSync } from '../../contexts/SyncContext';
import { formatINR } from '../../utils/currency';
import { formatDateIST } from '../../utils/date';
import { calculateJobPaidAmount, calculateJobRemainingAmount, calculatePaymentStatus } from '../../utils/finance';
import { WorkStatusBadge, PaymentStatusBadge } from '../../components/common/StatusBadge';
import type { Job, WorkStatus } from '../../types/database';

const STATUS_FLOW: WorkStatus[] = [
  'order_received',
  'design_pending',
  'designing',
  'cutting',
  'ready_for_installation',
  'installation_in_progress',
  'completed',
  'cancelled',
];

export const OrderDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { lang, t } = useLanguage();
  const { bumpDataVersion, dataVersion } = useSync();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Job | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    supabase
      .from('jobs')
      .select('*, customer:customers(*), vehicle_type:vehicle_types(*), service_type:service_types(*), payments(*)')
      .eq('id', id)
      .single()
      .then(async ({ data }) => {
        if (data) {
          setOrder(data as Job);
          const { data: photos } = await supabase.from('job_photos').select('storage_path').eq('job_id', id);
          if (photos?.length) {
            const urls = await Promise.all(
              photos.map(async (p) => {
                const { data: signed } = await supabase.storage.from('shop-photos').createSignedUrl(p.storage_path, 3600);
                return signed?.signedUrl || '';
              })
            );
            setPhotoUrls(urls.filter(Boolean));
          }
        }
        setLoading(false);
      });
  }, [id, dataVersion]);

  const updateStatus = async (nextStatus: WorkStatus) => {
    if (!order || updating) return;
    setUpdating(true);
    await supabase
      .from('jobs')
      .update({
        work_status: nextStatus,
        completed_at: nextStatus === 'completed' ? new Date().toISOString() : order.completed_at,
        cancelled_at: nextStatus === 'cancelled' ? new Date().toISOString() : order.cancelled_at,
        version: order.version + 1,
      })
      .eq('id', order.id);
    bumpDataVersion();
    setUpdating(false);
  };

  if (loading) return <p className="text-sm text-gray-500 py-8 text-center">{t('common.loading')}</p>;
  if (!order) return <p className="text-sm text-gray-500 py-8 text-center">{t('common.no_data')}</p>;

  const paid = calculateJobPaidAmount(order.payments);
  const remaining = calculateJobRemainingAmount(order);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-mono text-gray-500">{order.job_number}</span>
          <h1 className="text-lg font-bold text-gray-900">{order.customer?.name || '-'}</h1>
        </div>
        <button type="button" onClick={() => navigate(-1)} className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg">
          {t('common.back')}
        </button>
      </div>

      <div className="border border-gray-200 rounded-lg p-3 space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <WorkStatusBadge status={order.work_status} />
          <PaymentStatusBadge status={calculatePaymentStatus(order)} />
        </div>
        <p className="text-gray-700">
          {lang === 'ta' ? order.vehicle_type?.name_ta : order.vehicle_type?.name_en} •{' '}
          {lang === 'ta' ? order.service_type?.name_ta : order.service_type?.name_en}
        </p>
        {order.vehicle_number && <p className="font-mono text-gray-800">{order.vehicle_number}</p>}
        {order.sticker_text && <p className="text-gray-800">{t('orders.sticker_text')}: {order.sticker_text}</p>}
        {order.description && <p className="text-gray-600">{order.description}</p>}
        {order.due_date && <p className="text-gray-600">{t('orders.due_date')}: {formatDateIST(order.due_date, lang)}</p>}
        {order.customer?.phone && (
          <a href={`tel:${order.customer.phone}`} className="inline-flex items-center gap-1.5 text-blue-600 font-semibold pt-1">
            <Phone className="w-4 h-4" />
            {order.customer.phone}
          </a>
        )}
      </div>

      {/* Financials */}
      <div className="border border-gray-200 rounded-lg p-3 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">{t('orders.total_amount')}</span>
          <span className="font-bold">{formatINR(order.total_amount)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">{t('orders.advance_amount')}</span>
          <span className="font-bold text-green-600">{formatINR(paid)}</span>
        </div>
        <div className="flex justify-between text-sm border-t border-gray-100 pt-2">
          <span className="font-semibold">{t('orders.remaining_amount')}</span>
          <span className="font-bold text-red-600">{formatINR(remaining)}</span>
        </div>
        {remaining > 0 && order.work_status !== 'cancelled' && (
          <button
            type="button"
            onClick={() => navigate(`/payments/receive?jobId=${order.id}`)}
            className="w-full min-h-[48px] mt-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg flex items-center justify-center gap-2"
          >
            <IndianRupee className="w-4 h-4" />
            {t('dashboard.receive_payment')}
          </button>
        )}
      </div>

      {/* Status Update */}
      <div className="border border-gray-200 rounded-lg p-3">
        <p className="text-sm font-semibold text-gray-700 mb-2">{t('common.status')}</p>
        <div className="grid grid-cols-2 gap-2">
          {STATUS_FLOW.map((st) => (
            <button
              key={st}
              type="button"
              disabled={updating}
              onClick={() => updateStatus(st)}
              className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-xs font-semibold ${
                order.work_status === st
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-gray-200 bg-white text-gray-700'
              }`}
            >
              {t(`order_status.${st}`)}
            </button>
          ))}
        </div>
      </div>

      {photoUrls.length > 0 && (
        <div className="border border-gray-200 rounded-lg p-3">
          <p className="text-sm font-semibold text-gray-700 mb-2">{t('orders.reference_photo')}</p>
          <div className="grid grid-cols-2 gap-2">
            {photoUrls.map((url, idx) => (
              <img key={idx} src={url} alt="Order reference" className="w-full h-40 object-cover rounded border border-gray-200" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
