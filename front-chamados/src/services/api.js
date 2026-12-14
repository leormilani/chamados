const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

function getAuthHeaders(token) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Erro na requisição");
  }
  return data;
}

export const api = {
  // Autenticação
  register(payload) {
    return fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }).then(handleResponse);
  },

  login(payload) {
    return fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    }).then(handleResponse);
  },

  // Chamados
  getTickets(token, { status = "", priority = "" } = {}) {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    if (priority) params.append("priority", priority);

    const query = params.toString() ? `?${params.toString()}` : "";
    return fetch(`${API_URL}/tickets${query}`, {
      headers: getAuthHeaders(token),
    }).then(handleResponse);
  },

  createTicket(token, payload) {
    return fetch(`${API_URL}/tickets`, {
      method: "POST",
      headers: getAuthHeaders(token),
      body: JSON.stringify(payload),
    }).then(handleResponse);
  },

  updateTicket(token, ticketId, payload) {
    return fetch(`${API_URL}/tickets/${ticketId}`, {
      method: "PATCH",
      headers: getAuthHeaders(token),
      body: JSON.stringify(payload),
    }).then(handleResponse);
  },

  deleteTicket(token, ticketId) {
    return fetch(`${API_URL}/tickets/${ticketId}`, {
      method: "DELETE",
      headers: getAuthHeaders(token),
    }).then(handleResponse);
  },

  // Comentários
  addComment(token, ticketId, content) {
    return fetch(`${API_URL}/tickets/${ticketId}/comments`, {
      method: "POST",
      headers: getAuthHeaders(token),
      body: JSON.stringify({ content }),
    }).then(handleResponse);
  },

  deleteComment(token, ticketId, commentId) {
    return fetch(`${API_URL}/tickets/${ticketId}/comments/${commentId}`, {
      method: "DELETE",
      headers: getAuthHeaders(token),
    }).then(handleResponse);
  },
};