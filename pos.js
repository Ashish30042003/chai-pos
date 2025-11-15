// Supabase Configuration
let supabaseClient = null;
let isSupabaseConnected = false;

// Your Supabase Credentials
const SUPABASE_URL = 'https://stxehkasvwxkbpoiifir.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0eGVoa2Fzdnd4a2Jwb2lpZmlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5MjIxMDgsImV4cCI6MjA3ODQ5ODEwOH0.Fl6kEg99OuveCLrGp2DdECgxrVEooovn6QgKqRZokZY';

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

let menuItems = [], currentOrder = [], allOrders = [], lastReceiptData = null;

document.addEventListener('DOMContentLoaded', initializeApp);

function initializeApp() {
    loadMenuFromStorage(); loadOrdersFromStorage();
    document.getElementById('store-title').textContent = defaultConfig.store_name;
    document.getElementById('currency-display').textContent = defaultConfig.currency_symbol;
    document.getElementById('currency-subtotal').textContent = defaultConfig.currency_symbol;
    document.getElementById('currency-total').textContent = defaultConfig.currency_symbol;
    renderMenuItems(); renderManageItems(); renderOrderHistory(); updateCurrentDate(); updateDailyTotal();
    setupEventListeners();
}

function loadMenuFromStorage() {
    const storedMenu = localStorage.getItem('posMenuItems');
    menuItems = storedMenu ? JSON.parse(storedMenu) : [...defaultMenuItems];
    if (!storedMenu) saveMenuToStorage();
}

function saveMenuToStorage() { localStorage.setItem('posMenuItems', JSON.stringify(menuItems)); }

function loadOrdersFromStorage() {
    const storedOrders = localStorage.getItem('posAllOrders');
    if (storedOrders) allOrders = JSON.parse(storedOrders);
}

function saveOrdersToStorage() { localStorage.setItem('posAllOrders', JSON.stringify(allOrders)); }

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
        orderContainer.innerHTML = placeholder; mobileOrderContainer.innerHTML = placeholder;
        updateOrderTotal(); return;
    }

    orderContainer.innerHTML = ''; mobileOrderContainer.innerHTML = '';
    currentOrder.forEach((item, index) => {
        const itemHTML = `<div class="flex items-center justify-between bg-gray-50 p-2 lg:p-3 rounded-lg"><div class="flex-1 min-w-0"><div class="font-semibold text-gray-800 text-sm lg:text-base truncate">${item.name}</div><div class="text-xs lg:text-sm text-gray-600">प्रत्येकी ₹${item.price}</div></div><div class="flex items-center space-x-1 lg:space-x-2 ml-2"><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-red-500 hover:bg-red-600 active:bg-red-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="-1">-</button><span class="w-6 lg:w-8 text-center font-semibold text-sm lg:text-base">${item.quantity}</span><button class="quantity-btn w-8 h-8 lg:w-10 lg:h-10 bg-green-500 hover:bg-green-600 active:bg-green-700 text-white rounded-full flex items-center justify-center text-sm lg:text-base font-bold transition-colors touch-manipulation" data-index="${index}" data-change="1">+</button><div class="ml-2 lg:ml-3 font-bold text-amber-600 min-w-12 lg:min-w-16 text-right text-sm lg:text-base">₹${item.total.toFixed(2)}</div></div></div>`;
        orderContainer.innerHTML += itemHTML; mobileOrderContainer.innerHTML += itemHTML;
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
    document.getElementById('subtotal').textContent = subtotal.toFixed(2);
    document.getElementById('total').textContent = subtotal.toFixed(2);
    document.getElementById('mobile-subtotal').textContent = subtotal.toFixed(2);
    document.getElementById('mobile-total').textContent = subtotal.toFixed(2);
    document.getElementById('floating-cart-total').textContent = subtotal.toFixed(2);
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
    container.innerHTML = '';
    if (menuItems.length === 0) { container.innerHTML = '<p class="text-gray-500 text-sm">No items found.</p>'; return; }
    menuItems.forEach(item => {
        const itemElement = document.createElement('div');
        itemElement.className = 'flex items-center justify-between p-2 bg-gray-50 rounded-lg';
        itemElement.innerHTML = `<div class="flex-1 min-w-0"><p class="font-medium text-sm truncate">${item.name} (${item.icon})</p><p class="text-xs text-gray-600">Price: ₹${item.price} | Stock: ${item.stock}</p></div><div class="flex gap-2 ml-2"><button class="reset-stock-btn text-blue-600 hover:text-blue-800 p-1" data-id="${item.id}" title="Reset Stock"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/></svg></button><button class="remove-item-btn text-red-600 hover:text-red-800 p-1" data-id="${item.id}" title="Remove Item"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg></button></div>`;
        container.appendChild(itemElement);
    });
}

function renderOrderHistory() {
    const container = document.getElementById('history-list');
    const datePicker = document.getElementById('history-date-picker');
    const selectedDate = datePicker.value ? new Date(datePicker.value).toDateString() : new Date().toDateString();
    if (!datePicker.value) datePicker.valueAsDate = new Date();
    const filteredOrders = allOrders.filter(order => new Date(order.timestamp).toDateString() === selectedDate).reverse();
    if (filteredOrders.length === 0) { container.innerHTML = '<p class="text-gray-500 text-center py-4">या तारखेसाठी कोणतेही ऑर्डर नाहीत.</p>'; return; }
    container.innerHTML = '';
    filteredOrders.forEach(order => {
        const orderTime = new Date(order.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const itemElement = document.createElement('div');
        itemElement.className = 'p-3 bg-gray-50 rounded-lg border';
        itemElement.innerHTML = `<div class="flex justify-between items-center mb-2"><div class="font-semibold text-gray-800">Order #${order.id.slice(-6)}</div><div class="text-sm font-medium text-amber-700">₹${order.total.toFixed(2)}</div></div><div class="text-xs text-gray-600 mb-2">${orderTime}</div><ul class="text-sm text-gray-700 space-y-1">${order.items.map(item => `<li>- ${item.name} (x${item.quantity})</li>`).join('')}</ul>`;
        container.appendChild(itemElement);
    });
}

function renderReceipt(order) {
    const container = document.getElementById('print-area');
    const now = new Date(order.timestamp);
    const dateStr = now.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    let itemsHTML = order.items.map(item => `<tr class="text-sm"><td class="py-1">${item.name} (x${item.quantity})</td><td class="py-1 text-right">₹${item.total.toFixed(2)}</td></tr>`).join('');
    container.innerHTML = `<div class="text-center mb-4"><h3 class="text-xl font-bold">${defaultConfig.store_name}</h3><p class="text-xs text-gray-600">${dateStr} ${timeStr}</p><p class="text-xs text-gray-500">Order ID: #${order.id.slice(-6)}</p></div><div class="border-t border-b border-dashed py-3 space-y-1"><table class="w-full"><thead><tr class="text-sm font-semibold border-b border-dashed"><td class="pb-1">Item</td><td class="pb-1 text-right">Total</td></tr></thead><tbody>${itemsHTML}</tbody></table></div><div class="mt-3 space-y-1"><div class="flex justify-between text-sm font-medium text-black"><span>Subtotal:</span><span>₹${order.total.toFixed(2)}</span></div><div class="flex justify-between text-lg font-bold text-black"><span>Total:</span><span>₹${order.total.toFixed(2)}</span></div></div><div class="text-center text-xs text-gray-600 mt-4"><p>${defaultConfig.footer_text}</p></div>`;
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
    document.getElementById('add-item-btn').addEventListener('click', handleAddNewItem);
    document.getElementById('manage-items-list').addEventListener('click', handleManageItemsClick);
    document.getElementById('export-data-btn').addEventListener('click', handleExportData);
    document.getElementById('import-data-btn').addEventListener('click', () => document.getElementById('import-file-input').click());
    document.getElementById('import-file-input').addEventListener('change', handleImportData);
    document.getElementById('open-history-btn').addEventListener('click', () => showModal('history-modal'));
    document.getElementById('close-history-btn').addEventListener('click', () => hideModal('history-modal'));
    document.getElementById('history-date-picker').addEventListener('change', renderOrderHistory);
    document.getElementById('open-reports-btn').addEventListener('click', () => showModal('reports-modal'));
    document.getElementById('close-reports-btn').addEventListener('click', () => hideModal('reports-modal'));
    document.getElementById('generate-report-btn').addEventListener('click', handleGenerateReport);
    document.getElementById('close-receipt-btn').addEventListener('click', () => hideModal('receipt-modal'));
    document.getElementById('print-receipt-btn').addEventListener('click', handlePrintReceipt);
    ['settings-modal', 'history-modal', 'reports-modal', 'receipt-modal', 'mobile-order-modal'].forEach(id => {
        document.getElementById(id).addEventListener('click', (e) => { if (e.target.id === id) hideModal(id); });
    });
    
    // Supabase event listeners
    document.getElementById('setup-supabase-btn').addEventListener('click', () => showModal('supabase-modal'));
    document.getElementById('close-supabase-modal-btn').addEventListener('click', () => hideModal('supabase-modal'));
    document.getElementById('save-supabase-btn').addEventListener('click', handleSupabaseSetup);
    document.getElementById('sync-to-cloud-btn').addEventListener('click', handleSyncToCloud);
    document.getElementById('sync-from-cloud-btn').addEventListener('click', handleSyncFromCloud);
    document.getElementById('supabase-modal').addEventListener('click', (e) => { if (e.target.id === 'supabase-modal') hideModal('supabase-modal'); });
    
    // Check for saved Supabase credentials on load
    checkSupabaseConnection();
    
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

function clearOrder() { currentOrder = []; renderCurrentOrder(); }

function handleCompleteOrder() {
    if (currentOrder.length === 0) { showToast("Order is empty!", "error"); return; }
    showLoading();
    const orderTotal = currentOrder.reduce((sum, item) => sum + item.total, 0);
    const orderData = { id: `order-${Date.now()}`, items: [...currentOrder], total: orderTotal, timestamp: new Date().toISOString() };
    let stockUpdated = updateStock();
    if (!stockUpdated) {
        hideLoading();
        showToast("Stock error. Please check cart.", "error");
        renderMenuItems(); renderCurrentOrder();
        return;
    }
    allOrders.push(orderData);
    saveOrdersToStorage();
    saveMenuToStorage();
    lastReceiptData = orderData;
    currentOrder = [];
    setTimeout(() => {
        hideLoading(); renderCurrentOrder(); updateDailyTotal(); renderOrderHistory(); renderMenuItems(); renderManageItems();
        hideModal('mobile-order-modal'); showSuccess();
        renderReceipt(orderData); showModal('receipt-modal');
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

function handleAddNewItem() {
    const name = document.getElementById('new-item-name').value;
    const price = parseFloat(document.getElementById('new-item-price').value);
    const icon = document.getElementById('new-item-icon').value;
    const stock = parseInt(document.getElementById('new-item-stock').value);
    if (!name || !price || !icon || isNaN(stock)) { showToast("Please fill all fields correctly.", "error"); return; }
    if (price <= 0 || stock < 0) { showToast("Price and stock must be positive numbers.", "error"); return; }
    const newItem = { id: `item-${Date.now()}`, name, price, icon, stock };
    menuItems.push(newItem); saveMenuToStorage();
    renderMenuItems(); renderManageItems();
    document.getElementById('new-item-name').value = '';
    document.getElementById('new-item-price').value = '';
    document.getElementById('new-item-icon').value = '';
    document.getElementById('new-item-stock').value = '';
    showToast("New item added successfully!", "success");
}

function handleManageItemsClick(e) {
    const removeBtn = e.target.closest('.remove-item-btn');
    const resetBtn = e.target.closest('.reset-stock-btn');
    if (removeBtn) {
        const id = removeBtn.dataset.id;
        menuItems = menuItems.filter(item => item.id !== id);
        saveMenuToStorage(); renderMenuItems(); renderManageItems();
        showToast("Item removed.", "success");
    }
    if (resetBtn) {
        const id = resetBtn.dataset.id;
        const newStock = prompt("Enter new stock quantity for this item:");
        if (newStock !== null && !isNaN(parseInt(newStock)) && parseInt(newStock) >= 0) {
            const item = menuItems.find(item => item.id === id);
            if (item) {
                item.stock = parseInt(newStock);
                saveMenuToStorage(); renderMenuItems(); renderManageItems();
                showToast("Stock updated.", "success");
            }
        } else if (newStock !== null) showToast("Invalid stock amount.", "error");
    }
}

function handleExportData() {
    const backupData = { menuItems, allOrders, exportDate: new Date().toISOString(), storeConfig: defaultConfig };
    const dataStr = JSON.stringify(backupData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chai-pos-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Data exported successfully!", "success");
}

function handleImportData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const backupData = JSON.parse(event.target.result);
            if (!backupData.menuItems || !backupData.allOrders) { showToast("Invalid backup file format.", "error"); return; }
            if (confirm("This will replace all current data. Are you sure?")) {
                menuItems = backupData.menuItems;
                allOrders = backupData.allOrders;
                saveMenuToStorage(); saveOrdersToStorage();
                currentOrder = [];
                renderMenuItems(); renderManageItems(); renderOrderHistory(); updateDailyTotal();
                showToast("Data restored successfully!", "success");
                hideModal('settings-modal');
            }
        } catch (error) {
            showToast("Error reading backup file: " + error.message, "error");
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

function handleGenerateReport() {
    const startDateInput = document.getElementById('report-start-date').value;
    const endDateInput = document.getElementById('report-end-date').value;
    if (!startDateInput || !endDateInput) { showToast("Please select both start and end dates.", "error"); return; }
    const startDate = new Date(startDateInput);
    const endDate = new Date(endDateInput);
    if (startDate > endDate) { showToast("Start date cannot be after end date.", "error"); return; }
    const filteredOrders = allOrders.filter(order => {
        const orderDate = new Date(order.timestamp);
        return orderDate >= startDate && orderDate <= new Date(endDate.getTime() + 24*60*60*1000);
    });
    if (filteredOrders.length === 0) {
        showToast("No orders found in this date range.", "info");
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
    bestSellingList.innerHTML = '';
    if (bestSellingItems.length === 0) {
        bestSellingList.innerHTML = '<p class="text-gray-500 text-sm text-center">No items sold in this period.</p>';
    } else {
        bestSellingItems.forEach((item, index) => {
            const itemElement = document.createElement('div');
            itemElement.className = 'flex items-center justify-between p-2 bg-gray-50 rounded-lg';
            itemElement.innerHTML = `<div class="flex-1"><p class="font-medium text-sm">${index + 1}. ${item.name}</p><p class="text-xs text-gray-600">Qty: ${item.quantity} | Revenue: ₹${item.revenue.toFixed(2)}</p></div>`;
            bestSellingList.appendChild(itemElement);
        });
    }
    document.getElementById('report-results').classList.remove('hidden');
}

function handlePrintReceipt() {
    const printContent = document.getElementById('print-area').innerHTML;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<html><head><title>Print Receipt</title><style>body{font-family:'Courier New',monospace;font-size:10pt;width:280px;margin:0;padding:10px}.text-center{text-align:center}.text-xs{font-size:0.75rem}.text-sm{font-size:0.875rem}.text-lg{font-size:1.125rem}.text-xl{font-size:1.25rem}.font-bold{font-weight:700}.font-semibold{font-weight:600}.font-medium{font-weight:500}.border-t{border-top:1px solid}.border-b{border-bottom:1px solid}.border-dashed{border-style:dashed}.py-1{padding:0.25rem 0}.py-3{padding:0.75rem 0}.mt-3{margin-top:0.75rem}.mt-4{margin-top:1rem}.mb-2{margin-bottom:0.5rem}.mb-4{margin-bottom:1rem}.space-y-1>*+*{margin-top:0.25rem}.flex{display:flex}.justify-between{justify-content:space-between}.w-full{width:100%}.text-right{text-align:right}.pb-1{padding-bottom:0.25rem}#print-area{padding:0!important}</style></head><body>${printContent}</body></html>`);
    doc.close();
    setTimeout(() => {
        try { iframe.contentWindow.print(); }
        catch (e) { console.error("Print failed:", e); showToast("Printing failed. Check browser console.", "error"); }
        document.body.removeChild(iframe);
    }, 250);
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

// ===== SUPABASE FUNCTIONS =====
async function checkSupabaseConnection() {
    const saved = localStorage.getItem('supabaseConfig');
    if (saved) {
        const config = JSON.parse(saved);
        await testSupabaseConnection(config.url, config.key);
    } else {
        // Auto-connect with default credentials
        await testSupabaseConnection(SUPABASE_URL, SUPABASE_KEY);
    }
}

function initializeSupabase(url, key) {
    try {
        supabaseClient = window.supabase.createClient(url, key);
        console.log('✓ Supabase client created');
        localStorage.setItem('supabaseConfig', JSON.stringify({ url, key }));
    } catch (error) {
        console.error('Supabase init error:', error);
        isSupabaseConnected = false;
        updateSupabaseStatus(false);
    }
}

async function testSupabaseConnection(url, key) {
    try {
        initializeSupabase(url, key);
        // Test connection by trying to query the table
        const { data, error } = await supabaseClient
            .from('pos_data')
            .select('COUNT()', { count: 'exact' })
            .limit(1);
        
        if (error) {
            console.error('Connection test failed:', error.message);
            isSupabaseConnected = false;
            updateSupabaseStatus(false);
        } else {
            console.log('✓ Supabase connected and verified');
            isSupabaseConnected = true;
            updateSupabaseStatus(true);
        }
    } catch (error) {
        console.error('Supabase connection test error:', error);
        isSupabaseConnected = false;
        updateSupabaseStatus(false);
    }
}

function updateSupabaseStatus(connected) {
    const status = document.getElementById('supabase-status');
    const syncToBtn = document.getElementById('sync-to-cloud-btn');
    const syncFromBtn = document.getElementById('sync-from-cloud-btn');
    
    if (connected) {
        status.textContent = "Status: ✓ Connected";
        status.style.color = 'green';
        syncToBtn.style.display = 'block';
        syncFromBtn.style.display = 'block';
    } else {
        status.textContent = "Status: ✗ Not Connected";
        status.style.color = 'red';
        syncToBtn.style.display = 'none';
        syncFromBtn.style.display = 'none';
    }
}

async function handleSupabaseSetup() {
    const url = document.getElementById('supabase-url-input').value.trim() || SUPABASE_URL;
    const key = document.getElementById('supabase-key-input').value.trim() || SUPABASE_KEY;
    
    if (!url || !key) {
        showToast("Please enter both URL and Key", "error");
        return;
    }
    
    if (!url.includes('supabase.co')) {
        showToast("Invalid Supabase URL", "error");
        return;
    }
    
    showLoading();
    try {
        await testSupabaseConnection(url, key);
        
        if (isSupabaseConnected) {
            hideLoading();
            hideModal('supabase-modal');
            showToast("✓ Supabase connected successfully!", "success");
        } else {
            hideLoading();
            showToast("Connection test failed - check URL and Key", "error");
        }
    } catch (error) {
        hideLoading();
        console.error('Connection error:', error);
        showToast("Connection failed: " + error.message, "error");
        isSupabaseConnected = false;
        updateSupabaseStatus(false);
    }
}

async function handleSyncToCloud() {
    if (!isSupabaseConnected) {
        showToast("Supabase not connected", "error");
        return;
    }
    
    showLoading();
    try {
        const storeData = {
            menuItems: JSON.stringify(menuItems),
            allOrders: JSON.stringify(allOrders),
            lastSyncTime: new Date().toISOString(),
            storeName: defaultConfig.store_name
        };
        
        const { data, error } = await supabaseClient
            .from('pos_data')
            .upsert([storeData], { onConflict: 'storeName' });
        
        if (error) {
            if (error.message.includes('relation') || error.message.includes('does not exist')) {
                throw new Error('Table not created yet. Please check Supabase setup instructions.');
            }
            throw error;
        }
        hideLoading();
        showToast("✓ Data synced to cloud!", "success");
        console.log('✓ Cloud sync completed:', new Date().toLocaleTimeString());
    } catch (error) {
        hideLoading();
        console.error('Sync error:', error);
        showToast("Sync failed: " + error.message, "error");
    }
}

async function handleSyncFromCloud() {
    if (!isSupabaseConnected) {
        showToast("Supabase not connected", "error");
        return;
    }
    
    showLoading();
    try {
        const { data, error } = await supabaseClient
            .from('pos_data')
            .select('*')
            .eq('storeName', defaultConfig.store_name)
            .single();
        
        if (error) {
            if (error.message.includes('no rows')) {
                hideLoading();
                showToast("No data found in cloud yet", "info");
                return;
            }
            throw error;
        }
        
        if (data) {
            menuItems = JSON.parse(data.menuItems);
            allOrders = JSON.parse(data.allOrders);
            saveMenuToStorage();
            saveOrdersToStorage();
            currentOrder = [];
            renderMenuItems();
            renderManageItems();
            renderOrderHistory();
            updateDailyTotal();
        }
        
        hideLoading();
        showToast("✓ Data synced from cloud!", "success");
        console.log('✓ Data restored from cloud:', new Date().toLocaleTimeString());
    } catch (error) {
        hideLoading();
        console.error('Sync error:', error);
        showToast("Sync failed: " + error.message, "error");
    }
}

// ==================== SERVICE WORKER REGISTRATION ====================
// Register Service Worker for PWA (Progressive Web App) functionality
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('/service-worker.js');
            console.log('✓ Service Worker registered successfully');
            console.log('  - Offline mode enabled');
            console.log('  - Files cached for offline use');
            console.log('  - Background sync ready');
            
            // Check for updates periodically
            setInterval(() => {
                registration.update();
            }, 60000); // Check every minute
        } catch (error) {
            console.log('Service Worker registration failed:', error);
            console.log('App will still work, but offline mode may not be available');
        }
    });

    // Listen for controller change (new Service Worker activated)
    navigator.serviceWorker.addEventListener('controller', () => {
        console.log('✓ Service Worker updated - reloading app');
        window.location.reload();
    });

    // Handle Service Worker messages
    if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
            type: 'USER_LOGGED_IN',
            userId: currentUser?.id
        });
    }
} else {
    console.warn('Service Worker not supported - offline mode disabled');
}

// ==================== PWA INSTALLATION PROMPT ====================
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    
    // Show install button/prompt to user
    console.log('✓ PWA install available - Users can "Add to Home Screen"');
    
    // Optional: Add a banner suggesting installation
    const installBanner = document.createElement('div');
    installBanner.className = 'fixed top-0 left-0 right-0 bg-blue-600 text-white p-4 text-center z-40 flex justify-between items-center';
    installBanner.innerHTML = `
        <span>📱 Install Chai POS app on your home screen for quick access!</span>
        <button onclick="this.parentElement.remove()" class="ml-4 bg-blue-800 px-3 py-1 rounded hover:bg-blue-900">
            Dismiss
        </button>
    `;
    
    // Only show if not already installed
    if (window.matchMedia('(display-mode: standalone)').matches === false) {
        setTimeout(() => {
            if (document.body && installBanner.parentElement === null) {
                document.body.insertBefore(installBanner, document.body.firstChild);
            }
        }, 5000);
    }
});

window.addEventListener('appinstalled', () => {
    console.log('✓ PWA installed successfully!');
    deferredPrompt = null;
});

// ==================== PUSH NOTIFICATION SUPPORT ====================
if ('Notification' in window && 'serviceWorker' in navigator) {
    Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
            console.log('✓ Push notifications enabled');
            // Store notification preference
            localStorage.setItem('notificationsEnabled', 'true');
        }
    });
}