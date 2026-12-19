const API_BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "ledger_auth_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  auth: {
    register: (payload) =>
      request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
    login: (payload) =>
      request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
    logout: () => request("/auth/logout", { method: "POST" }),
    me: () => request("/auth/me"),
    updateProfile: (payload) =>
      request("/auth/profile", { method: "PATCH", body: JSON.stringify(payload) }),
    changePassword: (payload) =>
      request("/auth/change-password", { method: "POST", body: JSON.stringify(payload) }),
    setPin: (payload) =>
      request("/auth/pin", { method: "POST", body: JSON.stringify(payload) }),
  },
  accounts: {
    create: () => request("/accounts/", { method: "POST" }),
    list: () => request("/accounts/"),
    getBalance: (accountId) => request(`/accounts/balance/${accountId}`),
    updateStatus: (accountId, status) =>
      request(`/accounts/${accountId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    getLedger: (accountId) => request(`/accounts/${accountId}/ledger`),
  },
  transactions: {
    list: (params = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
      });
      const query = qs.toString();
      return request(`/transactions/${query ? `?${query}` : ""}`);
    },
    create: (payload) =>
      request("/transactions/", { method: "POST", body: JSON.stringify(payload) }),
    createInitialFunds: (payload) =>
      request("/transactions/system/initial-funds", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    reverse: (transactionId) =>
      request(`/transactions/${transactionId}/reverse`, { method: "POST" }),
  },
};
