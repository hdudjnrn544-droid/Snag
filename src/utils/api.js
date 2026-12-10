const parse = async (res) => {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
};

const request = (path, options = {}) =>
  fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  }).then(parse);

export const api = {
  getProjects: ({ status = 'all', q = '', limit = 100 } = {}) =>
    request(`/projects?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}&limit=${limit}`),
  getProject: (id) => request(`/projects/${encodeURIComponent(id)}`),
  createProject: (payload) => request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  retryProject: (id) => request(`/projects/${encodeURIComponent(id)}/retry`, { method: 'POST' }),
  deleteProject: (id) => request(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getDraft: () => request('/drafts/current'),
  saveDraft: (payload) => request('/drafts/current', { method: 'PUT', body: JSON.stringify(payload) }),
  clearDraft: () => request('/drafts/current', { method: 'DELETE' }),
  getSummary: () => request('/reports/summary'),
  getSettings: () => request('/settings'),
  saveSettings: (payload) => request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  addApiKey: (payload) => request('/settings/api-keys', { method: 'POST', body: JSON.stringify(payload) }),
  deleteApiKey: (id) => request(`/settings/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getTutorials: () => request('/support/tutorials'),
  getTickets: () => request('/support/tickets'),
  createTicket: (payload) => request('/support/tickets', { method: 'POST', body: JSON.stringify(payload) }),
  getFeatureRequests: () => request('/feature-requests'),
  createFeatureRequest: (payload) => request('/feature-requests', { method: 'POST', body: JSON.stringify(payload) }),
};
