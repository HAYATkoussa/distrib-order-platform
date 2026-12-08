// Tous les appels passent par le proxy de Vite (voir vite.config.js) :
//   /api/catalogue -> http://localhost:8001   (service-produits)
//   /api/commandes -> http://localhost:8002   (service-commandes)
//   /api/stocks    -> http://localhost:8003   (stocks-notifications)

const BASES = {
  catalogue: '/api/catalogue',
  commandes: '/api/commandes',
  stocks: '/api/stocks',
}
export const BASE_PAYMENTS = 'http://127.0.0.1:8004'

// FastAPI renvoie {"detail": "texte"} ou, pour une erreur de validation (422), une liste.
function formatDetail(detail) {
  if (!detail) return null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((d) => `${(d.loc || []).slice(1).join('.')} : ${d.msg}`).join(' ; ')
  }
  return JSON.stringify(detail)
}

async function request(service, path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(BASES[service] + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(`Service ${service} injoignable`)
  }
  if (res.status === 204) return null

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // réponse qui n'est pas du JSON (ex. page d'erreur du proxy)
  }
  if (!res.ok) {
    const detail = formatDetail(data?.detail)
    throw new Error(`HTTP ${res.status}: ${detail || `Service ${service} indisponible`}`)
  }
  return data
}

async function paymentRequest(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(BASE_PAYMENTS + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Service paiements injoignable (port 8004)')
  }
  if (res.status === 204) return null
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { /* réponse non JSON */ }
  if (!res.ok) {
    const detail = formatDetail(data?.detail)
    throw new Error(`HTTP ${res.status}: ${detail || 'Service paiements indisponible'}`)
  }
  return data
}

export const getHealthPayments = () => paymentRequest('/health')
export const fetchPayments = ({ order_id, status } = {}) => {
  const params = new URLSearchParams()
  if (order_id) params.set('order_id', order_id)
  if (status) params.set('status', status)
  const query = params.toString()
  return paymentRequest('/payments' + (query ? `?${query}` : ''))
}
export const createPayment = (data) => paymentRequest('/payments', { method: 'POST', body: data })
export const updatePayment = (id, data) => paymentRequest(`/payments/${id}`, { method: 'PATCH', body: data })
export const deletePayment = (id) => paymentRequest(`/payments/${id}`, { method: 'DELETE' })

export const api = {
  health: (service) => request(service, '/health'),

  // Catalogue
  articles: () => request('catalogue', '/articles'),
  createArticle: (article) => request('catalogue', '/articles', { method: 'POST', body: article }),
  updateArticle: (id, article) => request('catalogue', `/articles/${id}`, { method: 'PUT', body: article }),
  deleteArticle: (id) => request('catalogue', `/articles/${id}`, { method: 'DELETE' }),

  // Stocks : { "1": 10, "2": 5, ... }
  stocks: () => request('stocks', '/stocks'),
  updateStock: (id, stock) => request('stocks', `/stocks/${id}`, { method: 'PUT', body: stock }),

  // Commandes
  orders: ({ customer, status } = {}) => {
    const params = new URLSearchParams()
    if (customer) params.set('customer_id', customer)
    if (status) params.set('status', status)
    const query = params.toString()
    return request('commandes', '/orders' + (query ? `?${query}` : ''))
  },
  createOrder: (order) => request('commandes', '/orders', { method: 'POST', body: order }),
  updateOrder: (id, order) => request('commandes', `/orders/${id}`, { method: 'PUT', body: order }),
  deleteOrder: (id) => request('commandes', `/orders/${id}`, { method: 'DELETE' }),
  updateOrderStatus: (id, status) => request('commandes', `/orders/${id}/status`, { method: 'PATCH', body: { status } }),
  cancelOrder: (id) => request('commandes', `/orders/${id}/cancel`, { method: 'POST' }),

  // Paiements (appel direct au port 8004; le service autorise CORS)
  getHealthPayments,
  fetchPayments,
  createPayment,
  updatePayment,
  deletePayment,
}

export const euro = (n) => `${Number(n).toFixed(2)} €`
