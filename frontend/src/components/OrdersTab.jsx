import { useEffect, useState } from 'react'
import { api, euro } from '../api.js'

const STATUTS = ['EN_ATTENTE', 'VALIDEE', 'REFUSEE', 'ANNULEE']

export default function OrdersTab({ refreshKey, onChange }) {
  const [articles, setArticles] = useState([])
  const [stocks, setStocks] = useState({})
  const [orders, setOrders] = useState([])
  const [filters, setFilters] = useState({ customer: '', status: '' })
  const [customer, setCustomer] = useState('c1')
  const [lines, setLines] = useState([{ product_id: '', quantity: 1 }])
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }
  const [busy, setBusy] = useState(false)

  // Articles (Catalogue) et stocks : pour remplir la liste déroulante
  useEffect(() => {
    api.articles().then(setArticles).catch(() => setArticles([]))
    api.stocks().then(setStocks).catch(() => setStocks({}))
  }, [refreshKey])

  const loadOrders = () =>
    api
      .orders(filters)
      .then(setOrders)
      .catch((e) => {
        setOrders([])
        setMessage({ type: 'error', text: e.message })
      })

  useEffect(() => {
    loadOrders()
  }, [refreshKey, filters.customer, filters.status])

  const priceOf = (id) => articles.find((a) => a.id === Number(id))?.prix ?? 0
  const estimate = lines.reduce((sum, l) => sum + (l.product_id ? priceOf(l.product_id) * Number(l.quantity || 0) : 0), 0)

  const updateLine = (index, patch) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const removeLine = (index) => setLines(lines.filter((_, i) => i !== index))

  const submit = async (e) => {
    e.preventDefault()
    const items = lines
      .filter((l) => l.product_id)
      .map((l) => ({ product_id: Number(l.product_id), quantity: Number(l.quantity) }))
    if (items.length === 0) {
      setMessage({ type: 'error', text: 'Ajoutez au moins un article.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      const order = await api.createOrder({ customer_id: customer, items })
      setMessage({ type: 'ok', text: `Commande n°${order.id} ${order.status} — total ${euro(order.total)}` })
    } catch (err) {
      // Une commande refusée est quand même enregistrée (statut REFUSEE) : on recharge la liste.
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      onChange() // recharge commandes + stocks
    }
  }

  const cancel = async (id) => {
    setBusy(true)
    setMessage(null)
    try {
      const order = await api.cancelOrder(id)
      setMessage({ type: 'ok', text: `Commande n°${order.id} annulée, stock rendu.` })
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      onChange()
    }
  }

  return (
    <div className="grid-2">
      <section className="card">
        <h2>Nouvelle commande</h2>
        <form onSubmit={submit}>
          <label>
            Client
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} required maxLength={64} />
          </label>

          {lines.map((line, i) => (
            <div className="line" key={i}>
              <select value={line.product_id} onChange={(e) => updateLine(i, { product_id: e.target.value })}>
                <option value="">— article —</option>
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    #{a.id} {a.nom} — {euro(a.prix)} (stock : {stocks[a.id] ?? '?'})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                max="1000"
                value={line.quantity}
                onChange={(e) => updateLine(i, { quantity: e.target.value })}
                aria-label="Quantité"
              />
              <button type="button" className="ghost" onClick={() => removeLine(i)} disabled={lines.length === 1} title="Retirer la ligne">
                ✕
              </button>
            </div>
          ))}

          <div className="actions">
            <button type="button" className="ghost" onClick={() => setLines([...lines, { product_id: '', quantity: 1 }])}>
              + Ajouter une ligne
            </button>
            <span className="muted">Total estimé : {euro(estimate)}</span>
          </div>

          <button type="submit" disabled={busy}>
            {busy ? 'Envoi…' : 'Passer la commande'}
          </button>
        </form>
        {message && <p className={`msg ${message.type}`}>{message.text}</p>}
        {/* <p className="hint">
          Le prix réel vient du Catalogue et la réservation est faite par Stocks : le « total estimé » n'est qu'un
          aperçu. Pour tester : le produit à stock 0 doit être refusé, une panne d'un service donne une erreur 503.
        </p> */}
      </section>

      <section className="card">
        <h2>Commandes</h2>
        <div className="filters">
          <input
            placeholder="Filtrer par client"
            value={filters.customer}
            onChange={(e) => setFilters({ ...filters, customer: e.target.value })}
          />
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">Tous les statuts</option>
            {STATUTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button className="ghost" onClick={onChange}>
            ↻
          </button>
        </div>

        {orders.length === 0 ? (
          <p className="muted">Aucune commande.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>N°</th>
                <th>Client</th>
                <th>Statut</th>
                <th>Articles</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>
                    {o.customer_id}
                    <br />
                    <small className="muted">{new Date(o.created_at).toLocaleString('fr-FR')}</small>
                  </td>
                  <td>
                    <span className={`badge ${o.status}`}>{o.status}</span>
                    {o.reject_reason && <small className="reason">{o.reject_reason}</small>}
                  </td>
                  <td>
                    {o.items.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      o.items.map((it, i) => (
                        <div key={i}>
                          {it.quantity} × produit {it.product_id} <small className="muted">({euro(it.unit_price)})</small>
                        </div>
                      ))
                    )}
                  </td>
                  <td>{euro(o.total)}</td>
                  <td>
                    {o.status === 'VALIDEE' && (
                      <button className="danger" disabled={busy} onClick={() => cancel(o.id)}>
                        Annuler
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
