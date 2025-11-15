/**
 * CHAI POS - FEATURE GATING SYSTEM
 * Client-side feature access control based on subscription plan
 */

class ClientFeatureGate {
  constructor() {
    this.userPlan = 'free';
    this.userSubscription = null;
    this.features = this.getFeaturesForPlan('free');
  }

  async initializeFromUser(supabaseClient, userId) {
    try {
      const { data: subscription } = await supabaseClient
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (subscription) {
        this.userPlan = subscription.plan;
        this.userSubscription = subscription;
        this.features = this.getFeaturesForPlan(subscription.plan);
        localStorage.setItem('userPlan', subscription.plan);
      }
    } catch (error) {
      console.log('User on free plan');
      this.userPlan = 'free';
      this.features = this.getFeaturesForPlan('free');
    }
  }

  getFeaturesForPlan(plan) {
    const features = {
      free: {
        pos_interface: true,
        receipt_printing: true,
        offline_mode: true,
        basic_calculations: true,
        upi_payment: false,
        card_payment: false,
        customer_database: false,
        staff_management: false,
        inventory_tracking: false,
        reports: false,
        multi_location: false,
        api_access: false,
        white_label: false,
        loyalty_program: false
      },
      basic: {
        pos_interface: true,
        receipt_printing: true,
        offline_mode: true,
        basic_calculations: true,
        upi_payment: true,
        card_payment: true,
        customer_database: true,
        staff_management: false,
        inventory_tracking: false,
        reports: true,
        multi_location: false,
        api_access: false,
        white_label: false,
        loyalty_program: false
      },
      pro: {
        pos_interface: true,
        receipt_printing: true,
        offline_mode: true,
        basic_calculations: true,
        upi_payment: true,
        card_payment: true,
        customer_database: true,
        staff_management: true,
        inventory_tracking: true,
        reports: true,
        multi_location: true,
        api_access: true,
        white_label: false,
        loyalty_program: true
      },
      premium: {
        pos_interface: true,
        receipt_printing: true,
        offline_mode: true,
        basic_calculations: true,
        upi_payment: true,
        card_payment: true,
        customer_database: true,
        staff_management: true,
        inventory_tracking: true,
        reports: true,
        multi_location: true,
        api_access: true,
        white_label: true,
        loyalty_program: true
      }
    };

    return features[plan] || features.free;
  }

  hasFeature(featureName) {
    return this.features[featureName] === true;
  }

  canAccess(featureName) {
    if (!this.features.hasOwnProperty(featureName)) {
      console.warn(`Feature "${featureName}" not found in feature list`);
      return false;
    }
    return this.features[featureName] === true;
  }

  getMinimumPlanFor(featureName) {
    const plans = ['free', 'basic', 'pro', 'premium'];
    const features = {
      free: this.getFeaturesForPlan('free'),
      basic: this.getFeaturesForPlan('basic'),
      pro: this.getFeaturesForPlan('pro'),
      premium: this.getFeaturesForPlan('premium')
    };

    for (let plan of plans) {
      if (features[plan][featureName] === true) {
        return plan;
      }
    }
    return null;
  }

  showUpgradePrompt(featureName) {
    const minimumPlan = this.getMinimumPlanFor(featureName);
    const message = `🔒 This feature is available on ${minimumPlan?.toUpperCase()} plan and above.\n\nUpgrade now to unlock?`;
    
    if (confirm(message)) {
      window.location.href = '/pricing.html';
    }
  }

  disableUIElement(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
      element.disabled = true;
      element.style.opacity = '0.5';
      element.style.cursor = 'not-allowed';
      element.title = `Upgrade to unlock this feature`;
      element.onclick = (e) => {
        e.preventDefault();
        this.showUpgradePrompt(elementId);
      };
    }
  }

  hideUIElement(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
      element.style.display = 'none';
    }
  }

  applyFeatureGating() {
    const featureElementMap = {
      customer_database: ['customer-mgmt-btn', 'customers-section'],
      staff_management: ['staff-mgmt-btn', 'staff-section'],
      inventory_tracking: ['inventory-btn', 'inventory-section'],
      reports: ['reports-btn', 'reports-section'],
      multi_location: ['locations-btn', 'locations-section'],
      white_label: ['settings-btn', 'branding-section'],
      loyalty_program: ['loyalty-btn', 'loyalty-section']
    };

    for (let [feature, elements] of Object.entries(featureElementMap)) {
      if (!this.hasFeature(feature)) {
        elements.forEach(elementId => this.hideUIElement(elementId));
      }
    }
  }

  // Show feature badges on locked features
  showFeatureBadges() {
    const featureButtons = document.querySelectorAll('[data-feature]');
    featureButtons.forEach(btn => {
      const feature = btn.getAttribute('data-feature');
      if (!this.hasFeature(feature)) {
        const badge = document.createElement('span');
        badge.className = 'absolute top-0 right-0 bg-amber-500 text-white text-xs px-2 py-1 rounded-full font-bold';
        badge.textContent = 'UPGRADE';
        badge.style.position = 'absolute';
        badge.style.top = '0';
        badge.style.right = '0';
        btn.style.position = 'relative';
        btn.appendChild(badge);
        
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.showUpgradePrompt(feature);
        };
      }
    });
  }

  getPlanInfo() {
    return {
      plan: this.userPlan,
      subscription: this.userSubscription,
      features: this.features
    };
  }

  displayPlanInfo() {
    const planNames = {
      free: 'Free',
      basic: 'Basic - ₹299/mo',
      pro: 'Pro - ₹999/mo',
      premium: 'Premium - ₹2999/mo'
    };

    const info = document.getElementById('plan-info-display');
    if (info) {
      info.innerHTML = `
        <div class="bg-gradient-to-r from-amber-50 to-orange-50 p-4 rounded-lg border-2 border-amber-200">
          <p class="text-sm text-gray-600">Current Plan</p>
          <p class="text-2xl font-bold text-amber-800">${planNames[this.userPlan]}</p>
          <button onclick="window.location.href='/pricing.html'" class="mt-2 text-sm text-amber-600 hover:text-amber-700 font-semibold underline">
            Upgrade or change plan →
          </button>
        </div>
      `;
    }
  }
}

// Initialize globally
let featureGate = new ClientFeatureGate();

// Helper functions for use in HTML
function checkFeature(featureName) {
  return featureGate.hasFeature(featureName);
}

function requireFeature(featureName) {
  if (!featureGate.hasFeature(featureName)) {
    featureGate.showUpgradePrompt(featureName);
    return false;
  }
  return true;
}

function getUpgradeMessage(featureName) {
  const minimumPlan = featureGate.getMinimumPlanFor(featureName);
  return `🔒 Available on ${minimumPlan} plan and above. Upgrade now?`;
}

// Feature-specific UI controls
function lockPaymentMethod(method) {
  const paymentBtn = document.getElementById(`payment-${method}`);
  if (paymentBtn && !featureGate.hasFeature(`${method}_payment`)) {
    paymentBtn.disabled = true;
    paymentBtn.style.opacity = '0.5';
    paymentBtn.onclick = () => featureGate.showUpgradePrompt(`${method}_payment`);
  }
}

function lockCustomerFeatures() {
  if (!featureGate.hasFeature('customer_database')) {
    featureGate.hideUIElement('add-customer-btn');
    featureGate.hideUIElement('customer-history-btn');
  }
}

function updateUIForPlan() {
  // Disable payment methods based on plan
  if (!featureGate.hasFeature('upi_payment')) {
    lockPaymentMethod('upi');
  }
  if (!featureGate.hasFeature('card_payment')) {
    lockPaymentMethod('card');
  }

  // Lock customer features
  lockCustomerFeatures();

  // Apply general feature gating
  featureGate.applyFeatureGating();

  // Show feature badges
  featureGate.showFeatureBadges();

  // Display plan info
  featureGate.displayPlanInfo();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ClientFeatureGate, featureGate };
}
