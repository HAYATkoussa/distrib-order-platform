import { useEffect, useState } from 'react'
import { api, euro } from '../api.js'

const STATUTS = ['EN_ATTENTE', 'VALIDEE', 'REFUSEE', 'CONFIRMEE', 'EN_COURS', 'LIVREE', 'ANNULEE']

export default function OrdersTab({ refreshKey, onChange }) {
  const [articles, setArticles] = useState([])
  const [stocks, setStocks] = useState({})
  const [orders, setOrders] = useState([])
  const [filters, setFilters] = useState({ customer: '', status: '' })
  const [customer, setCustomer] = useState('c1')
  const [lines, setLines] = useState([{ product_id: '', quantity: 1 }])
  const [orderStatus, setOrderStatus] = useState('VALIDEE')
  const [editingId, setEditingId] = useState(null)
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
    if (items.length === 0 && !editingId) {
      setMessage({ type: 'error', text: 'Ajoutez au moins un article.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      const payload = { customer_id: customer, status: orderStatus, ...(items.length ? { items } : {}) }
      const order = editingId ? await api.updateOrder(editingId, payload) : await api.createOrder(payload)
      setMessage({ type: 'ok', text: editingId ? `Commande n°${order.id} modifiée.` : `Commande n°${order.id} ${order.status} — total ${euro(order.total)}` })
      setEditingId(null)
      setCustomer('c1')
      setLines([{ product_id: '', quantity: 1 }])
      setOrderStatus('VALIDEE')
    } catch (err) {
      // Une commande refusée est quand même enregistrée (statut REFUSEE) : on recharge la liste.
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      onChange() // recharge commandes + stocks
    }
  }

  const startEdit = (order) => {
    setEditingId(order.id)
    setCustomer(order.customer_id)
    setOrderStatus(order.status)
    setLines(order.items.length ? order.items.map((item) => ({ product_id: String(item.product_id), quantity: item.quantity })) : [{ product_id: '', quantity: 1 }])
    setMessage({ type: 'ok', text: `Modification de la commande n°${order.id}.` })
  }

  const stopEdit = (clearMessage = true) => {
    setEditingId(null)
    setCustomer('c1')
    setOrderStatus('VALIDEE')
    setLines([{ product_id: '', quantity: 1 }])
    if (clearMessage) setMessage(null)
  }

  const removeOrder = async (order) => {
    if (!window.confirm(`Supprimer la commande n°${order.id} ?`)) return
    setBusy(true)
    setMessage(null)
    try {
      await api.deleteOrder(order.id)
      setMessage({ type: 'ok', text: `Commande n°${order.id} supprimée.` })
      if (editingId === order.id) stopEdit(false)
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      onChange()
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
        <h2>{editingId ? `Modifier la commande n°${editingId}` : 'Nouvelle commande'}</h2>
        <form onSubmit={submit}>
          <label>
            Client
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} required maxLength={64} />
          </label>
          <fieldset className="order-lines">
            <legend>Articles commandés</legend>
            <div className="line-head" aria-hidden="true"><span>Article</span><span>Qté</span><span /></div>
            {lines.map((line, i) => (
              <div className="line" key={i}>
                <select aria-label={`Article, ligne ${i + 1}`} value={line.product_id} onChange={(e) => updateLine(i, { product_id: e.target.value })}>
                  <option value="">— Sélectionner un article —</option>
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
                  aria-label={`Quantité, ligne ${i + 1}`}
                />
                <button type="button" className="ghost remove-line" onClick={() => removeLine(i)} disabled={lines.length === 1} title="Retirer la ligne" aria-label="Retirer la ligne">
                  ×
                </button>
              </div>
            ))}
          </fieldset>

          <div className="actions">
            <button type="button" className="ghost" onClick={() => setLines([...lines, { product_id: '', quantity: 1 }])}>
              + Ajouter une ligne
            </button>
            <span className="muted">Total estimé : {euro(estimate)}</span>
          </div>

          <label>
            Statut
            <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>
              {STATUTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <div className="row-actions">
            <button type="submit" disabled={busy}>{busy ? 'Envoi…' : editingId ? 'Enregistrer' : 'Passer la commande'}</button>
            {editingId && <button type="button" className="ghost" onClick={stopEdit}>Annuler</button>}
          </div>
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
          <div className="table-scroll" role="region" aria-label="Liste des commandes">
          <table className="orders-table">
            <thead>
              <tr>
                <th className="numeric-cell">N°</th>
                <th>Client</th>
                <th>Statut</th>
                <th>Article</th>
                <th className="numeric-cell">Qté</th>
                <th className="numeric-cell">Total</th>
                <th className="actions-heading">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td data-label="N°" className="numeric-cell">{o.id}</td>
                  <td data-label="Client">
                    {o.customer_id}
                    {o.created_at && <small className="order-date muted">{new Date(o.created_at).toLocaleString('fr-FR')}</small>}
                  </td>
                  <td data-label="Statut">
                    <span className={`badge ${o.status}`} title={o.reject_reason || undefined}>{o.status}</span>
                  </td>
                  <td data-label="Article" className="article-cell">
                    {o.items.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      o.items.map((it, i) => (
                        <div className="order-item" key={i}>
                          Produit {it.product_id} <small className="muted">({euro(it.unit_price)})</small>
                        </div>
                      ))
                    )}
                  </td>
                  <td data-label="Qté" className="numeric-cell quantity-cell">
                    {o.items.length === 0 ? <span className="muted">—</span> : o.items.map((it, i) => <div className="order-item" key={i}>{it.quantity}</div>)}
                  </td>
                  <td data-label="Total" className="numeric-cell total-cell">{euro(o.total)}</td>
                  <td data-label="Actions">
                    <div className="payment-actions">
                      <button className="ghost" disabled={busy} onClick={() => startEdit(o)}>Modifier</button>
                      <button className="danger" disabled={busy} onClick={() => removeOrder(o)}>Supprimer</button>
                      {!['ANNULEE', 'LIVREE'].includes(o.status) && (
                        <button className="warning" disabled={busy} onClick={() => cancel(o.id)}>Annuler</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </div>
  )
}
