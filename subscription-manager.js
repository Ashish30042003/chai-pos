/**
 * CHAI POS - SUBSCRIPTION MANAGER
 * Manages premium subscription tiers, features, and pricing
 */

const SUBSCRIPTION_PLANS = {
  free: {
    name: 'Free',
    price: 0,
    billingPeriod: 'forever',
    description: 'Perfect for getting started',
    color: 'gray',
    features: {
      basic_pos: true,
      receipt_printing: true,
      order_history_7days: true,
      offline_mode: true,
      mobile_responsive: true,
      max_daily_orders: 50,
      max_items_per_order: 20,
      storage: '5 MB'
    },
    limits: {
      apiCalls: 100,
      adminUsers: 1,
      locations: 1,
      reports: false,
      support: 'community'
    }
  },
  
  basic: {
    name: 'Basic',
    price: 299,
    billingPeriod: 'month',
    description: 'For growing businesses',
    color: 'blue',
    features: {
      basic_pos: true,
      receipt_printing: true,
      order_history_90days: true,
      cloud_sync: true,
      customer_management: true,
      offline_mode: true,
      mobile_responsive: true,
      advanced_reports: true,
      max_daily_orders: 500,
      max_items_per_order: 50,
      storage: '100 MB',
      email_reports: true,
      tax_calculation: true
    },
    limits: {
      apiCalls: 10000,
      adminUsers: 3,
      locations: 1,
      reports: true,
      support: 'email',
      responseTime: '24 hours'
    }
  },
  
  pro: {
    name: 'Pro',
    price: 999,
    billingPeriod: 'month',
    description: 'For established restaurants',
    color: 'purple',
    features: {
      basic_pos: true,
      receipt_printing: true,
      order_history_unlimited: true,
      cloud_sync: true,
      customer_management: true,
      offline_mode: true,
      mobile_responsive: true,
      advanced_reports: true,
      multi_location: true,
      staff_management: true,
      api_access: true,
      inventory_tracking: true,
      supplier_management: true,
      max_daily_orders: 5000,
      max_items_per_order: 100,
      storage: '1 GB',
      email_reports: true,
      sms_alerts: true,
      tax_calculation: true,
      loyalty_program_basic: true,
      analytics_dashboard: true,
      bulk_import_export: true
    },
    limits: {
      apiCalls: 100000,
      adminUsers: 10,
      locations: 5,
      reports: true,
      support: 'priority-email',
      responseTime: '4 hours',
      customizations: true
    }
  },
  
  premium: {
    name: 'Premium',
    price: 2999,
    billingPeriod: 'month',
    description: 'Enterprise-grade solution',
    color: 'amber',
    features: {
      basic_pos: true,
      receipt_printing: true,
      order_history_unlimited: true,
      cloud_sync: true,
      customer_management: true,
      offline_mode: true,
      mobile_responsive: true,
      advanced_reports: true,
      multi_location: true,
      staff_management: true,
      api_access: true,
      inventory_tracking: true,
      supplier_management: true,
      loyalty_program_advanced: true,
      analytics_dashboard: true,
      bulk_import_export: true,
      franchise_support: true,
      white_label: true,
      custom_pos_ui: true,
      max_daily_orders: 'unlimited',
      max_items_per_order: 'unlimited',
      storage: '10 GB',
      email_reports: true,
      sms_alerts: true,
      whatsapp_integration: true,
      tax_calculation: true,
      accounting_integration: true,
      hr_management: true,
      table_management: true,
      kitchen_display_system: true,
      delivery_integration: true,
      payment_gateway_multiple: true
    },
    limits: {
      apiCalls: 'unlimited',
      adminUsers: 'unlimited',
      locations: 'unlimited',
      reports: true,
      support: 'phone-priority',
      responseTime: '1 hour',
      customizations: true,
      dedicatedAccount: true
    }
  }
};

// Feature comparison for different plans
const FEATURE_MATRIX = {
  'POS & Orders': {
    features: [
      { name: 'Basic POS', free: true, basic: true, pro: true, premium: true },
      { name: 'Receipt Printing', free: true, basic: true, pro: true, premium: true },
      { name: 'Order History', free: '7 days', basic: '90 days', pro: 'Unlimited', premium: 'Unlimited' },
      { name: 'Kitchen Display', free: false, basic: false, pro: false, premium: true }
    ]
  },
  'Sync & Storage': {
    features: [
      { name: 'Cloud Sync', free: false, basic: true, pro: true, premium: true },
      { name: 'Offline Mode', free: true, basic: true, pro: true, premium: true },
      { name: 'Storage', free: '5 MB', basic: '100 MB', pro: '1 GB', premium: '10 GB' }
    ]
  },
  'Management': {
    features: [
      { name: 'Customer Management', free: false, basic: true, pro: true, premium: true },
      { name: 'Staff Management', free: false, basic: false, pro: true, premium: true },
      { name: 'Inventory Tracking', free: false, basic: false, pro: true, premium: true },
      { name: 'HR Management', free: false, basic: false, pro: false, premium: true }
    ]
  },
  'Reports & Analytics': {
    features: [
      { name: 'Advanced Reports', free: false, basic: true, pro: true, premium: true },
      { name: 'Analytics Dashboard', free: false, basic: false, pro: true, premium: true },
      { name: 'Email Reports', free: false, basic: true, pro: true, premium: true },
      { name: 'Custom Reports', free: false, basic: false, pro: false, premium: true }
    ]
  },
  'Integrations': {
    features: [
      { name: 'Razorpay Payments', free: false, basic: true, pro: true, premium: true },
      { name: 'Multiple Gateways', free: false, basic: false, pro: false, premium: true },
      { name: 'Delivery Integration', free: false, basic: false, pro: false, premium: true },
      { name: 'WhatsApp Integration', free: false, basic: false, pro: false, premium: true }
    ]
  },
  'Advanced': {
    features: [
      { name: 'API Access', free: false, basic: false, pro: true, premium: true },
      { name: 'Loyalty Program', free: false, basic: false, pro: 'Basic', premium: 'Advanced' },
      { name: 'White Label', free: false, basic: false, pro: false, premium: true },
      { name: 'Franchise Support', free: false, basic: false, pro: false, premium: true }
    ]
  }
};

// Pricing calculations
class PricingCalculator {
  constructor() {
    this.annualDiscount = 0.15; // 15% discount for annual billing
    this.setupFee = 0;
  }

  getMonthlyPrice(plan) {
    return SUBSCRIPTION_PLANS[plan].price;
  }

  getAnnualPrice(plan) {
    const monthlyPrice = this.getMonthlyPrice(plan);
    const annualPrice = monthlyPrice * 12 * (1 - this.annualDiscount);
    return Math.round(annualPrice);
  }

  getMonthlyEquivalent(plan, billingCycle = 'monthly') {
    if (billingCycle === 'annual') {
      return Math.round(this.getAnnualPrice(plan) / 12);
    }
    return this.getMonthlyPrice(plan);
  }

  calculateTotalCost(plan, months = 1, billingCycle = 'monthly') {
    let price = 0;
    if (billingCycle === 'annual') {
      price = this.getAnnualPrice(plan);
    } else {
      price = this.getMonthlyPrice(plan) * months;
    }
    return price + this.setupFee;
  }

  calculateROI(plan, avgOrderValue, dailyOrders) {
    const monthlyPrice = this.getMonthlyPrice(plan);
    const monthlyRevenue = avgOrderValue * dailyOrders * 30;

    if (monthlyPrice === 0) {
      return {
        monthlyRevenue,
        monthlyPrice,
        roi: 'Infinite', // Or a large number if you prefer
        paybackDays: 0
      };
    }

    const roi = ((monthlyRevenue - monthlyPrice) / monthlyPrice * 100).toFixed(2);
    return {
      monthlyRevenue,
      monthlyPrice,
      roi,
      paybackDays: Math.ceil(monthlyPrice / (avgOrderValue * dailyOrders))
    };
  }
}

// Feature access checker
class FeatureGate {
  constructor() {
    this.userPlan = 'free';
    this.features = SUBSCRIPTION_PLANS.free.features;
  }

  setPlan(plan) {
    if (SUBSCRIPTION_PLANS[plan]) {
      this.userPlan = plan;
      this.features = SUBSCRIPTION_PLANS[plan].features;
      return true;
    }
    return false;
  }

  hasFeature(featureName) {
    return this.features[featureName] === true;
  }

  getFeatureStatus(featureName) {
    return this.features[featureName];
  }

  getLimitForFeature(featureName) {
    const plan = SUBSCRIPTION_PLANS[this.userPlan];
    if (plan.features[featureName]) {
      return plan.features[featureName];
    }
    return null;
  }

  canAccessFeature(featureName) {
    const status = this.getFeatureStatus(featureName);
    return status === true || typeof status === 'string';
  }

  getUpgradePath(featureName) {
    const plans = ['free', 'basic', 'pro', 'premium'];
    for (let plan of plans) {
      if (SUBSCRIPTION_PLANS[plan].features[featureName]) {
        return plan;
      }
    }
    return null;
  }
}

// Subscription manager
class SubscriptionManager {
  constructor(supabaseClient) {
    this.supabase = supabaseClient;
    this.pricing = new PricingCalculator();
    this.featureGate = new FeatureGate();
  }

  async getUserSubscription(userId) {
    try {
      const { data, error } = await this.supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      return data || {
        user_id: userId,
        plan: 'free',
        status: 'active',
        start_date: new Date().toISOString(),
        renewal_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        auto_renew: false
      };
    } catch (error) {
      console.error('Error fetching subscription:', error);
      return null;
    }
  }

  async upgradePlan(userId, newPlan, billingCycle = 'monthly') {
    try {
      const subscription = await this.getUserSubscription(userId);
      const renewalDate = new Date();
      renewalDate.setMonth(renewalDate.getMonth() + (billingCycle === 'annual' ? 12 : 1));

      const { data, error } = await this.supabase
        .from('subscriptions')
        .upsert({
          user_id: userId,
          plan: newPlan,
          status: 'active',
          start_date: new Date().toISOString(),
          renewal_date: renewalDate.toISOString(),
          auto_renew: true,
          billing_cycle: billingCycle,
          upgraded_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (error) throw error;

      this.featureGate.setPlan(newPlan);
      return data;
    } catch (error) {
      console.error('Error upgrading plan:', error);
      return null;
    }
  }

  async cancelSubscription(userId) {
    try {
      const { data, error } = await this.supabase
        .from('subscriptions')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          auto_renew: false
        })
        .eq('user_id', userId);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      return null;
    }
  }

  async getTrialStatus(userId) {
    try {
      const { data, error } = await this.supabase
        .from('trials')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      return data || {
        user_id: userId,
        trial_plan: 'pro',
        trial_days: 14,
        started_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        used_days: 0,
        status: 'active'
      };
    } catch (error) {
      console.error('Error fetching trial status:', error);
      return null;
    }
  }

  async startTrial(userId, trialPlan = 'pro', trialDays = 14) {
    try {
      const endsAt = new Date();
      endsAt.setDate(endsAt.getDate() + trialDays);

      const { data, error } = await this.supabase
        .from('trials')
        .insert({
          user_id: userId,
          trial_plan: trialPlan,
          trial_days: trialDays,
          started_at: new Date().toISOString(),
          ends_at: endsAt.toISOString(),
          status: 'active'
        });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error starting trial:', error);
      return null;
    }
  }

  async getRenewalReminders() {
    try {
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const { data, error } = await this.supabase
        .from('subscriptions')
        .select('id, user_id, plan, renewal_date')
        .lte('renewal_date', sevenDaysFromNow.toISOString())
        .eq('status', 'active')
        .eq('auto_renew', true);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching renewal reminders:', error);
      return [];
    }
  }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SUBSCRIPTION_PLANS,
    FEATURE_MATRIX,
    PricingCalculator,
    FeatureGate,
    SubscriptionManager
  };
}
