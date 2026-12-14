import type { Expense, Job, Payment, PaymentStatus } from '../types/database';
import { addMoney, fromPaise, subtractMoney, sumMoney, toPaise } from './currency';

export function getValidPayments(payments: Payment[] = []): Payment[] {
  return payments.filter((p) => p.transaction_status === 'valid');
}

export function calculateJobPaidAmount(payments: Payment[] = []): number {
  const valid = getValidPayments(payments);
  const netPaise = valid.reduce((acc, p) => {
    const pPaise = toPaise(p.amount);
    return p.payment_type === 'refund' ? acc - pPaise : acc + pPaise;
  }, 0);
  return Math.max(0, fromPaise(netPaise));
}

export function calculateJobRemainingAmount(job: Job): number {
  if (job.work_status === 'cancelled') return 0;
  const paid = calculateJobPaidAmount(job.payments);
  return Math.max(0, subtractMoney(job.total_amount, paid));
}

export function calculatePaymentStatus(job: Job): PaymentStatus {
  const valid = getValidPayments(job.payments);
  if (valid.some((p) => p.payment_type === 'refund') && calculateJobPaidAmount(valid) === 0) {
    return 'refunded';
  }
  const paid = calculateJobPaidAmount(valid);
  if (paid <= 0) return 'unpaid';
  if (toPaise(paid) >= toPaise(job.total_amount)) return 'fully_paid';
  return 'partially_paid';
}

export interface FinancialSummary {
  totalJobValue: number;
  completedJobValue: number;
  receivedIncome: number;
  refunds: number;
  netCollections: number;
  cashCollections: number;
  upiCollections: number;
  totalExpenses: number;
  cashExpenses: number;
  upiExpenses: number;
  cashSurplus: number;
  expectedCashInHand: number;
  outstandingAmount: number;
}

export function calculateFinancialSummary(
  jobs: Job[],
  payments: Payment[],
  expenses: Expense[],
  openingCash = 0
): FinancialSummary {
  const validJobs = jobs.filter((j) => j.work_status !== 'cancelled');
  const totalJobValue = sumMoney(validJobs.map((j) => j.total_amount));
  const completedJobValue = sumMoney(
    validJobs.filter((j) => j.work_status === 'completed').map((j) => j.total_amount)
  );

  const validPayments = getValidPayments(payments);
  const incomePayments = validPayments.filter((p) => p.payment_type !== 'refund');
  const refundPayments = validPayments.filter((p) => p.payment_type === 'refund');

  const receivedIncome = sumMoney(incomePayments.map((p) => p.amount));
  const refunds = sumMoney(refundPayments.map((p) => p.amount));
  const netCollections = subtractMoney(receivedIncome, refunds);

  const cashCollections = subtractMoney(
    sumMoney(incomePayments.filter((p) => p.payment_method === 'cash').map((p) => p.amount)),
    sumMoney(refundPayments.filter((p) => p.payment_method === 'cash').map((p) => p.amount))
  );
  const upiCollections = subtractMoney(
    sumMoney(incomePayments.filter((p) => p.payment_method === 'upi').map((p) => p.amount)),
    sumMoney(refundPayments.filter((p) => p.payment_method === 'upi').map((p) => p.amount))
  );

  const validExpenses = expenses.filter((e) => e.transaction_status === 'valid');
  const totalExpenses = sumMoney(validExpenses.map((e) => e.amount));
  const cashExpenses = sumMoney(
    validExpenses.filter((e) => e.payment_method === 'cash').map((e) => e.amount)
  );
  const upiExpenses = sumMoney(
    validExpenses.filter((e) => e.payment_method === 'upi').map((e) => e.amount)
  );

  const cashSurplus = subtractMoney(netCollections, totalExpenses);
  const expectedCashInHand = subtractMoney(addMoney(openingCash, cashCollections), cashExpenses);
  const outstandingAmount = sumMoney(validJobs.map((j) => calculateJobRemainingAmount(j)));

  return {
    totalJobValue,
    completedJobValue,
    receivedIncome,
    refunds,
    netCollections,
    cashCollections,
    upiCollections,
    totalExpenses,
    cashExpenses,
    upiExpenses,
    cashSurplus,
    expectedCashInHand,
    outstandingAmount,
  };
}
