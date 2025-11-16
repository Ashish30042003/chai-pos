// Supabase Configuration
const SUPABASE_URL = 'https://stxehkasvwxkbpoiifir.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0eGVoa2Fzdnd4a2Jwb2lpZmlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5MjIxMDgsImV4cCI6MjA3ODQ5ODEwOH0.Fl6kEg99OuveCLrGp2DdECgxrVEooovn6QgKqRZokZY';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const defaultConfig = {
    store_name: "चहा कॉर्नर POS",
    currency_symbol: "₹",
    footer_text: "आमचा चहा निवडल्याबद्दल धन्यवाद!"
};

const defaultMenuItems = [
    { id: 'chai-regular', name: 'साधा चहा', price: 15, icon: '☕', stock: 100 },
    { id: 'chai-masala', name: 'मसाला चहा', price: 20, icon: '🫖', stock: 50 },
    { id: 'chai-ginger', name: 'आले चहा', price: 18, icon: '🫚', stock: 50 },
    { id: 'chai-cardamom', name: 'वेलची चहा', price: 22, icon: '🌿', stock: 30 },
    { id: 'chai-kulhad', name: 'कुल्हड चहा', price: 25, icon: '🏺', stock: 40 },
    { id: 'chai-cutting', name: 'कटिंग चहा', price: 10, icon: '🥃', stock: 100 },
    { id: 'biscuit', name: 'बिस्कीट', price: 5, icon: '🍪', stock: 200 },
    { id: 'samosa', name: 'समोसा', price: 12, icon: '🥟', stock: 60 }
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
    setupSettingsModal(); // NEW: Setup settings content
}

// NEW: Setup settings modal content
function setupSettingsModal() {
    const settingsContent = document.querySelector('#settings-modal .flex-1');
    if (!settingsContent) return;
    
    settingsContent.innerHTML = `
        <div class="space-y-6">
            <div>
                <h3 class="text-lg font-semibold text-amber-800 mb-4">Add New Item</h3>
                <div class="grid grid-cols-2 gap-3">
                    <input type="text" id="new-item-name" placeholder="Item Name" class="col-span-2 p-2 border rounded">
                    <input type="number" id="new-item-price" placeholder="Price" class="p-2 border rounded">
                    <input type="text" id="new-item-icon" placeholder="Emoji Icon" class="p-2 border rounded">
                    <input type="number" id="new-item-stock" placeholder="Stock" class="col-span-2 p-2 border rounded">
                    <button id="add-item-btn" class="col-span-2 bg-green-600 text-white p-2 rounded hover:bg-green-700">Add Item</button>
                </div>
            </div>
            
            <div>
                <h3 class="text-lg font-semibold text-amber-800 mb-4">Manage Items</h3>
                <div id="manage-items-list" class="space-y-2 max-h-96 overflow-y-auto"></div>
            </div>
        </div>
    `;
}

function renderAll() {
    renderMenuItems();
    renderManageItems();
    renderCustomerList();
    renderOrderHistory();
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
    const floatingCartBtn = document.getElementById('floating-cart-btn');
    
    if (currentOrder.length > 0) floatingCartBtn.classList.remove('hidden');
    else { floatingCartBtn.classList.add('hidden'); hideModal('mobile-order-modal'); }

    if (currentOrder.length === 0) {
        const placeholder = '<div class="text-gray-500 text-center py-8 text-sm lg:text-base">अजून कोणतेही आयटम जोडलेले नाहीत</div>';
        orderContainer.innerHTML = placeholder; 
        mobileOrderContainer.innerHTML = placeholder;
        updateOrderTotal(); 
        return;
    }

    orderContainer.innerHTML = ''; 
    mobileOrderContainer.innerHTML = '';
    currentOrder.forEach((item, index) => {
        const itemHTML = `<div class="flex items-center justify-between bg-gray-50 p-2 lg:p-3 rounded-lg"><div class="flex-1 min-w-0"><div class="font-semibold text-gray-800 text-sm lg:text-base truncate">${item.name}</div><div class="text-xs lg:text-sm text-gray-600">प्रत्येकी ₹${item.price}</div></div><div class="flex items-center space-x-1 lg:space-x-2 ml-2"><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-red-500 hover:bg-red-600 active:bg-red-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="-1">-</button><span class="w-6 lg:w-8 text-center font-semibold text-sm lg:text-base">${item.quantity}</span><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-green-500 hover:bg-green-600 active:bg-green-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="1">+</button><div class="ml-2 lg:ml-3 font-bold text-amber-600 min-w-12 lg:min-w-16 text-right text-sm lg:text-base">₹${item.total.toFixed(2)}</div></div></div>`;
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
    document.getElementById('floating-cart-total').textContent = total.toFixed(2);
}

// NEW: Missing renderReceipt function
function renderReceipt(orderData) {
    const printArea = document.getElementById('print-area');
    if (!printArea) return;
    
    const orderDate = new Date(orderData.timestamp);
    const dateStr = orderDate.toLocaleDateString('en-IN');
    const timeStr = orderDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    
    const itemsHTML = orderData.items.map(item => `
        <div class="flex justify-between py-1 border-b border-dashed">
            <span>${item.name} x${item.quantity}</span>
            <span>₹${item.total.toFixed(2)}</span>
        </div>
    `).join('');
    
    const discountHTML = orderData.discountPercentage > 0 ? `
        <div class="flex justify-between py-1">
            <span>Discount (${orderData.discountPercentage}%)</span>
            <span>-₹${orderData.discountAmount.toFixed(2)}</span>
        </div>
    ` : '';
    
    printArea.innerHTML = `
        <div class="text-center mb-4">
            <div class="text-xl font-bold">${defaultConfig.store_name}</div>
            <div class="text-xs mt-2">${dateStr} | ${timeStr}</div>
            <div class="text-xs">Order #${orderData.id.slice(-6)}</div>
        </div>
        <div class="border-t border-b border-dashed py-3 mb-3">
            ${itemsHTML}
        </div>
        <div class="space-y-1 mb-3">
            <div class="flex justify-between font-semibold">
                <span>Subtotal:</span>
                <span>₹${orderData.subtotal.toFixed(2)}</span>
            </div>
            ${discountHTML}
            <div class="flex justify-between text-lg font-bold border-t pt-2">
                <span>TOTAL:</span>
                <span>₹${orderData.total.toFixed(2)}</span>
            </div>
        </div>
        <div class="text-center text-xs mt-4 border-t pt-3">
            ${defaultConfig.footer_text}
        </div>
    `;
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

function renderManageItems() {
    const container = document.getElementById('manage-items-list');
    if (!container) return;
    container.innerHTML = '';
    if (menuItems.length === 0) { 
        container.innerHTML = '<p class="text-gray-500 text-sm">No items found.</p>'; 
        return; 
    }
    menuItems.forEach(item => {
        const itemElement = document.createElement('div');
        itemElement.className = 'flex items-center justify-between p-3 bg-gray-50 rounded-lg';
        itemElement.innerHTML = `
            <div class="flex-1 min-w-0">
                <p class="font-medium text-sm truncate">${item.name} (${item.icon})</p>
                <p class="text-xs text-gray-600">Price: ₹${item.price} | Stock: ${item.stock}</p>
            </div>
            <div class="ml-2">
                <button class="edit-item-btn text-blue-600 hover:text-blue-800 p-1" data-id="${item.id}" title="Edit Item">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>
                    </svg>
                </button>
            </div>`;
        container.appendChild(itemElement);
    });
}

function renderOrderHistory() {
    const container = document.getElementById('history-list');
    if (!container) return;

    const selectedDate = document.getElementById('history-date-picker').value;
    const filteredOrders = allOrders.filter(order => {
        const orderDate = new Date(order.timestamp).toISOString().split('T')[0];
        return !selectedDate || orderDate === selectedDate;
    });

    if (filteredOrders.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm">No orders for this date.</p>';
        return;
    }

    container.innerHTML = filteredOrders.map(order => {
        const orderTime = new Date(order.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const itemsSummary = order.items.map(i => `${i.name} (x${i.quantity})`).join(', ');
        return `
            <div class="p-3 bg-gray-50 rounded-lg">
                <div class="flex justify-between items-center">
                    <p class="font-semibold text-sm">Order #${order.id.slice(-6)}</p>
                    <p class="font-bold text-sm">₹${order.total.toFixed(2)}</p>
                </div>
                <p class="text-xs text-gray-600 mt-1">${orderTime} - ${itemsSummary}</p>
            </div>
        `;
    }).join('');
}

function renderCustomerList() {
    const container = document.getElementById('customer-list');
    if (!container) return;
    container.innerHTML = '';
    if (customers.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm">No customers yet.</p>';
        return;
    }
    customers.forEach(customer => {
        const customerEl = document.createElement('div');
        customerEl.className = 'p-3 bg-gray-100 rounded-lg flex justify-between items-center';
        customerEl.innerHTML = `
            <div>
                <p class="font-semibold">${customer.name}</p>
                <p class="text-sm text-gray-600">${customer.phone || 'No phone'}</p>
            </div>
            <button class="select-customer-btn bg-blue-500 text-white px-3 py-1 rounded-md text-sm hover:bg-blue-600" data-customer-id="${customer.id}">Select</button>
        `;
        container.appendChild(customerEl);
    });
}

function setupEventListeners() {
    document.getElementById('clear-order').addEventListener('click', clearOrder);
    document.getElementById('complete-order').addEventListener('click', handleCompleteOrder);
    document.getElementById('floating-cart-btn').addEventListener('click', () => showModal('mobile-order-modal'));
    document.getElementById('close-mobile-order-btn').addEventListener('click', () => hideModal('mobile-order-modal'));
    document.getElementById('mobile-clear-order').addEventListener('click', clearOrder);
    document.getElementById('mobile-complete-order').addEventListener('click', handleCompleteOrder);
    document.getElementById('open-settings-btn').addEventListener('click', () => showModal('settings-modal'));
    document.getElementById('close-settings-btn').addEventListener('click', () => hideModal('settings-modal'));
    
    // Settings modal event delegation
    document.getElementById('settings-modal').addEventListener('click', (e) => {
        if (e.target.id === 'add-item-btn') handleAddNewItem();
        if (e.target.closest('.edit-item-btn')) handleManageItemsClick(e);
    });
    
    document.getElementById('open-history-btn').addEventListener('click', () => showModal('history-modal'));
    document.getElementById('close-history-btn').addEventListener('click', () => hideModal('history-modal'));
    document.getElementById('history-date-picker').addEventListener('change', renderOrderHistory);
    document.getElementById('open-reports-btn').addEventListener('click', () => showModal('reports-modal'));
    document.getElementById('close-reports-btn').addEventListener('click', () => hideModal('reports-modal'));
    document.getElementById('generate-report-btn').addEventListener('click', handleGenerateReport);
    document.getElementById('open-customers-btn').addEventListener('click', () => showModal('customers-modal'));
    document.getElementById('close-customers-btn').addEventListener('click', () => hideModal('customers-modal'));
    document.getElementById('add-customer-btn').addEventListener('click', handleAddCustomer);
    document.getElementById('customer-list').addEventListener('click', handleSelectCustomer);
    document.getElementById('remove-customer-btn').addEventListener('click', handleRemoveCustomer);
    document.getElementById('close-receipt-btn').addEventListener('click', () => hideModal('receipt-modal'));
    document.getElementById('print-receipt-btn').addEventListener('click', handlePrintReceipt);
    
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
        renderOrderHistory(); 
        renderMenuItems(); 
        renderManageItems();
        hideModal('mobile-order-modal'); 
        showSuccess();
        renderReceipt(orderData); 
        showModal('receipt-modal');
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

async function handleAddNewItem() {
    const name = document.getElementById('new-item-name').value;
    const price = parseFloat(document.getElementById('new-item-price').value);
    const icon = document.getElementById('new-item-icon').value;
    const stock = parseInt(document.getElementById('new-item-stock').value);
    
    if (!name || isNaN(price) || !icon || isNaN(stock)) {
        showToast("Fill all fields correctly.", "error");
        return;
    }
    if (price <= 0 || stock < 0) { 
        showToast("Price and stock must be positive.", "error"); 
        return; 
    }

    const newItemData = { name, price, icon, stock, user_id: currentUser ? currentUser.id : 'guest' };

    if (currentUser && !isGuestMode) {
        const { data, error } = await supabase.from('menu_items').insert(newItemData).select().single();
        if (error) {
            showToast('Failed to add item.', 'error');
            return;
        }
        menuItems.push(data);
    } else {
        menuItems.push({ ...newItemData, id: `local-${Date.now()}` });
    }
    
    saveMenuToStorage();
    renderMenuItems(); 
    renderManageItems();
    document.getElementById('new-item-name').value = '';
    document.getElementById('new-item-price').value = '';
    document.getElementById('new-item-icon').value = '';
    document.getElementById('new-item-stock').value = '';
    showToast("New item added!", "success");
}

async function handleManageItemsClick(e) {
    const editBtn = e.target.closest('.edit-item-btn');
    if (editBtn) {
        const id = editBtn.dataset.id;
        const item = menuItems.find(i => i.id == id);
        if (item) {
            const name = prompt("Edit name:", item.name);
            const price = prompt("Edit price:", item.price);
            const stock = prompt("Edit stock:", item.stock);
            
            if (name && price && stock) {
                item.name = name;
                item.price = parseFloat(price);
                item.stock = parseInt(stock);
                
                if (currentUser && !isGuestMode) {
                    await supabase.from('menu_items').update({ name, price: item.price, stock: item.stock }).eq('id', id);
                }
                saveMenuToStorage();
                renderMenuItems();
                renderManageItems();
                showToast("Item updated!", "success");
            }
        }
    }
}

async function handleAddCustomer() {
    const name = document.getElementById('new-customer-name').value.trim();
    const phone = document.getElementById('new-customer-phone').value.trim();

    if (!name) {
        showToast('Name required.', 'error');
        return;
    }

    const newCustomerData = { name, phone, user_id: currentUser ? currentUser.id : 'guest' };

    if (currentUser && !isGuestMode) {
        const { data, error } = await supabase.from('customers').insert(newCustomerData).select().single();
        if (error) {
            showToast('Failed to add customer.', 'error');
            return;
        }
        customers.push(data);
    } else {
        customers.push({ ...newCustomerData, id: `local-${Date.now()}` });
    }

    saveCustomersToStorage();
    renderCustomerList();
    document.getElementById('new-customer-name').value = '';
    document.getElementById('new-customer-phone').value = '';
    showToast('Customer added!', 'success');
}

function handleSelectCustomer(e) {
    if (e.target.classList.contains('select-customer-btn')) {
        const customerId = e.target.dataset.customerId;
        currentCustomer = customers.find(c => c.id == customerId);
        if (currentCustomer) {
            document.getElementById('customer-display').classList.remove('hidden');
            document.getElementById('customer-name').textContent = currentCustomer.name;
            hideModal('customers-modal');
        }
    }
}

function handleRemoveCustomer() {
    currentCustomer = null;
    document.getElementById('customer-display').classList.add('hidden');
    document.getElementById('customer-name').textContent = '';
}

function handleGenerateReport() {
    const startDateInput = document.getElementById('report-start-date').value;
    const endDateInput = document.getElementById('report-end-date').value;
    if (!startDateInput || !endDateInput) { 
        showToast("Select both dates.", "error"); 
        return; 
    }
    
    const startDate = new Date(startDateInput);
    const endDate = new Date(endDateInput);
    if (startDate > endDate) { 
        showToast("Start date cannot be after end date.", "error"); 
        return; 
    }
    
    const filteredOrders = allOrders.filter(order => {
        const orderDate = new Date(order.timestamp);
        return orderDate >= startDate && orderDate <= new Date(endDate.getTime() + 24*60*60*1000);
    });
    
    if (filteredOrders.length === 0) {
        showToast("No orders in this range.", "info");
        document.getElementById('report-results').classList.add('hidden');
        return;
    }
    
    const totalRevenue = filteredOrders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = filteredOrders.length;
    const itemSales = {};
    
    filteredOrders.forEach(order => {
        order.items.forEach(item => {
            if (!itemSales[item.id]) itemSales[item.id] = { name: item.name, quantity: 0, revenue: 0 };
            itemSales[item.id].quantity += item.quantity;
            itemSales[item.id].revenue += item.total;
        });
    });
    
    const bestSellingItems = Object.values(itemSales).sort((a, b) => b.quantity - a.quantity).slice(0, 10);
    document.getElementById('report-revenue').textContent = totalRevenue.toFixed(2);
    document.getElementById('report-orders').textContent = totalOrders;
    
    const bestSellingList = document.getElementById('best-selling-list');
    bestSellingList.innerHTML = bestSellingItems.map((item, index) => `
        <div class="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
            <div class="flex-1">
                <p class="font-medium text-sm">${index + 1}. ${item.name}</p>
                <p class="text-xs text-gray-600">Qty: ${item.quantity} | Revenue: ₹${item.revenue.toFixed(2)}</p>
            </div>
        </div>
    `).join('');
    
    document.getElementById('report-results').classList.remove('hidden');
}

function handlePrintReceipt() {
    window.print();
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
    if (modalId === 'history-modal') renderOrderHistory();
    if (modalId === 'settings-modal') renderManageItems();
    if (modalId === 'reports-modal') {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('report-start-date').value = today;
        document.getElementById('report-end-date').value = today;
    }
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