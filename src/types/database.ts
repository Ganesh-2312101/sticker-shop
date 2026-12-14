export type UserRole = 'operator' | 'admin';
export type Language = 'ta' | 'en';
export type JobType = 'quick' | 'order';
export type WorkStatus =
  | 'order_received'
  | 'design_pending'
  | 'designing'
  | 'cutting'
  | 'ready_for_installation'
  | 'installation_in_progress'
  | 'completed'
  | 'cancelled';

export type PaymentMethod = 'cash' | 'upi';
export type PaymentType = 'full' | 'advance' | 'remaining' | 'refund';
export type PaymentStatus = 'unpaid' | 'partially_paid' | 'fully_paid' | 'refunded';

export interface Shop {
  id: string;
  shop_name: string;
  shop_logo: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  timezone: string;
}

export interface Profile {
  id: string;
  shop_id: string;
  full_name: string;
  role: UserRole;
  preferred_language: Language;
  is_active: boolean;
}

export interface VehicleType {
  id: string;
  shop_id: string;
  name_en: string;
  name_ta: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceType {
  id: string;
  shop_id: string;
  name_en: string;
  name_ta: string;
  default_price: number;
  is_active: boolean;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string;
  notes: string | null;
  created_at: string;
}

export interface Job {
  id: string;
  shop_id: string;
  job_number: string;
  customer_id: string | null;
  vehicle_type_id: string;
  service_type_id: string;
  vehicle_brand: string | null;
  vehicle_model: string | null;
  vehicle_number: string | null;
  sticker_text: string | null;
  sticker_colour: string | null;
  sticker_size: string | null;
  description: string | null;
  job_type: JobType;
  work_status: WorkStatus;
  priority: 'normal' | 'urgent';
  total_amount: number;
  due_date: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  idempotency_key: string | null;
  customer?: Customer | null;
  vehicle_type?: VehicleType;
  service_type?: ServiceType;
  payments?: Payment[];
}

export interface Payment {
  id: string;
  shop_id: string;
  job_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_type: PaymentType;
  transaction_status: 'valid' | 'cancelled' | 'reversed';
  reference_number: string | null;
  notes: string | null;
  recorded_by: string | null;
  paid_at: string;
  created_at: string;
  idempotency_key: string | null;
}

export interface ExpenseCategory {
  id: string;
  shop_id: string;
  name_en: string;
  name_ta: string;
  icon: string;
  is_active: boolean;
}

export interface Expense {
  id: string;
  shop_id: string;
  category_id: string;
  amount: number;
  payment_method: PaymentMethod;
  description: string | null;
  bill_photo_path: string | null;
  expense_date: string;
  recorded_by: string | null;
  created_at: string;
  transaction_status: 'valid' | 'cancelled';
  idempotency_key: string | null;
  category?: ExpenseCategory;
}

export interface Material {
  id: string;
  shop_id: string;
  material_name: string;
  material_type: string;
  colour: string | null;
  unit: 'rolls' | 'metres' | 'sheets' | 'pieces';
  current_stock: number;
  minimum_stock: number;
  updated_at: string;
}

export interface DailyClosing {
  id: string;
  shop_id: string;
  closing_date: string;
  opening_cash: number;
  cash_received: number;
  upi_received: number;
  cash_expenses: number;
  expected_cash: number;
  actual_cash: number;
  cash_difference: number;
  closing_notes: string | null;
  recorded_by: string | null;
  created_at: string;
  revision_number: number;
}

export interface ShopSettings {
  id: string;
  shop_id: string;
  default_language: Language;
  quick_amounts: number[];
  default_service_id: string | null;
  notification_preferences: {
    new_order: boolean;
    overdue: boolean;
    low_stock: boolean;
    daily_closing: boolean;
  };
}
