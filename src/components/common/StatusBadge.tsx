import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { WorkStatus, PaymentStatus } from '../../types/database';

export const WorkStatusBadge: React.FC<{ status: WorkStatus }> = ({ status }) => {
  const { t } = useLanguage();
  const styles: Record<WorkStatus, string> = {
    order_received: 'bg-blue-50 text-blue-700 border-blue-200',
    design_pending: 'bg-orange-50 text-orange-700 border-orange-200',
    designing: 'bg-orange-50 text-orange-700 border-orange-200',
    cutting: 'bg-orange-50 text-orange-700 border-orange-200',
    ready_for_installation: 'bg-blue-50 text-blue-700 border-blue-200',
    installation_in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium border ${styles[status]}`}>
      {t(`order_status.${status}`)}
    </span>
  );
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const { t } = useLanguage();
  const styles: Record<PaymentStatus, string> = {
    unpaid: 'bg-red-50 text-red-700 border-red-200',
    partially_paid: 'bg-orange-50 text-orange-700 border-orange-200',
    fully_paid: 'bg-green-50 text-green-700 border-green-200',
    refunded: 'bg-gray-100 text-gray-700 border-gray-300',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium border ${styles[status]}`}>
      {t(`payment_status.${status}`)}
    </span>
  );
};
