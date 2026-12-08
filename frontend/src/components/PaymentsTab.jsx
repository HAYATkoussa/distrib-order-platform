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

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const payment = await api.createPayment({ order_id: Number(orderId), amount: Number(amount), currency: 'EUR', method, status })
      setMessage({ type: 'ok', text: `Paiement n°${payment.id} créé (${payment.status}).` })
      setOrderId('')
      setAmount('')
      setMethod('CARD')
      setStatus('PENDING')
      setTick((value) => value + 1)
    } catch (e) {
      setMessage({ type: 'error', text: e.message })
    } finally {
      setBusy(false)
    }
  }

  const changeStatus = async (paymentId, nextStatus) => {
    setBusy(true)
    setMessage(null)
    try {
      await api.updatePayment(paymentId, { status: nextStatus })
      setMessage({ type: 'ok', text: `Statut du paiement n°${paymentId} modifié : ${nextStatus}.` })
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
        <h2>Nouveau paiement</h2>
        <form onSubmit={submit}>
          <label>
            Commande
            <select required value={orderId} onChange={(e) => selectOrder(e.target.value)}>
              <option value="">— sélectionner une commande —</option>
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
          <button type="submit" disabled={busy || !orderId}>{busy ? 'Envoi…' : 'Enregistrer le paiement'}</button>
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
                  <td>{payment.id}</td>
                  <td>{payment.order_id}</td>
                  <td>{Number(payment.amount).toFixed(2)} {payment.currency}</td>
                  <td>{payment.method}</td>
                  <td>
                    <span className={`badge ${payment.status}`}>{payment.status}</span>
                    <select aria-label={`Statut du paiement ${payment.id}`} value={payment.status} disabled={busy} onChange={(e) => changeStatus(payment.id, e.target.value)}>
                      {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </td>
                  <td><button className="danger" disabled={busy} onClick={() => remove(payment.id)}>Supprimer</button></td>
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
