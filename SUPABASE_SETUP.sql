-- ============================================================================
-- CHAI POS - SUPABASE DATABASE SETUP SCRIPT
-- ============================================================================
-- Execute this SQL in your Supabase dashboard: SQL Editor → New Query
-- Copy entire script, paste, and click "Run" button
-- ============================================================================

-- 1. SUBSCRIPTIONS TABLE (Core subscription data)
-- ============================================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email VARCHAR(255) NOT NULL,
  plan VARCHAR(50) NOT NULL DEFAULT 'free', -- 'free', 'basic', 'pro', 'premium'
  status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'inactive', 'cancelled', 'suspended'
  started_date TIMESTAMP NOT NULL DEFAULT NOW(),
  renewal_date TIMESTAMP,
  cancelled_date TIMESTAMP,
  trial_ends_at TIMESTAMP,
  is_trial BOOLEAN DEFAULT FALSE,
  auto_renew BOOLEAN DEFAULT TRUE,
  payment_method VARCHAR(50), -- 'razorpay', 'card', 'upi', 'wallet'
  razorpay_customer_id VARCHAR(255),
  razorpay_subscription_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 2. PAYMENTS TABLE (Track all payment transactions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'refunded'
  payment_type VARCHAR(50), -- 'subscription', 'upgrade', 'refund'
  razorpay_payment_id VARCHAR(255) UNIQUE,
  razorpay_order_id VARCHAR(255) UNIQUE,
  payment_method VARCHAR(50), -- 'card', 'upi', 'wallet', 'netbanking'
  description TEXT,
  metadata JSONB, -- Store additional data
  paid_at TIMESTAMP,
  refunded_at TIMESTAMP,
  refund_amount DECIMAL(10, 2),
  refund_reason TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 3. TRIALS TABLE (Manage trial periods)
-- ============================================================================
CREATE TABLE IF NOT EXISTS trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE CASCADE,
  trial_plan VARCHAR(50) NOT NULL, -- Which plan they're trying
  trial_days INTEGER DEFAULT 7,
  started_at TIMESTAMP DEFAULT NOW(),
  ends_at TIMESTAMP NOT NULL,
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'completed', 'cancelled'
  converted_to_plan VARCHAR(50), -- If they upgraded after trial
  created_at TIMESTAMP DEFAULT NOW()
);

-- 4. ORDERS TABLE (POS orders)
-- ============================================================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  subscription_id UUID REFERENCES subscriptions(id),
  order_number VARCHAR(50) UNIQUE NOT NULL,
  items JSONB NOT NULL, -- Array of {product_id, quantity, price}
  total_amount DECIMAL(10, 2) NOT NULL,
  tax_amount DECIMAL(10, 2) DEFAULT 0,
  discount_amount DECIMAL(10, 2) DEFAULT 0,
  payment_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'completed', 'refunded'
  order_status VARCHAR(50) DEFAULT 'active', -- 'active', 'completed', 'cancelled'
  customer_name VARCHAR(255),
  customer_phone VARCHAR(20),
  customer_email VARCHAR(255),
  payment_method VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 5. CUSTOMERS TABLE (POS customers)
-- ============================================================================
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20) UNIQUE,
  email VARCHAR(255),
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  pin_code VARCHAR(10),
  total_orders INTEGER DEFAULT 0,
  total_spent DECIMAL(12, 2) DEFAULT 0,
  last_order_date TIMESTAMP,
  loyalty_points INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 6. PRODUCTS TABLE (Inventory)
-- ============================================================================
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  sku VARCHAR(100) UNIQUE,
  category VARCHAR(100),
  description TEXT,
  price DECIMAL(10, 2) NOT NULL,
  cost DECIMAL(10, 2),
  quantity_in_stock INTEGER DEFAULT 0,
  reorder_level INTEGER,
  is_active BOOLEAN DEFAULT TRUE,
  image_url TEXT,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 7. ADMIN_LOGS TABLE (Audit trail)
-- ============================================================================
CREATE TABLE IF NOT EXISTS admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50), -- 'subscription', 'payment', 'order', 'user'
  resource_id UUID,
  changes JSONB, -- What changed
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - SUBSCRIPTIONS
-- ============================================================================
CREATE POLICY "Users can view their own subscriptions"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscriptions"
  ON subscriptions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() AND s.plan = 'premium'
  ));

CREATE POLICY "Users can update their own subscriptions"
  ON subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert subscriptions"
  ON subscriptions FOR INSERT
  WITH CHECK (TRUE);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - PAYMENTS
-- ============================================================================
CREATE POLICY "Users can view their own payments"
  ON payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own payments"
  ON payments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - TRIALS
-- ============================================================================
CREATE POLICY "Users can view their own trials"
  ON trials FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert trials"
  ON trials FOR INSERT
  WITH CHECK (TRUE);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - ORDERS
-- ============================================================================
CREATE POLICY "Users can view their own orders"
  ON orders FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own orders"
  ON orders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own orders"
  ON orders FOR UPDATE
  USING (auth.uid() = user_id);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - CUSTOMERS
-- ============================================================================
CREATE POLICY "Users can view their own customers"
  ON customers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own customers"
  ON customers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own customers"
  ON customers FOR UPDATE
  USING (auth.uid() = user_id);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - PRODUCTS
-- ============================================================================
CREATE POLICY "Users can view their own products"
  ON products FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own products"
  ON products FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own products"
  ON products FOR UPDATE
  USING (auth.uid() = user_id);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES - ADMIN LOGS
-- ============================================================================
CREATE POLICY "Admins can view their own logs"
  ON admin_logs FOR SELECT
  USING (auth.uid() = admin_id);

CREATE POLICY "Service role can insert logs"
  ON admin_logs FOR INSERT
  WITH CHECK (TRUE);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_renewal_date ON subscriptions(renewal_date);
CREATE INDEX idx_payments_user_id ON payments(user_id);
CREATE INDEX idx_payments_subscription_id ON payments(subscription_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_razorpay_id ON payments(razorpay_payment_id);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_customers_user_id ON customers(user_id);
CREATE INDEX idx_customers_phone ON customers(phone);
CREATE INDEX idx_products_user_id ON products(user_id);
CREATE INDEX idx_products_sku ON products(sku);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function to update subscription renewal date
CREATE OR REPLACE FUNCTION update_renewal_date()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'active' AND NEW.renewal_date IS NULL THEN
    NEW.renewal_date := NOW() + INTERVAL '1 month';
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_renewal_date
  BEFORE INSERT OR UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_renewal_date();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_payments_timestamp
  BEFORE UPDATE ON payments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_update_orders_timestamp
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_update_customers_timestamp
  BEFORE UPDATE ON customers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_update_products_timestamp
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- SAMPLE DATA (Optional - for testing)
-- ============================================================================
-- Uncomment below to insert test data

-- INSERT INTO subscriptions (user_id, email, plan, status, is_trial)
-- VALUES 
--   ('550e8400-e29b-41d4-a716-446655440000', 'test@example.com', 'free', 'active', FALSE),
--   ('550e8400-e29b-41d4-a716-446655440001', 'premium@example.com', 'premium', 'active', FALSE);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these to verify setup was successful:

-- SELECT tablename FROM pg_tables WHERE schemaname = 'public';
-- SELECT * FROM subscriptions;
-- SELECT * FROM payments;
-- SELECT * FROM orders;

-- ============================================================================
-- SETUP COMPLETE!
-- ============================================================================
-- Your database is now ready for Chai POS subscriptions.
-- Next steps:
-- 1. Verify all tables are created (run verification queries above)
-- 2. Get Razorpay API keys
-- 3. Configure webhook URL in Razorpay dashboard
-- 4. Test payment flow in development mode
-- ============================================================================
