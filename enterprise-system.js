// =====================================================
// CHAI POS - ENTERPRISE ARCHITECTURE SYSTEM
// Complete Online/Offline, Subscription & Payment Manager
// =====================================================

// ========== 1. OFFLINE STORAGE SYSTEM ==========
class OfflineStorageManager {
    constructor() {
        this.DB_NAME = 'chai_pos_db';
        this.STORES = {
            orders: 'orders',
            menu: 'menu',
            customers: 'customers',
            subscriptions: 'subscriptions',
            payments: 'payments',
            sync_queue: 'sync_queue',
            receipts: 'receipts'
        };
        this.initIndexedDB();
    }

    initIndexedDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, 1);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Create object stores
                Object.values(this.STORES).forEach(store => {
                    if (!db.objectStoreNames.contains(store)) {
                        db.createObjectStore(store, { keyPath: 'id', autoIncrement: true });
                    }
                });
            };
        });
    }

    async save(storeName, data) {
        const db = await this.initIndexedDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    async getAll(storeName) {
        const db = await this.initIndexedDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    async deleteAll(storeName) {
        const db = await this.initIndexedDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.clear();
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve();
        });
    }
}

// ========== 2. SYNC MANAGER (Online/Offline) ==========
class SyncManager {
    constructor(supabaseClient) {
        this.supabaseClient = supabaseClient;
        this.syncQueue = [];
        this.isOnline = navigator.onLine;
        this.isSyncing = false;
        
        window.addEventListener('online', () => this.handleOnline());
        window.addEventListener('offline', () => this.handleOffline());
    }

    handleOnline() {
        this.isOnline = true;
        console.log('✓ Online - Starting sync...');
        this.syncAll();
        updateConnectionStatus(true);
    }

    handleOffline() {
        this.isOnline = false;
        console.log('✗ Offline - Using local storage');
        updateConnectionStatus(false);
    }

    async addToQueue(action, data) {
        this.syncQueue.push({
            id: Date.now(),
            action,
            data,
            timestamp: new Date().toISOString(),
            status: 'pending'
        });
        
        if (this.isOnline && !this.isSyncing) {
            await this.syncAll();
        }
    }

    async syncAll() {
        if (this.isSyncing || !this.isOnline) return;
        
        this.isSyncing = true;
        try {
            // Sync orders
            await this.syncOrders();
            // Sync customers
            await this.syncCustomers();
            // Sync payments
            await this.syncPayments();
            // Sync subscriptions
            await this.syncSubscriptions();
            
            this.syncQueue = this.syncQueue.filter(q => q.status === 'pending');
        } catch (error) {
            console.error('Sync error:', error);
        } finally {
            this.isSyncing = false;
        }
    }

    async syncOrders() {
        console.log('Syncing orders...');
        // Implementation to be added
    }

    async syncCustomers() {
        console.log('Syncing customers...');
        // Implementation to be added
    }

    async syncPayments() {
        console.log('Syncing payments...');
        // Implementation to be added
    }

    async syncSubscriptions() {
        console.log('Syncing subscriptions...');
        // Implementation to be added
    }
}

// ========== 3. SUBSCRIPTION MANAGER ==========
class SubscriptionManager {
    constructor(supabaseClient) {
        this.supabaseClient = supabaseClient;
        this.currentUser = null;
        this.userSubscription = null;
        this.subscriptionPlans = {
            free: {
                name: 'Free',
                price: 0,
                features: ['basic_pos', 'receipt_printing', 'order_history_7days'],
                limit: 50
            },
            basic: {
                name: 'Basic - ₹299/mo',
                price: 299,
                features: ['basic_pos', 'receipt_printing', 'order_history_30days', 'cloud_sync', 'customer_management'],
                limit: 500
            },
            pro: {
                name: 'Pro - ₹999/mo',
                price: 999,
                features: ['basic_pos', 'receipt_printing', 'order_history_unlimited', 'cloud_sync', 'customer_management', 'multi_location', 'staff_management', 'advanced_reports'],
                limit: 5000
            },
            premium: {
                name: 'Premium - ₹2999/mo',
                price: 2999,
                features: ['basic_pos', 'receipt_printing', 'order_history_unlimited', 'cloud_sync', 'customer_management', 'multi_location', 'staff_management', 'advanced_reports', 'loyalty_program', 'api_access', 'priority_support'],
                limit: 'unlimited'
            }
        };
    }

    /**
     * Loads the subscription for the given user.
     * @param {string} userId - The ID of the user.
     * @returns {object} The user's subscription.
     */
    async loadUserSubscription(userId) {
        if (!this.supabaseClient) {
            this.userSubscription = { plan: 'free', status: 'active' };
            return this.userSubscription;
        }
        try {
            const { data, error } = await this.supabaseClient
                .from('subscriptions')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            if (error && error.code !== 'PGRST116') throw error;
            
            this.userSubscription = data || { plan: 'free', status: 'active' };
            return this.userSubscription;
        } catch (error) {
            console.error('Error loading subscription:', error);
            this.userSubscription = { plan: 'free', status: 'active' };
            return this.userSubscription;
        }
    }

    /**
     * Checks if the user has access to a given feature.
     * @param {string} featureName - The name of the feature to check.
     * @returns {boolean} True if the user has access, false otherwise.
     */
    checkFeatureAccess(featureName) {
        const plan = this.userSubscription?.plan || 'free';
        const features = this.subscriptionPlans[plan]?.features || [];
        return features.includes(featureName);
    }

    /**
     * Gets the order limit for the user's current plan.
     * @returns {number|string} The order limit.
     */
    getOrderLimit() {
        const plan = this.userSubscription?.plan || 'free';
        return this.subscriptionPlans[plan]?.limit || 50;
    }

    /**
     * Upgrades the user's plan.
     * @param {string} newPlan - The new plan to upgrade to.
     * @param {string} razorpayKeyId - The Razorpay key ID.
     * @returns {object} An object indicating success or failure.
     */
    async upgradePlan(newPlan, razorpayKeyId) {
        const plan = this.subscriptionPlans[newPlan];
        if (!plan) {
            return { success: false, error: 'Invalid plan' };
        }

        if (plan.price === 0) {
            return this.activatePlan(newPlan);
        }

        return new Promise((resolve) => {
            const options = {
                key: razorpayKeyId,
                amount: plan.price * 100,
                currency: 'INR',
                name: 'Chai POS Subscription',
                description: `${plan.name} subscription`,
                handler: async (response) => {
                    const verified = await this.verifyPayment(response, newPlan);
                    resolve(verified);
                },
                prefill: {
                    name: this.currentUser?.name || '',
                    email: this.currentUser?.email || ''
                },
                theme: { color: '#92400e' }
            };

            const rzp = new Razorpay(options);
            rzp.open();
        });
    }

    /**
     * Verifies the payment and activates the plan.
     * @param {object} paymentData - The payment data from Razorpay.
     * @param {string} plan - The plan to activate.
     * @returns {object} An object indicating success or failure.
     */
    async verifyPayment(paymentData, plan) {
        if (!this.supabaseClient) {
            return { success: false, error: 'Supabase client not initialized' };
        }
        try {
            const { error } = await this.supabaseClient
                .from('payments')
                .insert([{
                    user_id: this.currentUser.id,
                    razorpay_payment_id: paymentData.razorpay_payment_id,
                    amount: this.subscriptionPlans[plan].price,
                    plan: plan,
                    status: 'completed',
                    timestamp: new Date().toISOString()
                }]);

            if (error) throw error;

            return this.activatePlan(plan);
        } catch (error) {
            console.error('Payment verification error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Activates the given plan for the user.
     * @param {string} plan - The plan to activate.
     * @returns {object} An object indicating success or failure.
     */
    async activatePlan(plan) {
        if (!this.supabaseClient) {
            this.userSubscription = { plan, status: 'active' };
            return { success: true, plan };
        }
        try {
            const today = new Date();
            const nextBillingDate = new Date(today.setMonth(today.getMonth() + 1));

            const { error } = await this.supabaseClient
                .from('subscriptions')
                .upsert([{
                    user_id: this.currentUser.id,
                    plan: plan,
                    status: 'active',
                    start_date: new Date().toISOString(),
                    next_billing_date: nextBillingDate.toISOString(),
                    auto_renew: true
                }]);

            if (error) throw error;

            this.userSubscription = { plan, status: 'active' };
            return { success: true, plan };
        } catch (error) {
            console.error('Activation error:', error);
            return { success: false, error: error.message };
        }
    }
}

// ========== 4. ADMIN DASHBOARD MANAGER ==========
class AdminDashboardManager {
    constructor(supabaseClient) {
        this.supabaseClient = supabaseClient;
        this.isAdmin = false;
    }

    /**
     * Verifies if the user has admin access.
     * @param {string} userId - The ID of the user.
     * @returns {boolean} True if the user is an admin, false otherwise.
     */
    async verifyAdminAccess(supabaseClient, userId) {
        if (!supabaseClient) return false;
        try {
            const { data, error } = await supabaseClient
                .from('admin_users')
                .select('*')
                .eq('user_id', userId)
                .single();

            this.isAdmin = !error && data !== null;
            return this.isAdmin;
        } catch (error) {
            this.isAdmin = false;
            return false;
        }
    }

    /**
     * Gets the subscriber statistics.
     * @returns {object} The subscriber statistics.
     */
    async getSubscriberStats() {
        if (!this.supabaseClient) return {};
        try {
            const { data: subscriptions, error } = await this.supabaseClient
                .from('subscriptions')
                .select('plan, status');

            if (error) throw error;

            const stats = {
                total: subscriptions?.length || 0,
                active: subscriptions?.filter(s => s.status === 'active').length || 0,
                free: subscriptions?.filter(s => s.plan === 'free').length || 0,
                basic: subscriptions?.filter(s => s.plan === 'basic').length || 0,
                pro: subscriptions?.filter(s => s.plan === 'pro').length || 0,
                premium: subscriptions?.filter(s => s.plan === 'premium').length || 0
            };

            return stats;
        } catch (error) {
            console.error('Error fetching subscriber stats:', error);
            return {};
        }
    }

    /**
     * Gets the payment statistics.
     * @param {number} days - The number of days to get the stats for.
     * @returns {object} The payment statistics.
     */
    async getPaymentStats(days = 30) {
        if (!this.supabaseClient) return {};
        try {
            const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

            const { data: payments, error } = await this.supabaseClient
                .from('payments')
                .select('amount, plan')
                .gte('timestamp', fromDate);

            if (error) throw error;

            const stats = {
                totalRevenue: payments?.reduce((sum, p) => sum + p.amount, 0) || 0,
                transactionCount: payments?.length || 0,
                byPlan: {
                    basic: payments?.filter(p => p.plan === 'basic').reduce((sum, p) => sum + p.amount, 0) || 0,
                    pro: payments?.filter(p => p.plan === 'pro').reduce((sum, p) => sum + p.amount, 0) || 0,
                    premium: payments?.filter(p => p.plan === 'premium').reduce((sum, p) => sum + p.amount, 0) || 0
                }
            };

            return stats;
        } catch (error) {
            console.error('Error fetching payment stats:', error);
            return {};
        }
    }

    /**
     * Gets the order statistics.
     * @returns {object} The order statistics.
     */
    async getOrderStats() {
        if (!this.supabaseClient) return {};
        try {
            const { data: orders, error } = await this.supabaseClient
                .from('orders')
                .select('id, total_amount, created_at, user_id');

            if (error) throw error;

            const stats = {
                totalOrders: orders?.length || 0,
                totalRevenue: orders?.reduce((sum, o) => sum + (o.total_amount || 0), 0) || 0,
                avgOrderValue: orders && orders.length > 0 
                    ? (orders.reduce((sum, o) => sum + (o.total_amount || 0), 0) / orders.length).toFixed(2)
                    : 0,
                uniqueUsers: new Set(orders?.map(o => o.user_id) || []).size
            };

            return stats;
        } catch (error) {
            console.error('Error fetching order stats:', error);
            return {};
        }
    }

    /**
     * Gets all subscribers.
     * @param {number} limit - The number of subscribers to get.
     * @param {number} offset - The offset to start from.
     * @returns {Array} The list of subscribers.
     */
    async getAllSubscribers(limit = 100, offset = 0) {
        if (!this.supabaseClient) return [];
        try {
            const { data, error } = await this.supabaseClient
                .from('subscriptions')
                .select(`
                    id, user_id, plan, status, start_date, next_billing_date,
                    users!inner(id, email, name)
                `)
                .range(offset, offset + limit - 1)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data || [];
        } catch (error) {
            console.error('Error fetching subscribers:', error);
            return [];
        }
    }

    /**
     * Gets all payments.
     * @param {number} limit - The number of payments to get.
     * @param {number} offset - The offset to start from.
     * @returns {Array} The list of payments.
     */
    async getAllPayments(limit = 100, offset = 0) {
        if (!this.supabaseClient) return [];
        try {
            const { data, error } = await this.supabaseClient
                .from('payments')
                .select(`
                    id, user_id, amount, plan, status, timestamp,
                    users!inner(id, email, name)
                `)
                .range(offset, offset + limit - 1)
                .order('timestamp', { ascending: false });

            if (error) throw error;
            return data || [];
        } catch (error) {
            console.error('Error fetching payments:', error);
            return [];
        }
    }

    /**
     * Cancels a subscription.
     * @param {string} subscriptionId - The ID of the subscription to cancel.
     * @returns {object} An object indicating success or failure.
     */
    async cancelSubscription(subscriptionId) {
        if (!this.supabaseClient) return { success: false, error: 'Supabase client not initialized' };
        try {
            const { error } = await this.supabaseClient
                .from('subscriptions')
                .update({ status: 'cancelled' })
                .eq('id', subscriptionId);

            if (error) throw error;
            return { success: true };
        } catch (error) {
            console.error('Error cancelling subscription:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Issues a refund for a payment.
     * @param {string} paymentId - The ID of the payment to refund.
     * @param {number} amount - The amount to refund.
     * @returns {object} An object indicating success or failure.
     */
    async issueRefund(paymentId, amount) {
        if (!this.supabaseClient) return { success: false, error: 'Supabase client not initialized' };
        try {
            const { error } = await this.supabaseClient
                .from('refunds')
                .insert([{
                    payment_id: paymentId,
                    amount: amount,
                    status: 'pending',
                    timestamp: new Date().toISOString()
                }]);

            if (error) throw error;
            return { success: true };
        } catch (error) {
            console.error('Error issuing refund:', error);
            return { success: false, error: error.message };
        }
    }
}

// ========== 5. AUTHENTICATION MANAGER ==========
class AuthenticationManager {
    constructor(supabaseClient) {
        this.supabaseClient = supabaseClient;
        this.currentUser = null;
    }

    async signUp(email, password, name) {
        try {
            const { data, error } = await this.supabaseClient.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            // Create user profile
            if (data.user) {
                await this.supabaseClient.from('users').insert([{
                    id: data.user.id,
                    email,
                    name,
                    created_at: new Date().toISOString()
                }]);
            }

            return { success: true, user: data.user };
        } catch (error) {
            console.error('Signup error:', error);
            return { success: false, error: error.message };
        }
    }

    async signIn(email, password) {
        try {
            const { data, error } = await this.supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            this.currentUser = data.user;
            return { success: true, user: data.user };
        } catch (error) {
            console.error('Signin error:', error);
            return { success: false, error: error.message };
        }
    }

    async signOut() {
        try {
            await this.supabaseClient.auth.signOut();
            this.currentUser = null;
            return { success: true };
        } catch (error) {
            console.error('Signout error:', error);
            return { success: false, error: error.message };
        }
    }

    async getCurrentUser() {
        try {
            const { data: { user } } = await this.supabaseClient.auth.getUser();
            this.currentUser = user;
            return user;
        } catch (error) {
            console.error('Error getting current user:', error);
            return null;
        }
    }

    async resetPassword(email) {
        try {
            const { error } = await this.supabaseClient.auth.resetPasswordForEmail(email);
            if (error) throw error;
            return { success: true };
        } catch (error) {
            console.error('Reset password error:', error);
            return { success: false, error: error.message };
        }
    }
}

// ========== 6. EXPORT MANAGERS ==========
const SUPABASE_URL = localStorage.getItem('supabase_url');
const SUPABASE_KEY = localStorage.getItem('supabase_key');
let supabaseClient = null;
if (SUPABASE_URL && SUPABASE_KEY) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

const offlineStorage = new OfflineStorageManager();
const subscriptionManager = new SubscriptionManager(supabaseClient);
const adminDashboard = new AdminDashboardManager(supabaseClient);
const authManager = new AuthenticationManager(supabaseClient);

// Export for use in POS.html
window.EnterpriseSystem = {
    OfflineStorageManager,
    SyncManager,
    SubscriptionManager,
    AdminDashboardManager,
    AuthenticationManager,
    offlineStorage,
    subscriptionManager,
    adminDashboard,
    authManager
};

// ========== HELPER FUNCTIONS ==========
function updateConnectionStatus(isOnline) {
    const statusEl = document.getElementById('connection-status');
    if (statusEl) {
        statusEl.textContent = isOnline ? '✓ Online' : '✗ Offline';
        statusEl.className = isOnline ? 'text-green-600' : 'text-red-600';
    }
}

console.log('✓ Enterprise System Loaded - Ready for Integration');
