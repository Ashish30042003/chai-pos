// Supabase Configuration
const SUPABASE_URL = 'https://stxehkasvwxkbpoiifir.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0eGVoa2Fzdnd4a2Jwb2lpZmlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5MjIxMDgsImV4cCI6MjA3ODQ5ODEwOH0.Fl6kEg99OuveCLrGp2DdECgxrVEooovn6QgKqRZokZY';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const defaultConfig = {
    store_name: "Chai Corner POS",
    currency_symbol: "₹",
    footer_text: "Thank you for your visit!"
};

const defaultMenuItems = [
    { id: 'chai-regular', name: 'Regular Chai', price: 15, icon: '☕', stock: 100 },
    { id: 'chai-masala', name: 'Masala Chai', price: 20, icon: '🫖', stock: 50 },
    { id: 'chai-ginger', name: 'Ginger Chai', price: 18, icon: '🫚', stock: 50 },
    { id: 'chai-cardamom', name: 'Cardamom Chai', price: 22, icon: '🌿', stock: 30 },
    { id: 'chai-kulhad', name: 'Kulhad Chai', price: 25, icon: '🏺', stock: 40 },
    { id: 'chai-cutting', name: 'Cutting Chai', price: 10, icon: '🥃', stock: 100 },
    { id: 'biscuit', name: 'Biscuit', price: 5, icon: '🍪', stock: 200 },
    { id: 'samosa', name: 'Samosa', price: 12, icon: '🥟', stock: 60 }
];

let menuItems = [], currentOrder = [], allOrders = [], customers = [], lastReceiptData = null, currentCustomer = null, currentDiscountPercentage = 0;
let currentUser = null, isGuestMode = false;

document.addEventListener('DOMContentLoaded', initializeApp);

async function initializeApp() {
    const { data: { user } } = await supabase.auth.getUser();
    currentUser = user;
    isGuestMode = localStorage.getItem('isGuestMode') === 'true';

    if (!currentUser && !isGuestMode) {
        window.location.href = '/';
        return;
    }

    if (isGuestMode) {
        console.log('Running in Guest Mode');
        loadLocalData();
    } else {
        console.log('User logged in:', currentUser.email);
        await loadCloudData();
    }

    document.getElementById('store-title').textContent = defaultConfig.store_name;
    document.getElementById('currency-display').textContent = defaultConfig.currency_symbol;
    document.getElementById('currency-subtotal').textContent = defaultConfig.currency_symbol;
    document.getElementById('currency-total').textContent = defaultConfig.currency_symbol;

    renderAll();
    setupEventListeners();
}

function renderAll() {
    renderMenuItems();
    updateCurrentDate();
    updateDailyTotal();
}

function loadLocalData() {
    const storedMenu = localStorage.getItem('posMenuItems');
    menuItems = storedMenu ? JSON.parse(storedMenu) : [...defaultMenuItems];
    if (!storedMenu) saveMenuToStorage();

    const storedOrders = localStorage.getItem('posAllOrders');
    if (storedOrders) allOrders = JSON.parse(storedOrders);
    
    const storedCustomers = localStorage.getItem('posCustomers');
    if (storedCustomers) customers = JSON.parse(storedCustomers);
}

async function loadCloudData() {
    try {
        showLoading();
        const [menuResponse, ordersResponse, customersResponse] = await Promise.all([
            supabase.from('menu_items').select('*').eq('user_id', currentUser.id),
            supabase.from('orders').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(100),
            supabase.from('customers').select('*').eq('user_id', currentUser.id)
        ]);

        if (menuResponse.error) throw menuResponse.error;
        if (ordersResponse.error) throw ordersResponse.error;

        if (menuResponse.data.length === 0) {
            console.log('No cloud menu found. Populating with defaults.');
            const itemsToInsert = defaultMenuItems.map(item => ({ ...item, user_id: currentUser.id }));
            const { data: newItems, error: insertError } = await supabase.from('menu_items').insert(itemsToInsert).select();
            if (insertError) throw insertError;
            menuItems = newItems;
        } else {
            menuItems = menuResponse.data;
        }

        allOrders = ordersResponse.data || [];
        customers = customersResponse.data || [];

        saveMenuToStorage();
        saveOrdersToStorage();
        saveCustomersToStorage();
    } catch (error) {
        showToast('Could not load cloud data. Using local version.', 'error');
        console.error('Error loading cloud data:', error);
        loadLocalData();
    } finally {
        hideLoading();
    }
}

function saveMenuToStorage() { localStorage.setItem('posMenuItems', JSON.stringify(menuItems)); }
function saveOrdersToStorage() { localStorage.setItem('posAllOrders', JSON.stringify(allOrders)); }
function saveCustomersToStorage() { localStorage.setItem('posCustomers', JSON.stringify(customers)); }

function renderMenuItems() {
    const container = document.getElementById('menu-items');
    container.innerHTML = '';
    menuItems.forEach(item => {
        const isSoldOut = item.stock <= 0;
        const itemElement = document.createElement('div');
        itemElement.className = `menu-item p-3 lg:p-4 rounded-lg shadow-md transition-all duration-200 border-2 border-transparent relative ${isSoldOut ? 'bg-gray-200 opacity-60 cursor-not-allowed' : 'bg-white hover:shadow-lg active:shadow-xl hover:border-amber-300 active:border-amber-400 cursor-pointer touch-manipulation'}`;
        itemElement.innerHTML = `<div class="text-center"><div class="text-2xl lg:text-3xl mb-1 lg:mb-2">${item.icon}</div><div class="font-semibold text-gray-800 text-xs lg:text-sm mb-1 leading-tight">${item.name}</div><div class="text-amber-600 font-bold text-sm lg:text-base">₹${item.price}</div></div>${isSoldOut ? '<div class="absolute inset-0 bg-black bg-opacity-30 rounded-lg flex items-center justify-center"><span class="text-white font-bold text-sm bg-red-600 px-2 py-1 rounded">SOLD OUT</span></div>' : ''}`;
        if (!isSoldOut) itemElement.addEventListener('click', () => addToOrder(item));
        container.appendChild(itemElement);
    });
}

function renderCurrentOrder() {
    const orderContainer = document.getElementById('order-items');
    const mobileOrderContainer = document.getElementById('mobile-order-items');
    
    if (currentOrder.length === 0) {
        const placeholder = '<div class="text-gray-500 text-center py-10">No items added yet</div>';
        orderContainer.innerHTML = placeholder; 
        mobileOrderContainer.innerHTML = placeholder;
        updateOrderTotal(); 
        return;
    }

    orderContainer.innerHTML = ''; 
    mobileOrderContainer.innerHTML = '';
    currentOrder.forEach((item, index) => {
        const itemHTML = `<div class="flex items-center justify-between bg-gray-50 p-2 lg:p-3 rounded-lg"><div class="flex-1 min-w-0"><div class="font-semibold text-gray-800 text-sm lg:text-base truncate">${item.name}</div><div class="text-xs lg:text-sm text-gray-600">₹${item.price} each</div></div><div class="flex items-center space-x-1 lg:space-x-2 ml-2"><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-red-500 hover:bg-red-600 active:bg-red-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="-1">-</button><span class="w-6 lg:w-8 text-center font-semibold text-sm lg:text-base">${item.quantity}</span><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-green-500 hover:bg-green-600 active:bg-green-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="1">+</button><div class="ml-2 lg:ml-3 font-bold text-amber-600 min-w-12 lg:min-w-16 text-right text-sm lg:text-base">₹${item.total.toFixed(2)}</div></div></div>`;
        orderContainer.innerHTML += itemHTML; 
        mobileOrderContainer.innerHTML += itemHTML;
    });

    document.querySelectorAll('.quantity-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.currentTarget.dataset.index);
            const change = parseInt(e.currentTarget.dataset.change);
            updateQuantity(index, change);
        });
    });
    updateOrderTotal();
}

function updateOrderTotal() {
    const subtotal = currentOrder.reduce((sum, item) => sum + item.total, 0);
    const discountAmount = (subtotal * currentDiscountPercentage) / 100;
    const total = subtotal - discountAmount;

    document.getElementById('subtotal').textContent = subtotal.toFixed(2);
    document.getElementById('total').textContent = total.toFixed(2);
    document.getElementById('mobile-subtotal').textContent = subtotal.toFixed(2);
    document.getElementById('mobile-total').textContent = total.toFixed(2);
}

function updateDailyTotal() {
    const today = new Date().toDateString();
    const todayOrders = allOrders.filter(order => new Date(order.timestamp).toDateString() === today);
    const dailyTotal = todayOrders.reduce((sum, order) => sum + order.total, 0);
    document.getElementById('daily-total').textContent = dailyTotal.toFixed(2);
}

function updateCurrentDate() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('current-date').textContent = `${dateStr} ${timeStr}`;
}

function setupEventListeners() {
    document.getElementById('clear-order').addEventListener('click', clearOrder);
    document.getElementById('complete-order').addEventListener('click', handleCompleteOrder);
    document.getElementById('close-mobile-order-btn').addEventListener('click', () => hideModal('mobile-order-modal'));
    document.getElementById('mobile-clear-order').addEventListener('click', clearOrder);
    document.getElementById('mobile-complete-order').addEventListener('click', handleCompleteOrder);
    
    ['settings-modal', 'history-modal', 'reports-modal', 'customers-modal', 'receipt-modal', 'mobile-order-modal'].forEach(id => {
        document.getElementById(id).addEventListener('click', (e) => { 
            if (e.target.id === id) hideModal(id); 
        });
    });
    
    setInterval(updateCurrentDate, 60000);
}

function addToOrder(item) {
    const existingItem = currentOrder.find(orderItem => orderItem.id === item.id);
    const availableStock = item.stock;
    if (existingItem) {
        if (existingItem.quantity < availableStock) {
            existingItem.quantity += 1;
            existingItem.total = existingItem.quantity * existingItem.price;
        } else showToast(`Stock limit reached for ${item.name}`, 'error');
    } else {
        if (availableStock > 0) currentOrder.push({ id: item.id, name: item.name, price: item.price, quantity: 1, total: item.price });
        else showToast(`${item.name} is out of stock`, 'error');
    }
    renderCurrentOrder();
}

function updateQuantity(index, change) {
    const item = currentOrder[index];
    if (!item) return;
    const menuItem = menuItems.find(mi => mi.id === item.id);
    const newQuantity = item.quantity + change;
    if (newQuantity <= 0) currentOrder.splice(index, 1);
    else if (menuItem && newQuantity > menuItem.stock) showToast(`Stock limit reached for ${item.name}`, 'error');
    else { item.quantity = newQuantity; item.total = item.quantity * item.price; }
    renderCurrentOrder();
}

function clearOrder() {
    currentOrder = [];
    currentDiscountPercentage = 0;
    renderCurrentOrder();
}

async function handleCompleteOrder() {
    if (currentOrder.length === 0) { 
        showToast("Order is empty!", "error"); 
        return; 
    }
    showLoading();

    const subtotal = currentOrder.reduce((sum, item) => sum + item.total, 0);
    const discountAmount = (subtotal * currentDiscountPercentage) / 100;
    const total = subtotal - discountAmount;
    const orderTimestamp = new Date().toISOString();
    const orderData = {
        id: `order-${Date.now()}`,
        items: [...currentOrder],
        subtotal,
        discountPercentage: currentDiscountPercentage,
        discountAmount,
        total: total,
        timestamp: orderTimestamp,
        user_id: currentUser ? currentUser.id : null,
        customer_id: currentCustomer ? currentCustomer.id : null
    };

    let stockUpdated = updateStock();
    if (!stockUpdated) {
        hideLoading();
        showToast("Stock error. Check cart.", "error");
        renderMenuItems();
        renderCurrentOrder();
        return;
    }

    allOrders.push(orderData);
    saveOrdersToStorage();
    saveMenuToStorage();

    if (currentUser && !isGuestMode) {
        const { error } = await supabase.from('orders').insert({
            user_id: orderData.user_id,
            customer_id: orderData.customer_id,
            subtotal: orderData.subtotal,
            discount_percentage: orderData.discountPercentage,
            discount_amount: orderData.discountAmount,
            items: orderData.items,
            total: orderData.total,
            created_at: orderData.timestamp
        });
        if (error) {
            showToast('Could not save to cloud.', 'error');
            console.error('Supabase order insert:', error);
        }
    }
    
    lastReceiptData = orderData;
    currentOrder = [];
    currentDiscountPercentage = 0;
    handleRemoveCustomer();

    setTimeout(() => {
        hideLoading(); 
        renderCurrentOrder(); 
        updateDailyTotal(); 
        renderMenuItems(); 
        hideModal('mobile-order-modal'); 
        showSuccess();
    }, 500);
}

function updateStock() {
    for (const orderItem of currentOrder) {
        const menuItem = menuItems.find(mi => mi.id === orderItem.id);
        if (!menuItem || orderItem.quantity > menuItem.stock) {
            orderItem.quantity = menuItem.stock;
            orderItem.total = orderItem.quantity * orderItem.price;
            return false;
        }
        menuItem.stock -= orderItem.quantity;
    }
    return true;
}

function handleRemoveCustomer() {
    currentCustomer = null;
    document.getElementById('customer-display').classList.add('hidden');
    document.getElementById('customer-name').textContent = '';
}

function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const modalContent = modal.querySelector('.modal-content');
    modal.classList.remove('hidden');
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        if (modalContent) modalContent.classList.remove('scale-95', 'opacity-0', 'translate-y-full');
    }, 10);
}

function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const modalContent = modal.querySelector('.modal-content');
    modal.classList.add('opacity-0');
    if (modalContent) {
        if (modalId === 'mobile-order-modal') modalContent.classList.add('translate-y-full');
        else modalContent.classList.add('scale-95', 'opacity-0');
    }
    setTimeout(() => { modal.classList.add('hidden'); }, 200);
}

function showLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.remove('hidden');
    setTimeout(() => { overlay.classList.remove('opacity-0'); }, 10);
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.add('opacity-0');
    setTimeout(() => { overlay.classList.add('hidden'); }, 200);
}

function showSuccess() {
    const successMsg = document.getElementById('success-message');
    successMsg.classList.remove('hidden');
    setTimeout(() => { successMsg.classList.remove('translate-x-full'); }, 10);
    setTimeout(() => { successMsg.classList.add('translate-x-full'); }, 3000);
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const bgColor = type === 'error' ? 'bg-red-500' : 'bg-green-500';
    toast.className = `fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm ${bgColor} text-white px-4 py-3 rounded-lg shadow-lg transform translate-y-full transition-transform duration-300 z-[70]`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.classList.remove('translate-y-full'); }, 10);
    setTimeout(() => {
        toast.classList.add('translate-y-full');
        setTimeout(() => { toast.remove(); }, 300);
    }, 3000);
}

if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            await navigator.serviceWorker.register('/service-worker.js');
            console.log('✓ Service Worker registered');
        } catch (error) {
            console.log('Service Worker registration failed:', error);
        }
    });
}
