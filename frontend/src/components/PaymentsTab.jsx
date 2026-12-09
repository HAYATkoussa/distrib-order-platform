import { useEffect, useState } from 'react'
import { api } from '../api.js'

const METHODS = ['CARD', 'CASH', 'TRANSFER']
const STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED']

export default function PaymentsTab({ refreshKey }) {
  const [orders, setOrders] = useState([])
  const [payments, setPayments] = useState([])
  const [orderId, setOrderId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('CARD')
  const [status, setStatus] = useState('PENDING')
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [editingId, setEditingId] = useState(null)

  useEffect(() => {
    api.orders().then(setOrders).catch(() => setOrders([]))
  }, [refreshKey])

  useEffect(() => {
    api.fetchPayments({ status: filter }).then(setPayments).catch((e) => {
      setPayments([])
      setMessage({ type: 'error', text: e.message })
    })
  }, [filter, refreshKey, tick])

  const selectOrder = (value) => {
    setOrderId(value)
    const order = orders.find((item) => item.id === Number(value))
    if (order) setAmount(String(order.total))
  }

  const resetForm = () => {
    setEditingId(null)
    setOrderId('')
    setAmount('')
    setMethod('CARD')
    setStatus('PENDING')
  }

  const startEdit = (payment) => {
    setEditingId(payment.id)
    setOrderId(String(payment.order_id))
    setAmount(String(payment.amount))
    setMethod(payment.method)
    setStatus(payment.status)
    setMessage({ type: 'ok', text: `Modification du paiement n°${payment.id}.` })
  }

  const cancelEdit = () => {
    resetForm()
    setMessage(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const payment = editingId
        ? await api.updatePayment(editingId, { amount: Number(amount), method, status })
        : await api.createPayment({ order_id: Number(orderId), amount: Number(amount), currency: 'EUR', method, status })
      setMessage({ type: 'ok', text: editingId ? `Paiement n°${payment.id} modifié.` : `Paiement n°${payment.id} créé (${payment.status}).` })
      resetForm()
      setTick((value) => value + 1)
    } catch (e) {
      setMessage({ type: 'error', text: e.message })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (paymentId) => {
    if (!window.confirm(`Supprimer le paiement n°${paymentId} ?`)) return
    setBusy(true)
    setMessage(null)
    try {
      await api.deletePayment(paymentId)
      setMessage({ type: 'ok', text: `Paiement n°${paymentId} supprimé.` })
      if (editingId === paymentId) resetForm()
      setTick((value) => value + 1)
    } catch (e) {
      setMessage({ type: 'error', text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid-2">
      <section className="card">
        <h2>{editingId ? `Modifier le paiement n°${editingId}` : 'Nouveau paiement'}</h2>
        <form onSubmit={submit}>
          <label>
            Commande
            <select required value={orderId} disabled={Boolean(editingId)} onChange={(e) => selectOrder(e.target.value)}>
              <option value="">— sélectionner une commande —</option>
              {editingId && orderId && !orders.some((order) => String(order.id) === orderId) && <option value={orderId}>Commande #{orderId}</option>}
              {orders.map((order) => <option key={order.id} value={order.id}>#{order.id} · {order.customer_id} · {Number(order.total).toFixed(2)} €</option>)}
            </select>
          </label>
          <label>
            Montant (€)
            <input type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label>
            Méthode
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            Statut
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <div className="row-actions payment-form-actions">
            <button type="submit" disabled={busy || !orderId}>{busy ? 'Envoi…' : editingId ? 'Enregistrer les modifications' : 'Enregistrer le paiement'}</button>
            {editingId && <button type="button" className="ghost" disabled={busy} onClick={cancelEdit}>Annuler</button>}
          </div>
        </form>
        {message && <p className={`msg ${message.type}`}>{message.text}</p>}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Paiements</h2>
          <button className="ghost" onClick={() => setTick((value) => value + 1)}>↻ Actualiser</button>
        </div>
        <div className="filters">
          <select aria-label="Filtrer les paiements par statut" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tous les statuts</option>
            {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {payments.length === 0 ? <p className="muted">Aucun paiement.</p> : (
          <table>
            <thead><tr><th>N°</th><th>Commande</th><th>Montant</th><th>Méthode</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td data-label="N°" className="numeric-cell">{payment.id}</td>
                  <td data-label="Commande" className="numeric-cell">{payment.order_id}</td>
                  <td data-label="Montant" className="numeric-cell total-cell">{Number(payment.amount).toFixed(2)} {payment.currency}</td>
                  <td data-label="Méthode">{payment.method}</td>
                  <td data-label="Statut">
                    <span className={`badge ${payment.status}`}>{payment.status}</span>
                  </td>
                  <td data-label="Actions">
                    <div className="payment-actions">
                      <button className="ghost" disabled={busy} onClick={() => startEdit(payment)}>Modifier</button>
                      <button className="danger" disabled={busy} onClick={() => remove(payment.id)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {message && <p className={`msg ${message.type}`}>{message.text}</p>}
      </section>
    </div>
  )
}
