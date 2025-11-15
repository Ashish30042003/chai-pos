/**
 * CHAI POS - ADMIN DASHBOARD
 * Comprehensive management interface for subscriptions, payments, and analytics
 */

let supabase;
let currentUser;
let currentSection = 'dashboard';

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
  initializeSupabase();
  await authenticateUser();
  loadDashboard();
});

function initializeSupabase() {
  const SUPABASE_URL = localStorage.getItem('supabase_url');
  const SUPABASE_KEY = localStorage.getItem('supabase_key');
  
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    alert('Supabase credentials not found. Please login first.');
    window.location.href = '/POS.html';
    return;
  }
  
  supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

async function authenticateUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error || !user) {
      window.location.href = '/POS.html';
      return;
    }
    
    currentUser = user;
    document.getElementById('user-email').textContent = user.email;
    
  } catch (error) {
    console.error('Authentication error:', error);
    window.location.href = '/POS.html';
  }
}

// ==================== NAVIGATION ====================

function showSection(section) {
  // Hide all sections
  document.querySelectorAll('main section').forEach(el => {
    el.classList.add('hidden');
  });
  
  // Show selected section
  const sectionEl = document.getElementById(`${section}-section`);
  if (sectionEl) {
    sectionEl.classList.remove('hidden');
    showLoading(`${section}-section`);
  }
  
  currentSection = section;
  
  // Load section-specific data
  switch(section) {
    case 'subscribers':
      loadSubscribers();
      break;
    case 'payments':
      loadPayments();
      break;
    case 'orders':
      loadOrders();
      break;
    case 'reports':
      loadReports();
      break;
    default:
      loadDashboard();
  }
}

function showError(message) {
  showToast(message, 'error');
}

// ==================== DASHBOARD ====================

async function loadDashboard() {
  showLoading('dashboard-section');
  try {
    // Get stats
    const stats = await getDashboardStats();
    
    // Update stat cards
    document.getElementById('stat-total-subscribers').textContent = stats.totalSubscribers;
    document.getElementById('stat-monthly-revenue').textContent = stats.monthlyRevenue.toLocaleString();
    document.getElementById('stat-total-orders').textContent = stats.totalOrders;
    document.getElementById('stat-avg-order').textContent = stats.avgOrderValue.toLocaleString();
    
    // Load recent data
    await loadRecentSubscribers();
    await loadRecentPayments();
    
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showError('Could not load dashboard data. Please try again later.');
  } finally {
    hideLoading('dashboard-section');
  }
}

async function loadRecentPayments() {
  try {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(5);
    
    const tbody = document.getElementById('payments-table');
    if (!payments || payments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-gray-500">No recent payments</td></tr>';
      return;
    }
    
    tbody.innerHTML = payments.map(p => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${p.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm bg-blue-100">${p.plan}</span></td>
        <td class="px-4 py-3 font-semibold">₹${p.amount.toLocaleString()}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm ${getPaymentStatusBadge(p.status)}">${p.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(p.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3">
          ${p.status === 'completed' ? `<button onclick="issueRefund('${p.id}', ${p.amount})" class="text-red-600 text-sm font-semibold">Refund</button>` : '-'}
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load recent payments.');
  }
}

async function getDashboardStats() {
  try {
    // Get subscribers
    const { data: subscribers } = await supabase
      .from('subscriptions')
      .select('plan, id')
      .eq('status', 'active');
    
    // Get payments
    const { data: payments } = await supabase
      .from('payments')
      .select('amount')
      .eq('status', 'completed');
    
    // Get orders
    const { data: orders } = await supabase
      .from('orders')
      .select('total');
    
    const monthlyRevenue = (payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
    const avgOrderValue = (orders || []).length > 0 
      ? Math.round((orders || []).reduce((sum, o) => sum + (o.total || 0), 0) / (orders || []).length)
      : 0;
    
    return {
      totalSubscribers: (subscribers || []).length,
      monthlyRevenue: monthlyRevenue,
      totalOrders: (orders || []).length,
      avgOrderValue: avgOrderValue
    };
  } catch (error) {
    console.error('Error getting stats:', error);
    showError('Could not retrieve dashboard stats.');
    return {
      totalSubscribers: 0,
      monthlyRevenue: 0,
      totalOrders: 0,
      avgOrderValue: 0
    };
  }
}

async function loadRecentSubscribers() {
  try {
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('id, plan, status, user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(5);
    
    const tbody = document.getElementById('subscribers-table');
    if (!subscriptions || subscriptions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-gray-500">No subscribers yet</td></tr>';
      return;
    }
    
    tbody.innerHTML = subscriptions.map(sub => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${sub.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getPlanBadgeClass(sub.plan)}">${sub.plan.toUpperCase()}</span></td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadgeClass(sub.status)}">${sub.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(sub.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3"><button onclick="manageSubscription('${sub.user_id}')" class="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-sm">Manage</button></td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load recent subscribers.');
  }
}

// ==================== SUBSCRIBERS ====================

async function loadSubscribers() {
  showLoading('subscribers-section');
  try {
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false });
    
    const tbody = document.getElementById('subscribers-table');
    if (!subscriptions || subscriptions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-gray-500">No subscribers yet</td></tr>';
      return;
    }
    
    tbody.innerHTML = subscriptions.map(sub => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${sub.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getPlanBadgeClass(sub.plan)}">${sub.plan.toUpperCase()}</span></td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadgeClass(sub.status)}">${sub.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(sub.renewal_date).toLocaleDateString()}</td>
        <td class="px-4 py-3">
          <button onclick="manageSubscription('${sub.user_id}')" class="bg-amber-600 text-white px-3 py-1 rounded text-sm mr-2">Edit</button>
          <button onclick="cancelSubscription('${sub.user_id}')" class="bg-red-600 text-white px-3 py-1 rounded text-sm">Cancel</button>
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load subscribers.');
  } finally {
    hideLoading('subscribers-section');
  }
}

async function loadRecentSubscribers() {
  try {
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('id, plan, status, user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(5);
    
    const tbody = document.getElementById('subscribers-table');
    if (!subscriptions || subscriptions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-gray-500">No subscribers yet</td></tr>';
      return;
    }
    
    tbody.innerHTML = subscriptions.map(sub => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${sub.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getPlanBadgeClass(sub.plan)}">${sub.plan.toUpperCase()}</span></td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadgeClass(sub.status)}">${sub.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(sub.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3"><button onclick="manageSubscription('${sub.user_id}')" class="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-sm">Manage</button></td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load recent subscribers.');
  }
}

async function loadPayments() {
  showLoading('payments-section');
  try {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false });
    
    const tbody = document.getElementById('payments-table');
    if (!payments || payments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-gray-500">No payments yet</td></tr>';
        return;
    }
    
    tbody.innerHTML = payments.map(p => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${p.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm bg-blue-100">${p.plan}</span></td>
        <td class="px-4 py-3 font-semibold">₹${p.amount.toLocaleString()}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm ${getPaymentStatusBadge(p.status)}">${p.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(p.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3">
          ${p.status === 'completed' ? `<button onclick="issueRefund('${p.id}', ${p.amount})" class="text-red-600 text-sm font-semibold">Refund</button>` : '-'}
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load payments.');
  } finally {
    hideLoading('payments-section');
  }
}

async function loadOrders() {
  showLoading('orders-section');
  try {
    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    
    const tbody = document.getElementById('orders-table');
    if (!orders || orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-gray-500">No orders yet</td></tr>';
        return;
    }
    
    tbody.innerHTML = orders.map(o => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${o.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3">₹${o.total || 0}</td>
        <td class="px-4 py-3">${o.items?.length || 0}</td>
        <td class="px-4 py-3">${new Date(o.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 bg-green-100 text-green-800 rounded text-sm">Completed</span></td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load orders.');
  } finally {
    hideLoading('orders-section');
  }
}

async function loadReports() {
    hideLoading('reports-section');
    const today = new Date();
    const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    document.getElementById('report-from-date').valueAsDate = lastMonth;
    document.getElementById('report-to-date').valueAsDate = today;
}

function manageSubscription(userId) {
  const plans = ['free', 'basic', 'pro', 'premium'];
  const newPlan = prompt(`Enter new plan (${plans.join(', ')}):`, 'pro');
  
  if (newPlan && plans.includes(newPlan)) {
    upgradeUserPlan(userId, newPlan);
  }
}

async function upgradeUserPlan(userId, newPlan) {
  try {
    const renewalDate = new Date();
    renewalDate.setMonth(renewalDate.getMonth() + 1);
    
    await supabase
      .from('subscriptions')
      .update({ plan: newPlan, status: 'active', renewal_date: renewalDate.toISOString() })
      .eq('user_id', userId);
    
    alert('Subscription updated successfully');
    loadSubscribers();
  } catch (error) {
    console.error('Error:', error);
    showError('Error updating subscription');
  }
}

async function cancelSubscription(userId) {
  if (!confirm('Cancel this subscription?')) return;
  
  try {
    await supabase
      .from('subscriptions')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('user_id', userId);
    
    alert('Subscription cancelled');
    loadSubscribers();
  } catch (error) {
    console.error('Error:', error);
    showError('Error cancelling subscription');
  }
}

// ==================== PAYMENTS ====================

async function loadPayments() {
  try {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false });
    
    const tbody = document.getElementById('payments-table');
    if (!payments) return;
    
    tbody.innerHTML = payments.map(p => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${p.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm bg-blue-100">${p.plan}</span></td>
        <td class="px-4 py-3 font-semibold">₹${p.amount.toLocaleString()}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded text-sm ${getPaymentStatusBadge(p.status)}">${p.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(p.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3">
          ${p.status === 'completed' ? `<button onclick="issueRefund('${p.id}', ${p.amount})" class="text-red-600 text-sm font-semibold">Refund</button>` : '-'}
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load payments.');
  }
}

async function loadRecentPayments() {
  try {
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(5);
    
    const tbody = document.getElementById('payments-table');
    if (!payments) return;
    
    tbody.innerHTML = payments.map(p => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${p.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3">${p.plan}</td>
        <td class="px-4 py-3">₹${p.amount}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 bg-green-100 text-green-800 rounded text-sm">Completed</span></td>
        <td class="px-4 py-3">${new Date(p.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3"><button onclick="issueRefund('${p.id}', ${p.amount})" class="text-red-600 text-sm">Refund</button></td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load recent payments.');
  }
}

function issueRefund(paymentId, amount) {
  const modal = document.getElementById('refund-modal');
  modal.dataset.paymentId = paymentId;
  document.getElementById('refund-amount').value = amount;
  modal.classList.remove('hidden');
}

async function confirmRefund() {
  const paymentId = document.getElementById('refund-modal').dataset.paymentId;
  const amount = document.getElementById('refund-amount').value;
  const reason = document.getElementById('refund-reason').value;
  
  if (!amount || !reason) {
    alert('Please fill all fields');
    return;
  }
  
  try {
    await supabase
      .from('payments')
      .update({ status: 'refunded', refund_amount: amount, refund_reason: reason, refunded_at: new Date().toISOString() })
      .eq('id', paymentId);
    
    alert('Refund issued successfully');
    closeModal('refund-modal');
    loadPayments();
  } catch (error) {
    console.error('Error:', error);
    showError('Error issuing refund');
  }
}

// ==================== ORDERS ====================

async function loadOrders() {
  try {
    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    
    const tbody = document.getElementById('orders-table');
    if (!orders) return;
    
    tbody.innerHTML = orders.map(o => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${o.user_id.substring(0, 8)}...</td>
        <td class="px-4 py-3">₹${o.total || 0}</td>
        <td class="px-4 py-3">${o.items?.length || 0}</td>
        <td class="px-4 py-3">${new Date(o.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 bg-green-100 text-green-800 rounded text-sm">Completed</span></td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load orders.');
  }
}

// ==================== REPORTS ====================

async function loadReports() {
  const today = new Date();
  const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  document.getElementById('report-from-date').valueAsDate = lastMonth;
  document.getElementById('report-to-date').valueAsDate = today;
}

async function generateReport(type) {
  const fromDate = document.getElementById('report-from-date').value;
  const toDate = document.getElementById('report-to-date').value;
  
  if (!fromDate || !toDate) {
    alert('Please select date range');
    return;
  }
  
  alert(`Report generated: ${type} from ${fromDate} to ${toDate}`);
}

function downloadReport() {
  alert('CSV export coming soon');
}

// ==================== UTILITIES ====================

function getPlanBadgeClass(plan) {
  const classes = {
    free: 'bg-gray-100 text-gray-800',
    basic: 'bg-blue-100 text-blue-800',
    pro: 'bg-purple-100 text-purple-800',
    premium: 'bg-amber-100 text-amber-800'
  };
  return classes[plan] || 'bg-gray-100 text-gray-800';
}

function getStatusBadgeClass(status) {
  const classes = {
    active: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800',
    expired: 'bg-yellow-100 text-yellow-800'
  };
  return classes[status] || 'bg-gray-100 text-gray-800';
}

function getPaymentStatusBadge(status) {
  const classes = {
    completed: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    pending: 'bg-yellow-100 text-yellow-800',
    refunded: 'bg-purple-100 text-purple-800'
  };
  return classes[status] || 'bg-gray-100 text-gray-800';
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.add('hidden');
}

function showError(message) {
  alert(`Error: ${message}`);
}

async function handleLogout() {
  await supabase.auth.signOut();
  window.location.href = '/POS.html';
}

// Update connection status
setInterval(() => {
  const isOnline = navigator.onLine;
  const status = document.getElementById('connection-status');
  if (status) {
    status.textContent = isOnline ? '✓ Online' : '✗ Offline';
    status.className = isOnline ? 'text-green-600' : 'text-red-600';
  }
}, 1000);
