/**
 * CHAI POS - ADMIN DASHBOARD (REFACTORED)
 * Comprehensive management interface for subscriptions, payments, and analytics
 */

let supabase;
let currentUser;
let currentSection = 'dashboard';
let revenueChart = null;
let plansChart = null;

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
  initializeSupabase();
  await authenticateUser();
  loadDashboard();
});

function initializeSupabase() {
  // Directly initialize Supabase with the public credentials
  const SUPABASE_URL = 'https://stxehkasvwxkbpoiifir.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0eGVoa2Fzdnd4a2Jwb2lpZmlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5MjIxMDgsImV4cCI6MjA3ODQ5ODEwOH0.Fl6kEg99OuveCLrGp2DdECgxrVEooovn6QgKqRZokZY';
  supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

async function authenticateUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error || !user) { // If no user is logged in, redirect.
      window.location.href = '/';
      return;
    }
    
    currentUser = user;
    
    // CRITICAL: Verify if the user is an admin.
    const isAdmin = await window.EnterpriseSystem.adminDashboard.verifyAdminAccess(supabase, user.id);
    if (!isAdmin) {
      alert('Access Denied. You do not have permission to view this page.');
      window.location.href = '/'; // Redirect non-admins to the login page
      return;
    }
    
    document.getElementById('user-email').textContent = user.email;
    
  } catch (error) {
    console.error('Authentication error:', error);
    window.location.href = '/';
  }
}

// ==================== NAVIGATION ====================

function showSection(section) {
  // Hide all sections
  document.querySelectorAll('main section').forEach(el => {
    el.classList.add('hidden');
  });
  
  // Update active tab
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('bg-amber-800');
  });
  const activeBtn = document.querySelector(`.nav-btn[onclick="showSection('${section}')"]`);
  if (activeBtn) {
    activeBtn.classList.add('bg-amber-800');
  }
  document.getElementById('page-title').textContent = section.charAt(0).toUpperCase() + section.slice(1);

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

function showLoading(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        const table = section.querySelector('tbody');
        if (table) {
            table.innerHTML = `<tr><td colspan="10" class="py-8 text-center text-gray-500">Loading...</td></tr>`;
        }
    }
}

function hideLoading(sectionId) {
    // The loading indicator is inside the table body, which gets replaced by content.
    // This function is kept for consistency, but the main logic is in the rendering functions.
}


// ==================== DASHBOARD ====================

async function loadDashboard() {
  showLoading('dashboard-section');
  try {
    // Get stats
    const stats = await getDashboardStats();
    
    // Update stat cards
    document.getElementById('stat-total-subscribers').textContent = stats.totalSubscribers || 0;
    document.getElementById('stat-monthly-revenue').textContent = (stats.monthlyRevenue || 0).toLocaleString();
    document.getElementById('stat-total-orders').textContent = stats.totalOrders || 0;
    document.getElementById('stat-avg-order').textContent = (stats.avgOrderValue || 0).toLocaleString();
    
    // Load recent data
    // The dashboard view can show a snippet of recent subscribers.
    await loadSubscribers(5); // Load 5 most recent subscribers
    
    // Render charts
    renderRevenueChart(stats.revenueData);
    renderPlansChart(stats.planDistribution);
    
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showError('Could not load dashboard data. Please try again later.');
  } finally {
    // hideLoading is implicitly handled by content rendering.
  }
}

async function getDashboardStats() {
  try {
    const thirtyDaysAgo = new Date(new Date().setDate(new Date().getDate() - 30)).toISOString();

    // Get subscribers
    const { data: subscribers } = await supabase
      .from('subscriptions')
      .select('plan, id')
      .eq('status', 'active');
    
    // Get payments from the last 30 days
    const { data: payments } = await supabase
      .from('payments')
      .select('amount, created_at')
      .eq('status', 'completed')
      .gte('created_at', thirtyDaysAgo);
    
    // Get orders
    const { data: orders } = await supabase
      .from('orders')
      .select('total');
    
    const monthlyRevenue = (payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
    const avgOrderValue = (orders || []).length > 0 
      ? Math.round((orders || []).reduce((sum, o) => sum + (o.total || 0), 0) / (orders || []).length)
      : 0;
    
    // Process data for charts
    const planDistribution = (subscribers || []).reduce((acc, sub) => {
      acc[sub.plan] = (acc[sub.plan] || 0) + 1;
      return acc;
    }, {});

    const revenueByDay = (payments || []).reduce((acc, p) => {
      const day = new Date(p.created_at).toISOString().split('T')[0];
      acc[day] = (acc[day] || 0) + p.amount;
      return acc;
    }, {});

    const revenueData = {
      labels: Object.keys(revenueByDay).sort(),
      data: Object.values(revenueByDay)
    };

    return {
      totalSubscribers: (subscribers || []).length,
      monthlyRevenue: monthlyRevenue,
      totalOrders: (orders || []).length,
      avgOrderValue: avgOrderValue,
      planDistribution,
      revenueData
    };
  } catch (error) {
    console.error('Error getting stats:', error);
    showError('Could not retrieve dashboard stats.');
    return {
      totalSubscribers: 0,
      monthlyRevenue: 0,
      totalOrders: 0,
      avgOrderValue: 0,
      planDistribution: {},
      revenueData: { labels: [], data: [] }
    };
  }
}

async function loadSubscribers(limit = 50) {
  try {
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('*, users(email)') // Join with users table to get email
      .order('created_at', { ascending: false })
      .limit(limit);
    
    const tbody = document.getElementById('subscribers-table');
    if (!subscriptions || subscriptions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-gray-500">No subscribers yet</td></tr>';
      return;
    }
    
    tbody.innerHTML = subscriptions.map(sub => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${sub.users?.email || sub.user_id.substring(0, 8) + '...'}</td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getPlanBadgeClass(sub.plan)}">${sub.plan.toUpperCase()}</span></td>
        <td class="px-4 py-3"><span class="px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadgeClass(sub.status)}">${sub.status.toUpperCase()}</span></td>
        <td class="px-4 py-3">${new Date(sub.start_date).toLocaleDateDateString()}</td>
        <td class="px-4 py-3">${sub.next_billing_date ? new Date(sub.next_billing_date).toLocaleDateString() : 'N/A'}</td>
        <td class="px-4 py-3">${new Date(sub.created_at).toLocaleDateString()}</td>
        <td class="px-4 py-3">
          <button onclick="manageSubscription('${sub.user_id}')" class="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 text-sm">Manage</button>
        </td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error:', error);
    showError('Could not load subscribers.');
  }
}

async function loadPayments(limit = 50) {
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
        <td class="px-4 py-3">${p.user_id ? p.user_id.substring(0, 8) : 'N/A'}...</td>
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

async function loadOrders(limit = 50) {
  showLoading('orders-section');
  try {
    const { data: orders } = await supabase
      .from('orders')
      .select('*, users(email)')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    const tbody = document.getElementById('orders-table');
    if (!orders || orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-gray-500">No orders yet</td></tr>';
        return;
    }
    
    tbody.innerHTML = orders.map(o => `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3">${o.users?.email || o.user_id.substring(0, 8) + '...'}</td>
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

// ==================== REPORTS ====================

async function loadReports() {
    hideLoading('reports-section');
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

// ==================== CHARTS ====================

function renderRevenueChart(revenueData) {
  const ctx = document.getElementById('revenue-chart').getContext('2d');
  if (revenueChart) {
    revenueChart.destroy();
  }
  revenueChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: revenueData.labels,
      datasets: [{
        label: 'Revenue',
        data: revenueData.data,
        borderColor: '#16a34a', // green-600
        backgroundColor: 'rgba(22, 163, 74, 0.1)',
        fill: true,
        tension: 0.3,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) { return '₹' + value; }
          }
        }
      }
    }
  });
}

function renderPlansChart(planData) {
  const ctx = document.getElementById('plans-chart').getContext('2d');
  if (plansChart) {
    plansChart.destroy();
  }
  plansChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(planData),
      datasets: [{
        label: 'Subscribers',
        data: Object.values(planData),
        backgroundColor: [
          '#6b7280', // gray-500 for free
          '#3b82f6', // blue-500 for basic
          '#8b5cf6', // violet-500 for pro
          '#f59e0b'  // amber-500 for premium
        ],
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });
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

async function handleLogout() {
  await supabase.auth.signOut();
  window.location.href = '/';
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
