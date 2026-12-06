const TOKEN_STORAGE_KEY = 'budgetly_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

// Keep JWT token in memory + localStorage
let memoryToken = null;

try {
  memoryToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
} catch {
  memoryToken = null;
}

export function getToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setToken(token) {
  memoryToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearToken() {
  setToken(null);
}

async function apiFetch(path, options = {}) {
  const { method = 'GET', body, auth = true, clearAuthOn401 = true } = options;
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Couldn't reach the server. Please check your connection and try again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && auth && clearAuthOn401) {
      clearToken();
    }
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  auth: {
    register: (payload) =>
      apiFetch('/api/auth/register', { method: 'POST', body: payload, auth: false }),
    login: (payload) =>
      apiFetch('/api/auth/login', { method: 'POST', body: payload, auth: false }),
    me: () => apiFetch('/api/auth/me'),
  },

  rates: {
    getLatest: () => apiFetch('/api/rates/latest', { auth: false }),
  },

  categories: {
    list: () => apiFetch('/api/categories'),
    create: (payload) =>
      apiFetch('/api/categories', { method: 'POST', body: payload }),
    update: (id, payload) =>
      apiFetch(`/api/categories/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) =>
      apiFetch(`/api/categories/${id}`, { method: 'DELETE' }),
  },

  transactions: {
    list: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.month) qs.set('month', params.month);
      if (params.type) qs.set('type', params.type);
      if (params.categoryId) qs.set('categoryId', params.categoryId);
      const query = qs.toString();
      return apiFetch(`/api/transactions${query ? `?${query}` : ''}`);
    },
    create: (payload) =>
      apiFetch('/api/transactions', { method: 'POST', body: payload }),
    update: (id, payload) =>
      apiFetch(`/api/transactions/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) =>
      apiFetch(`/api/transactions/${id}`, { method: 'DELETE' }),
  },

  budget: {
    get: (month) =>
      apiFetch(`/api/budget${month ? `?month=${encodeURIComponent(month)}` : ''}`),
    save: (payload) =>
      apiFetch('/api/budget', { method: 'PUT', body: payload }),
    deleteOverride: (month) =>
      apiFetch(`/api/budget/${encodeURIComponent(month)}`, { method: 'DELETE' }),
  },

  reminders: {
    list: () => apiFetch('/api/reminders'),
    create: (payload) =>
      apiFetch('/api/reminders', { method: 'POST', body: payload }),
    update: (id, payload) =>
      apiFetch(`/api/reminders/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) =>
      apiFetch(`/api/reminders/${id}`, { method: 'DELETE' }),
    pay: (id) =>
      apiFetch(`/api/reminders/${id}/pay`, { method: 'POST' }),
  },

  goals: {
    list: () => apiFetch('/api/goals'),
    create: (payload) =>
      apiFetch('/api/goals', { method: 'POST', body: payload }),
    update: (id, payload) =>
      apiFetch(`/api/goals/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) =>
      apiFetch(`/api/goals/${id}`, { method: 'DELETE' }),
    addContribution: (id, payload) =>
      apiFetch(`/api/goals/${id}/contributions`, { method: 'POST', body: payload }),
    updateContribution: (id, index, payload) =>
      apiFetch(`/api/goals/${id}/contributions/${index}`, {
        method: 'PATCH',
        body: payload,
      }),
    deleteContribution: (id, index) =>
      apiFetch(`/api/goals/${id}/contributions/${index}`, { method: 'DELETE' }),
  },

  me: {
    updateProfile: (payload) =>
      apiFetch('/api/me', { method: 'PATCH', body: payload }),
    updateNotifications: (payload) =>
      apiFetch('/api/me/notifications', { method: 'PATCH', body: payload }),
    deleteAccount: (password) =>
      apiFetch('/api/me', {
        method: 'DELETE',
        body: { password },
        clearAuthOn401: false,
      }),
  },

  async downloadExcelExport() {
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/export`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      throw new Error('Could not export transactions.');
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budgetly-transactions.xlsx';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
