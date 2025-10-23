// Global state
let state = {
    customers: {
        data: [],
        filtered: [],
        currentPage: 1,
        pageSize: 8,
        sortField: 'id',
        sortDirection: 'asc',
        searchQuery: ''
    },
    requests: {
        data: [],
        filtered: [],
        currentPage: 1,
        pageSize: 8,
        sortField: 'id',
        sortDirection: 'asc',
        searchQuery: ''
    },
    dashboardStats: {
        totalCustomers: 0,
        totalRequests: 0,
        pendingRequests: 0,
        approvedRequests: 0,
        refundedRequests: 0
    }
};

// Utility functions
function showToast(message, type = 'info', duration = 4000) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, duration);
}

function showLoading(show = true) {
    const loading = document.getElementById('loading');
    if (show) {
        loading.classList.add('show');
    } else {
        loading.classList.remove('show');
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// API functions - FIXED VERSION
async function apiCall(url, options = {}) {
    showLoading(true);

    // Debug logging
    console.log('🔄 API Call:', url, options.method || 'GET');

    try {
        // Ensure URL starts with correct path
        if (!url.startsWith('/')) {
            url = '/' + url;
        }

        const fullUrl = url.startsWith('/returns') ? url : `/returns${url}`;

        const response = await fetch(fullUrl, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        console.log('📡 Response Status:', response.status, response.statusText);

        // Handle non-JSON responses
        const contentType = response.headers.get('content-type');
        let responseData;

        if (contentType && contentType.includes('application/json')) {
            responseData = await response.json();
        } else {
            const text = await response.text();
            responseData = text ? { message: text } : { message: 'Operation completed' };
        }

        console.log('📦 Response Data:', responseData);

        if (!response.ok) {
            let errorMessage = `HTTP error! status: ${response.status}`;

            if (responseData) {
                if (responseData.message) {
                    errorMessage = responseData.message;
                } else if (responseData.error) {
                    errorMessage = responseData.error;
                } else if (typeof responseData === 'string') {
                    errorMessage = responseData;
                }
            }

            throw new Error(errorMessage);
        }

        return responseData;

    } catch (error) {
        console.error('❌ API call failed:', error);

        // More specific error messages
        if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
            throw new Error('Cannot connect to server. Please check if the backend is running.');
        }

        throw error;
    } finally {
        showLoading(false);
    }
}

// Dashboard functions
async function fetchDashboardStats() {
    try {
        const stats = await apiCall('/dashboard/stats');
        state.dashboardStats = stats;
        updateDashboardStats();
    } catch (error) {
        console.error('Failed to fetch dashboard stats:', error);
    }
}

function updateDashboardStats() {
    document.getElementById('total-customers').textContent = state.dashboardStats.totalCustomers || 0;
    document.getElementById('total-requests').textContent = state.dashboardStats.totalRequests || 0;
    document.getElementById('pending-requests').textContent = state.dashboardStats.pendingRequests || 0;
    document.getElementById('approved-requests').textContent = state.dashboardStats.approvedRequests || 0;
    document.getElementById('refunded-requests').textContent = state.dashboardStats.refundedRequests || 0;
}

// Customer functions
async function fetchCustomers() {
    try {
        state.customers.data = await apiCall('/customers');
        console.log('📋 Raw customers data:', state.customers.data);
        filterAndSortCustomers();
        updateDashboardStats();
    } catch (error) {
        state.customers.data = [];
        filterAndSortCustomers();
        showToast('Failed to load customers', 'error');
    }
}

function filterAndSortCustomers() {
    let filtered = [...state.customers.data];

    // Apply search filter
    if (state.customers.searchQuery) {
        const query = state.customers.searchQuery.toLowerCase();
        filtered = filtered.filter(customer =>
            customer.name.toLowerCase().includes(query) ||
            customer.email.toLowerCase().includes(query)
        );
    }

    // Apply sorting
    filtered.sort((a, b) => {
        let aValue = a[state.customers.sortField];
        let bValue = b[state.customers.sortField];

        if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = bValue.toLowerCase();
        }

        if (aValue < bValue) return state.customers.sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return state.customers.sortDirection === 'asc' ? 1 : -1;
        return 0;
    });

    state.customers.filtered = filtered;
    renderCustomersTable();
    updateCustomerPagination();
}

function renderCustomersTable() {
    const tbody = document.querySelector('#customers-table tbody');
    const startIndex = (state.customers.currentPage - 1) * state.customers.pageSize;
    const paginatedData = state.customers.filtered.slice(
        startIndex,
        startIndex + state.customers.pageSize
    );

    tbody.innerHTML = '';

    if (paginatedData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    <i class="fas fa-users"></i>
                    <h3>No Customers Found</h3>
                    <p>${state.customers.searchQuery ? 'No customers match your search criteria' : 'Get started by adding your first customer'}</p>
                    ${!state.customers.searchQuery ? `<button class="btn-primary" onclick="showCustomerForm()">
                        <i class="fas fa-plus"></i> Add First Customer
                    </button>` : ''}
                </td>
            </tr>
        `;
        return;
    }

    paginatedData.forEach(customer => {
        tbody.innerHTML += `
            <tr>
                <td><strong>#${customer.id}</strong></td>
                <td>
                    <div class="customer-info">
                        <div class="customer-name">${customer.name}</div>
                    </div>
                </td>
                <td>${customer.email}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-edit" onclick="editCustomer(${customer.id})" title="Edit Customer">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn-danger" onclick="deleteCustomer(${customer.id})" title="Delete Customer">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
}

function updateCustomerPagination() {
    const totalPages = Math.ceil(state.customers.filtered.length / state.customers.pageSize);
    const pageInfo = document.getElementById('customer-page-info');
    const prevBtn = document.getElementById('customer-prev');
    const nextBtn = document.getElementById('customer-next');

    pageInfo.textContent = `Page ${state.customers.currentPage} of ${totalPages || 1}`;
    prevBtn.disabled = state.customers.currentPage === 1;
    nextBtn.disabled = state.customers.currentPage === totalPages || totalPages === 0;
}

function sortCustomers(field) {
    if (state.customers.sortField === field) {
        state.customers.sortDirection = state.customers.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        state.customers.sortField = field;
        state.customers.sortDirection = 'asc';
    }

    // Update UI
    document.querySelectorAll('#customers-table th').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === field) {
            th.classList.add(`sort-${state.customers.sortDirection}`);
        }
    });

    filterAndSortCustomers();
}

function searchCustomers(query) {
    state.customers.searchQuery = query;
    state.customers.currentPage = 1;
    filterAndSortCustomers();
}

// Customer CRUD operations - FIXED VERSION
function showCustomerForm() {
    document.getElementById('customer-form-modal').style.display = 'block';
    document.getElementById('customer-form').reset();
    document.getElementById('customer-id').value = '';
    document.getElementById('customer-form-title').textContent = 'Add New Customer';
    clearCustomerFormErrors();
}

function closeCustomerForm() {
    document.getElementById('customer-form-modal').style.display = 'none';
}

function clearCustomerFormErrors() {
    document.getElementById('customer-name-error').style.display = 'none';
    document.getElementById('customer-email-error').style.display = 'none';
}

async function editCustomer(id) {
    try {
        // Fetch fresh customer data from server
        const response = await apiCall(`/customers/${id}`);

        document.getElementById('customer-form-modal').style.display = 'block';
        document.getElementById('customer-id').value = response.id;
        document.getElementById('customer-name').value = response.name;
        document.getElementById('customer-email').value = response.email;
        document.getElementById('customer-form-title').textContent = 'Edit Customer';
        clearCustomerFormErrors();
    } catch (error) {
        showToast('Failed to load customer data', 'error');
    }
}

// Customer Form Submit Handler - FIXED VERSION
document.getElementById('customer-form').addEventListener('submit', async function(e) {
    e.preventDefault();

    const id = document.getElementById('customer-id').value;
    const name = document.getElementById('customer-name').value.trim();
    const email = document.getElementById('customer-email').value.trim();

    // Validation
    let isValid = true;
    clearCustomerFormErrors();

    if (!name) {
        document.getElementById('customer-name-error').textContent = 'Name is required';
        document.getElementById('customer-name-error').style.display = 'block';
        isValid = false;
    }

    if (!email) {
        document.getElementById('customer-email-error').textContent = 'Email is required';
        document.getElementById('customer-email-error').style.display = 'block';
        isValid = false;
    } else if (!validateEmail(email)) {
        document.getElementById('customer-email-error').textContent = 'Please enter a valid email address';
        document.getElementById('customer-email-error').style.display = 'block';
        isValid = false;
    }

    if (!isValid) return;

    const data = { name, email };
    const method = id ? 'PUT' : 'POST';
    const url = id ? `/customers/${id}` : '/customers';

    try {
        const result = await apiCall(url, {
            method: method,
            body: JSON.stringify(data)
        });

        // Check if result is valid before proceeding
        if (result && (result.id || result.message)) {
            closeCustomerForm();
            await fetchCustomers(); // Refresh the customer list
            showToast(`Customer ${id ? 'updated' : 'added'} successfully`, 'success');
        } else {
            throw new Error('Invalid response from server');
        }

    } catch (error) {
        console.error('Save customer error:', error);
        showToast(error.message || 'Failed to save customer', 'error');
    }
});

async function deleteCustomer(id) {
    const customer = state.customers.data.find(c => c.id === id);
    if (!customer) return;

    if (!confirm(`Are you sure you want to delete customer "${customer.name}"? This action cannot be undone.`)) {
        return;
    }

    try {
        const result = await apiCall(`/customers/${id}`, {
            method: 'DELETE'
        });

        await fetchCustomers();
        showToast('Customer deleted successfully', 'success');
    } catch (error) {
        // Check if it's a foreign key constraint error
        if (error.message.includes('existing return requests')) {
            try {
                const errorData = JSON.parse(error.message);
                showToast(`Cannot delete: ${errorData.message}`, 'error', 6000);
            } catch (e) {
                showToast(error.message, 'error', 6000);
            }
        } else {
            showToast(error.message, 'error');
        }
    }
}

// Return Request functions
async function fetchRequests() {
    try {
        state.requests.data = await apiCall('/requests');
        filterAndSortRequests();
        updateDashboardStats();
    } catch (error) {
        state.requests.data = [];
        filterAndSortRequests();
        showToast('Failed to load return requests', 'error');
    }
}

function filterAndSortRequests() {
    let filtered = [...state.requests.data];

    // Apply search filter
    if (state.requests.searchQuery) {
        const query = state.requests.searchQuery.toLowerCase();
        filtered = filtered.filter(request =>
            request.productName.toLowerCase().includes(query) ||
            request.reason.toLowerCase().includes(query) ||
            (request.customer && request.customer.name.toLowerCase().includes(query))
        );
    }

    // Apply sorting
    filtered.sort((a, b) => {
        let aValue, bValue;

        if (state.requests.sortField === 'customer.name') {
            aValue = a.customer ? a.customer.name : '';
            bValue = b.customer ? b.customer.name : '';
        } else {
            aValue = a[state.requests.sortField];
            bValue = b[state.requests.sortField];
        }

        if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = bValue.toLowerCase();
        }

        if (aValue < bValue) return state.requests.sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return state.requests.sortDirection === 'asc' ? 1 : -1;
        return 0;
    });

    state.requests.filtered = filtered;
    renderRequestsTable();
    updateRequestPagination();
}

function renderRequestsTable() {
    const tbody = document.querySelector('#requests-table tbody');
    const startIndex = (state.requests.currentPage - 1) * state.requests.pageSize;
    const paginatedData = state.requests.filtered.slice(
        startIndex,
        startIndex + state.requests.pageSize
    );

    tbody.innerHTML = '';

    if (paginatedData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <i class="fas fa-undo-alt"></i>
                    <h3>No Return Requests</h3>
                    <p>${state.requests.searchQuery ? 'No requests match your search criteria' : 'Start by creating your first return request'}</p>
                    ${!state.requests.searchQuery ? `<button class="btn-primary" onclick="showRequestForm()">
                        <i class="fas fa-plus"></i> Create First Request
                    </button>` : ''}
                </td>
            </tr>
        `;
        return;
    }

    paginatedData.forEach(request => {
        tbody.innerHTML += `
            <tr>
                <td><strong>#${request.id}</strong></td>
                <td>${request.productName}</td>
                <td>${request.reason}</td>
                <td>${request.customer ? request.customer.name : 'N/A'}</td>
                <td><span class="badge ${request.status}">${request.status}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-edit" onclick="editRequest(${request.id})" title="Edit Request">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn-danger" onclick="deleteRequest(${request.id})" title="Delete Request">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
}

function updateRequestPagination() {
    const totalPages = Math.ceil(state.requests.filtered.length / state.requests.pageSize);
    const pageInfo = document.getElementById('request-page-info');
    const prevBtn = document.getElementById('request-prev');
    const nextBtn = document.getElementById('request-next');

    pageInfo.textContent = `Page ${state.requests.currentPage} of ${totalPages || 1}`;
    prevBtn.disabled = state.requests.currentPage === 1;
    nextBtn.disabled = state.requests.currentPage === totalPages || totalPages === 0;
}

function sortRequests(field) {
    if (state.requests.sortField === field) {
        state.requests.sortDirection = state.requests.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        state.requests.sortField = field;
        state.requests.sortDirection = 'asc';
    }

    // Update UI
    document.querySelectorAll('#requests-table th').forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.sort === field) {
            th.classList.add(`sort-${state.requests.sortDirection}`);
        }
    });

    filterAndSortRequests();
}

function searchRequests(query) {
    state.requests.searchQuery = query;
    state.requests.currentPage = 1;
    filterAndSortRequests();
}

// Return Request CRUD operations
async function showRequestForm() {
    document.getElementById('request-form-modal').style.display = 'block';
    document.getElementById('request-form').reset();
    document.getElementById('request-id').value = '';
    document.getElementById('request-form-title').textContent = 'Create Return Request';
    document.getElementById('request-status').value = 'Pending';
    clearRequestFormErrors();
    await fetchCustomersForDropdown();
}

function closeRequestForm() {
    document.getElementById('request-form-modal').style.display = 'none';
}

function clearRequestFormErrors() {
    document.getElementById('request-product-error').style.display = 'none';
    document.getElementById('request-reason-error').style.display = 'none';
    document.getElementById('request-customer-error').style.display = 'none';
}

async function fetchCustomersForDropdown() {
    try {
        const customers = await apiCall('/customers');
        const select = document.getElementById('request-customer');
        select.innerHTML = '<option value="">Select a customer</option>';

        customers.forEach(customer => {
            select.innerHTML += `<option value="${customer.id}">${customer.name} (${customer.email})</option>`;
        });
    } catch (error) {
        console.error('Failed to fetch customers for dropdown:', error);
        showToast('Failed to load customers for dropdown', 'error');
    }
}

async function editRequest(id) {
    try {
        // Fetch fresh request data from server
        const response = await apiCall(`/requests/${id}`);

        document.getElementById('request-form-modal').style.display = 'block';
        document.getElementById('request-id').value = response.id;
        document.getElementById('request-product').value = response.productName;
        document.getElementById('request-reason').value = response.reason;
        document.getElementById('request-status').value = response.status;
        document.getElementById('request-form-title').textContent = 'Edit Return Request';
        clearRequestFormErrors();

        await fetchCustomersForDropdown();
        if (response.customer) {
            document.getElementById('request-customer').value = response.customer.id;
        }
    } catch (error) {
        showToast('Failed to load request data', 'error');
    }
}

document.getElementById('request-form').addEventListener('submit', async function(e) {
    e.preventDefault();

    const id = document.getElementById('request-id').value;
    const productName = document.getElementById('request-product').value.trim();
    const reason = document.getElementById('request-reason').value.trim();
    const customerId = document.getElementById('request-customer').value;
    const status = document.getElementById('request-status').value;

    // Validation
    let isValid = true;
    clearRequestFormErrors();

    if (!productName) {
        document.getElementById('request-product-error').textContent = 'Product name is required';
        document.getElementById('request-product-error').style.display = 'block';
        isValid = false;
    }

    if (!reason) {
        document.getElementById('request-reason-error').textContent = 'Reason is required';
        document.getElementById('request-reason-error').style.display = 'block';
        isValid = false;
    }

    if (!customerId) {
        document.getElementById('request-customer-error').textContent = 'Customer is required';
        document.getElementById('request-customer-error').style.display = 'block';
        isValid = false;
    }

    if (!isValid) return;

    const data = {
        productName,
        reason,
        status,
        customer: { id: parseInt(customerId) }
    };

    const method = id ? 'PUT' : 'POST';
    const url = id ? `/requests/${id}` : '/requests';

    try {
        const result = await apiCall(url, {
            method: method,
            body: JSON.stringify(data)
        });

        closeRequestForm();
        await fetchRequests();
        showToast(`Return request ${id ? 'updated' : 'created'} successfully`, 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
});

async function deleteRequest(id) {
    const request = state.requests.data.find(r => r.id === id);
    if (!request) return;

    if (!confirm(`Are you sure you want to delete return request for "${request.productName}"? This action cannot be undone.`)) {
        return;
    }

    try {
        const result = await apiCall(`/requests/${id}`, { method: 'DELETE' });
        await fetchRequests();
        showToast('Return request deleted successfully', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// Pagination event handlers
document.getElementById('customer-prev').addEventListener('click', () => {
    if (state.customers.currentPage > 1) {
        state.customers.currentPage--;
        renderCustomersTable();
        updateCustomerPagination();
    }
});

document.getElementById('customer-next').addEventListener('click', () => {
    const totalPages = Math.ceil(state.customers.filtered.length / state.customers.pageSize);
    if (state.customers.currentPage < totalPages) {
        state.customers.currentPage++;
        renderCustomersTable();
        updateCustomerPagination();
    }
});

document.getElementById('request-prev').addEventListener('click', () => {
    if (state.requests.currentPage > 1) {
        state.requests.currentPage--;
        renderRequestsTable();
        updateRequestPagination();
    }
});

document.getElementById('request-next').addEventListener('click', () => {
    const totalPages = Math.ceil(state.requests.filtered.length / state.requests.pageSize);
    if (state.requests.currentPage < totalPages) {
        state.requests.currentPage++;
        renderRequestsTable();
        updateRequestPagination();
    }
});

// Search with debouncing
document.getElementById('customer-search').addEventListener('input',
    debounce((e) => searchCustomers(e.target.value), 300)
);

document.getElementById('request-search').addEventListener('input',
    debounce((e) => searchRequests(e.target.value), 300)
);

// Table sorting
document.querySelectorAll('#customers-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => sortCustomers(th.dataset.sort));
});

document.querySelectorAll('#requests-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => sortRequests(th.dataset.sort));
});

// Close modals when clicking outside
window.addEventListener('click', (e) => {
    const customerModal = document.getElementById('customer-form-modal');
    const requestModal = document.getElementById('request-form-modal');

    if (e.target === customerModal) {
        closeCustomerForm();
    }
    if (e.target === requestModal) {
        closeRequestForm();
    }
});

// Initialize application
async function init() {
    showLoading(true);
    try {
        await Promise.all([
            fetchDashboardStats(),
            fetchCustomers(),
            fetchRequests()
        ]);

        // Set initial sort indicators
        document.querySelector(`#customers-table th[data-sort="${state.customers.sortField}"]`)
            .classList.add(`sort-${state.customers.sortDirection}`);
        document.querySelector(`#requests-table th[data-sort="${state.requests.sortField}"]`)
            .classList.add(`sort-${state.requests.sortDirection}`);

        showToast('Application loaded successfully!', 'success', 2000);
    } catch (error) {
        showToast('Failed to initialize application', 'error');
    } finally {
        showLoading(false);
    }
}

// Start the application when DOM is loaded
document.addEventListener('DOMContentLoaded', init);