-- Sticker Shop Manager: Initial Normalized Schema, RLS & Atomic RPCs
-- Timezone: Asia/Kolkata | Currency: INR (NUMERIC(12,2))

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Shops
CREATE TABLE public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_name TEXT NOT NULL DEFAULT 'Sri Murugan Sticker Shop',
  shop_logo TEXT,
  phone TEXT,
  address TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Profiles (linked to auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('operator', 'admin')),
  preferred_language TEXT NOT NULL DEFAULT 'ta' CHECK (preferred_language IN ('ta', 'en')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Vehicle Types
CREATE TABLE public.vehicle_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'car',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- 4. Service Types
CREATE TABLE public.service_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  default_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- 5. Customers
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_customers_shop_phone ON public.customers(shop_id, phone);

-- 6. Jobs (Quick Jobs & Detailed Custom Orders)
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  job_number TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  vehicle_type_id UUID NOT NULL REFERENCES public.vehicle_types(id),
  service_type_id UUID NOT NULL REFERENCES public.service_types(id),
  vehicle_brand TEXT,
  vehicle_model TEXT,
  vehicle_number TEXT,
  sticker_text TEXT,
  sticker_colour TEXT,
  sticker_size TEXT,
  description TEXT,
  job_type TEXT NOT NULL CHECK (job_type IN ('quick', 'order')),
  work_status TEXT NOT NULL DEFAULT 'completed' CHECK (
    work_status IN (
      'order_received',
      'design_pending',
      'designing',
      'cutting',
      'ready_for_installation',
      'installation_in_progress',
      'completed',
      'cancelled'
    )
  ),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INT NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE
);
CREATE INDEX idx_jobs_shop_created ON public.jobs(shop_id, created_at DESC);
CREATE INDEX idx_jobs_shop_status ON public.jobs(shop_id, work_status);
CREATE INDEX idx_jobs_shop_number ON public.jobs(shop_id, job_number);

-- 7. Job Photos
CREATE TABLE public.job_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  photo_type TEXT NOT NULL CHECK (photo_type IN ('reference', 'vehicle')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Payments
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi')),
  payment_type TEXT NOT NULL CHECK (payment_type IN ('full', 'advance', 'remaining', 'refund')),
  transaction_status TEXT NOT NULL DEFAULT 'valid' CHECK (transaction_status IN ('valid', 'cancelled', 'reversed')),
  reference_number TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  idempotency_key TEXT UNIQUE
);
CREATE INDEX idx_payments_shop_paid ON public.payments(shop_id, paid_at DESC);
CREATE INDEX idx_payments_job ON public.payments(job_id);

-- 9. Expense Categories
CREATE TABLE public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'receipt',
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- 10. Expenses
CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.expense_categories(id),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi')),
  description TEXT,
  bill_photo_path TEXT,
  expense_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  recorded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  transaction_status TEXT NOT NULL DEFAULT 'valid' CHECK (transaction_status IN ('valid', 'cancelled')),
  idempotency_key TEXT UNIQUE
);
CREATE INDEX idx_expenses_shop_date ON public.expenses(shop_id, expense_date DESC);

-- 11. Materials
CREATE TABLE public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  material_name TEXT NOT NULL,
  material_type TEXT NOT NULL,
  colour TEXT,
  unit TEXT NOT NULL CHECK (unit IN ('rolls', 'metres', 'sheets', 'pieces')),
  current_stock NUMERIC(12,2) NOT NULL DEFAULT 0,
  minimum_stock NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Stock Movements
CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  expense_id UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('purchase', 'usage', 'waste', 'adjustment')),
  quantity NUMERIC(12,2) NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Cash Movements
CREATE TABLE public.cash_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('opening', 'withdrawal', 'deposit')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. Daily Closings
CREATE TABLE public.daily_closings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  closing_date DATE NOT NULL,
  opening_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  cash_received NUMERIC(12,2) NOT NULL DEFAULT 0,
  upi_received NUMERIC(12,2) NOT NULL DEFAULT 0,
  cash_expenses NUMERIC(12,2) NOT NULL DEFAULT 0,
  expected_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  actual_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  cash_difference NUMERIC(12,2) NOT NULL DEFAULT 0,
  closing_notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision_number INT NOT NULL DEFAULT 1
);

-- 15. Notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  related_record_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. Audit Logs
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  previous_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_logs_shop_created ON public.audit_logs(shop_id, created_at DESC);

-- 17. Shop Settings
CREATE TABLE public.shop_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID UNIQUE NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  default_language TEXT NOT NULL DEFAULT 'ta' CHECK (default_language IN ('ta', 'en')),
  quick_amounts JSONB NOT NULL DEFAULT '[20, 30, 50, 100, 150, 200, 250, 300, 500, 1000]'::jsonb,
  default_service_id UUID REFERENCES public.service_types(id) ON DELETE SET NULL,
  notification_preferences JSONB NOT NULL DEFAULT '{"new_order": true, "overdue": true, "low_stock": true, "daily_closing": true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_shops_updated BEFORE UPDATE ON public.shops FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_jobs_updated BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_expenses_updated BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_materials_updated BEFORE UPDATE ON public.materials FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_shop_settings_updated BEFORE UPDATE ON public.shop_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.auth_shop_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT shop_id FROM public.profiles WHERE id = auth.uid() AND is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Shop members can read own shop" ON public.shops FOR SELECT USING (id = public.auth_shop_id());
CREATE POLICY "Admins can update own shop" ON public.shops FOR UPDATE USING (id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members can read shop profiles" ON public.profiles FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Users can update own non-role profile fields" ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Shop members read vehicle_types" ON public.vehicle_types FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage vehicle_types" ON public.vehicle_types FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members read service_types" ON public.service_types FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage service_types" ON public.service_types FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members access customers" ON public.customers FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members access jobs" ON public.jobs FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members access job_photos" ON public.job_photos FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members access payments" ON public.payments FOR ALL USING (shop_id = public.auth_shop_id());

CREATE POLICY "Shop members read expense_categories" ON public.expense_categories FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage expense_categories" ON public.expense_categories FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members access expenses" ON public.expenses FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members read materials" ON public.materials FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage materials" ON public.materials FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members read stock_movements" ON public.stock_movements FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage stock_movements" ON public.stock_movements FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

CREATE POLICY "Shop members access cash_movements" ON public.cash_movements FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members access daily_closings" ON public.daily_closings FOR ALL USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members access notifications" ON public.notifications FOR ALL USING (shop_id = public.auth_shop_id());

CREATE POLICY "Shop members read audit_logs" ON public.audit_logs FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Shop members insert audit_logs" ON public.audit_logs FOR INSERT WITH CHECK (shop_id = public.auth_shop_id());

CREATE POLICY "Shop members read shop_settings" ON public.shop_settings FOR SELECT USING (shop_id = public.auth_shop_id());
CREATE POLICY "Admins manage shop_settings" ON public.shop_settings FOR ALL USING (shop_id = public.auth_shop_id() AND public.is_admin());

-- Atomic RPC: Create Job with optional initial payment (idempotent)
CREATE OR REPLACE FUNCTION public.create_job_with_payment(
  p_job_id UUID,
  p_job_number TEXT,
  p_customer_id UUID,
  p_vehicle_type_id UUID,
  p_service_type_id UUID,
  p_job_type TEXT,
  p_work_status TEXT,
  p_total_amount NUMERIC,
  p_paid_amount NUMERIC,
  p_payment_method TEXT,
  p_idempotency_key TEXT,
  p_vehicle_brand TEXT DEFAULT NULL,
  p_vehicle_model TEXT DEFAULT NULL,
  p_vehicle_number TEXT DEFAULT NULL,
  p_sticker_text TEXT DEFAULT NULL,
  p_sticker_colour TEXT DEFAULT NULL,
  p_sticker_size TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_priority TEXT DEFAULT 'normal',
  p_due_date DATE DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_shop_id UUID := public.auth_shop_id();
  v_existing_id UUID;
BEGIN
  IF v_shop_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT id INTO v_existing_id FROM public.jobs WHERE idempotency_key = p_idempotency_key;
  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  INSERT INTO public.jobs (
    id, shop_id, job_number, customer_id, vehicle_type_id, service_type_id,
    vehicle_brand, vehicle_model, vehicle_number, sticker_text, sticker_colour,
    sticker_size, description, job_type, work_status, priority, total_amount,
    due_date, completed_at, created_by, idempotency_key
  ) VALUES (
    COALESCE(p_job_id, gen_random_uuid()), v_shop_id, p_job_number, p_customer_id,
    p_vehicle_type_id, p_service_type_id, p_vehicle_brand, p_vehicle_model,
    p_vehicle_number, p_sticker_text, p_sticker_colour, p_sticker_size,
    p_description, p_job_type, p_work_status, p_priority, p_total_amount,
    p_due_date, CASE WHEN p_work_status = 'completed' THEN now() ELSE NULL END,
    auth.uid(), p_idempotency_key
  ) RETURNING id INTO v_existing_id;

  IF p_paid_amount > 0 AND p_payment_method IN ('cash', 'upi') THEN
    INSERT INTO public.payments (
      shop_id, job_id, amount, payment_method, payment_type, recorded_by, idempotency_key
    ) VALUES (
      v_shop_id, v_existing_id, p_paid_amount, p_payment_method,
      CASE WHEN p_paid_amount >= p_total_amount THEN 'full' ELSE 'advance' END,
      auth.uid(), p_idempotency_key || ':init'
    );
  END IF;

  INSERT INTO public.audit_logs (shop_id, user_id, action, entity_type, entity_id, new_values)
  VALUES (v_shop_id, auth.uid(), 'create', 'job', v_existing_id, jsonb_build_object('job_number', p_job_number, 'total_amount', p_total_amount, 'paid_amount', p_paid_amount));

  RETURN v_existing_id;
END;
$$;

-- Atomic RPC: Record Payment against existing Order (prevents overpayment)
CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_job_id UUID,
  p_amount NUMERIC,
  p_payment_method TEXT,
  p_payment_type TEXT,
  p_notes TEXT,
  p_idempotency_key TEXT
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_shop_id UUID := public.auth_shop_id();
  v_total NUMERIC;
  v_paid NUMERIC;
  v_payment_id UUID;
BEGIN
  IF v_shop_id IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT id INTO v_payment_id FROM public.payments WHERE idempotency_key = p_idempotency_key;
  IF v_payment_id IS NOT NULL THEN RETURN v_payment_id; END IF;

  SELECT total_amount INTO v_total FROM public.jobs WHERE id = p_job_id AND shop_id = v_shop_id AND work_status != 'cancelled';
  IF v_total IS NULL THEN RAISE EXCEPTION 'Job not found or cancelled'; END IF;

  SELECT COALESCE(SUM(CASE WHEN payment_type = 'refund' THEN -amount ELSE amount END), 0)
  INTO v_paid FROM public.payments WHERE job_id = p_job_id AND transaction_status = 'valid';

  IF p_payment_type != 'refund' AND (v_paid + p_amount) > v_total THEN
    RAISE EXCEPTION 'Payment exceeds remaining balance';
  END IF;

  INSERT INTO public.payments (
    shop_id, job_id, amount, payment_method, payment_type, notes, recorded_by, idempotency_key
  ) VALUES (
    v_shop_id, p_job_id, p_amount, p_payment_method, p_payment_type, p_notes, auth.uid(), p_idempotency_key
  ) RETURNING id INTO v_payment_id;

  INSERT INTO public.audit_logs (shop_id, user_id, action, entity_type, entity_id, new_values)
  VALUES (v_shop_id, auth.uid(), 'payment', 'job', p_job_id, jsonb_build_object('amount', p_amount, 'method', p_payment_method));

  RETURN v_payment_id;
END;
$$;

-- Enable Realtime on core tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.jobs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_closings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.materials;
