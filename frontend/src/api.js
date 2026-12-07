// Tous les appels passent par le proxy de Vite (voir vite.config.js) :
//   /api/catalogue -> http://localhost:8001   (service-produits)
//   /api/commandes -> http://localhost:8002   (service-commandes)
//   /api/stocks    -> http://localhost:8003   (stocks-notifications)

const BASES = {
  catalogue: '/api/catalogue',
  commandes: '/api/commandes',
  stocks: '/api/stocks',
}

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
    throw new Error(formatDetail(data?.detail) || `Service ${service} indisponible (code ${res.status})`)
  }
  return data
}

export const api = {
  health: (service) => request(service, '/health'),

  // Catalogue
  articles: () => request('catalogue', '/articles'),
  createArticle: (article) => request('catalogue', '/articles', { method: 'POST', body: article }),
  deleteArticle: (id) => request('catalogue', `/articles/${id}`, { method: 'DELETE' }),

  // Stocks : { "1": 10, "2": 5, ... }
  stocks: () => request('stocks', '/stocks'),

  // Commandes
  orders: ({ customer, status } = {}) => {
    const params = new URLSearchParams()
    if (customer) params.set('customer_id', customer)
    if (status) params.set('status', status)
    const query = params.toString()
    return request('commandes', '/orders' + (query ? `?${query}` : ''))
  },
  createOrder: (order) => request('commandes', '/orders', { method: 'POST', body: order }),
  cancelOrder: (id) => request('commandes', `/orders/${id}/cancel`, { method: 'POST' }),
}

export const euro = (n) => `${Number(n).toFixed(2)} €`
