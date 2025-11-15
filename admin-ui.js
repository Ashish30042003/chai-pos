// admin-ui.js

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const bgColor = type === 'error' ? 'bg-red-500' : 'bg-green-500';
    toast.className = `fixed bottom-5 right-5 ${bgColor} text-white px-4 py-3 rounded-lg shadow-lg animate-bounce`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

function showLoading(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.innerHTML = '<div class="flex justify-center items-center h-64"><div class="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-amber-600"></div></div>';
    }
}

function hideLoading(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.innerHTML = '';
    }
}
