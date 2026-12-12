// =========================================================================
// ArthSense AI — Centralized API Client (Flask + SQLite Integration)
// =========================================================================

window.ArthAPI = (() => {
  let backendAvailable = false;
  let csrfToken = null;
  let syncTimer = null;

  async function request(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !headers['Content-Type'] && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
    }
    if (csrfToken && method !== 'GET' && method !== 'HEAD') {
      headers['X-CSRF-Token'] = csrfToken;
    }

    const res = await fetch(path, {
      ...options,
      method,
      headers,
      credentials: 'include'
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const msg = (data && data.error) ? data.error : `Request failed (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    if (data && data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    return data;
  }

  async function checkBackend() {
    if (window.location.protocol === 'file:') {
      backendAvailable = false;
      return false;
    }
    try {
      const res = await fetch('/api/health', { credentials: 'include' });
      if (res.ok) {
        const d = await res.json();
        backendAvailable = d && d.status === 'ok';
        if (backendAvailable) {
          try {
            const c = await request('/api/auth/csrf');
            if (c && c.csrfToken) csrfToken = c.csrfToken;
          } catch (e) {}
        }
        return backendAvailable;
      }
    } catch (e) {}
    backendAvailable = false;
    return false;
  }

  function scheduleWorkspaceSync(stateObj) {
    if (!backendAvailable) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      request('/api/state', {
        method: 'PUT',
        body: JSON.stringify(stateObj)
      }).catch(() => {});
    }, 350);
  }

  return {
    isBackendAvailable: () => backendAvailable,
    setCsrfToken: tok => { csrfToken = tok; },
    checkBackend,
    request,
    scheduleWorkspaceSync,
    hydrateWorkspace: () => request('/api/state'),
    login: payload => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    register: payload => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    me: () => request('/api/auth/me'),
    forgotPassword: payload => request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify(payload) }),
    demoLogin: () => request('/api/demo/login', { method: 'POST' }),
    demoReset: () => request('/api/demo/reset', { method: 'POST' }),
    createTx: tx => request('/api/transactions', { method: 'POST', body: JSON.stringify(tx) }),
    updateTx: (id, tx) => request(`/api/transactions/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(tx) }),
    deleteTx: id => request(`/api/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    bulkDeleteTx: ids => request('/api/transactions/bulk', { method: 'DELETE', body: JSON.stringify({ ids }) }),
    importCsv: csvText => request('/api/transactions/import', { method: 'POST', body: JSON.stringify({ csvText }) }),
    createGoal: g => request('/api/goals', { method: 'POST', body: JSON.stringify(g) }),
    contributeGoal: (id, amount) => request(`/api/goals/${encodeURIComponent(id)}/contribute`, { method: 'POST', body: JSON.stringify({ amount }) }),
    deleteGoal: id => request(`/api/goals/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    rebalanceGoals: () => request('/api/goals/rebalance', { method: 'POST' }),
    askCopilot: (question, language) => request('/api/ai-chat', { method: 'POST', body: JSON.stringify({ question, language }) }),
    parseSms: smsText => request('/api/analytics/parse-sms', { method: 'POST', body: JSON.stringify({ smsText }) }),
    parseVoice: command => request('/api/analytics/parse-voice', { method: 'POST', body: JSON.stringify({ command }) }),
    compareTax: payload => request('/api/analytics/tax-compare', { method: 'POST', body: JSON.stringify(payload) })
  };
})();
