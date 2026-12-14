import { describe, it, expect } from 'vitest';
import { addMoney, subtractMoney, formatINR } from '../src/utils/currency';
import {
  calculateJobPaidAmount,
  calculateJobRemainingAmount,
  calculatePaymentStatus,
  calculateFinancialSummary,
} from '../src/utils/finance';
import type { Expense, Job, Payment } from '../src/types/database';

describe('Currency & Financial Calculations', () => {
  it('avoids floating-point drift using integer paise', () => {
    expect(addMoney(0.1, 0.2)).toBe(0.3);
    expect(subtractMoney(1200, 500)).toBe(700);
    expect(formatINR(1200)).toBe('₹1,200');
  });

  it('handles Scenario 1: ₹150 quick bike job in cash', () => {
    const job: Job = {
      id: 'j1',
      shop_id: 's1',
      job_number: 'QJ-1',
      customer_id: null,
      vehicle_type_id: 'bike',
      service_type_id: 'name',
      vehicle_brand: null,
      vehicle_model: null,
      vehicle_number: null,
      sticker_text: null,
      sticker_colour: null,
      sticker_size: null,
      description: null,
      job_type: 'quick',
      work_status: 'completed',
      priority: 'normal',
      total_amount: 150,
      due_date: null,
      completed_at: '2026-12-14T10:00:00Z',
      cancelled_at: null,
      created_by: 'u1',
      created_at: '2026-12-14T10:00:00Z',
      updated_at: '2026-12-14T10:00:00Z',
      version: 1,
      idempotency_key: 'k1',
      payments: [
        {
          id: 'p1',
          shop_id: 's1',
          job_id: 'j1',
          amount: 150,
          payment_method: 'cash',
          payment_type: 'full',
          transaction_status: 'valid',
          reference_number: null,
          notes: null,
          recorded_by: 'u1',
          paid_at: '2026-12-14T10:00:00Z',
          created_at: '2026-12-14T10:00:00Z',
          idempotency_key: 'k1:init',
        },
      ],
    };

    expect(calculateJobPaidAmount(job.payments)).toBe(150);
    expect(calculateJobRemainingAmount(job)).toBe(0);
    expect(calculatePaymentStatus(job)).toBe('fully_paid');
  });

  it('handles Scenario 2 & 3: ₹1,200 car order with ₹500 advance + ₹700 remaining', () => {
    const advance: Payment = {
      id: 'p2',
      shop_id: 's1',
      job_id: 'j2',
      amount: 500,
      payment_method: 'cash',
      payment_type: 'advance',
      transaction_status: 'valid',
      reference_number: null,
      notes: null,
      recorded_by: 'u1',
      paid_at: '2026-12-14T11:00:00Z',
      created_at: '2026-12-14T11:00:00Z',
      idempotency_key: 'k2:init',
    };

    const order: Job = {
      id: 'j2',
      shop_id: 's1',
      job_number: 'ORD-1',
      customer_id: 'c1',
      vehicle_type_id: 'car',
      service_type_id: 'design',
      vehicle_brand: null,
      vehicle_model: null,
      vehicle_number: 'TN01AB1234',
      sticker_text: null,
      sticker_colour: null,
      sticker_size: null,
      description: null,
      job_type: 'order',
      work_status: 'order_received',
      priority: 'normal',
      total_amount: 1200,
      due_date: '2026-12-15',
      completed_at: null,
      cancelled_at: null,
      created_by: 'u1',
      created_at: '2026-12-14T11:00:00Z',
      updated_at: '2026-12-14T11:00:00Z',
      version: 1,
      idempotency_key: 'k2',
      payments: [advance],
    };

    expect(calculateJobRemainingAmount(order)).toBe(700);
    expect(calculatePaymentStatus(order)).toBe('partially_paid');

    const remaining: Payment = { ...advance, id: 'p3', amount: 700, payment_type: 'remaining', payment_method: 'upi' };
    order.payments = [advance, remaining];
    order.work_status = 'completed';

    expect(calculateJobRemainingAmount(order)).toBe(0);
    expect(calculatePaymentStatus(order)).toBe('fully_paid');

    const expenses: Expense[] = [
      {
        id: 'e1',
        shop_id: 's1',
        category_id: 'cat1',
        amount: 800,
        payment_method: 'cash',
        description: 'Vinyl roll',
        bill_photo_path: null,
        expense_date: '2026-12-14',
        recorded_by: 'u1',
        created_at: '2026-12-14T12:00:00Z',
        transaction_status: 'valid',
        idempotency_key: 'e1',
      },
    ];

    const summary = calculateFinancialSummary([order], [advance, remaining], expenses, 1000);
    expect(summary.receivedIncome).toBe(1200);
    expect(summary.cashCollections).toBe(500);
    expect(summary.upiCollections).toBe(700);
    expect(summary.totalExpenses).toBe(800);
    expect(summary.cashSurplus).toBe(400);
    expect(summary.expectedCashInHand).toBe(700); // 1000 opening + 500 cash - 800 cash expense
  });
});
