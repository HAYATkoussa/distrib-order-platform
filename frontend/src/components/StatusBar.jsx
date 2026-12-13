import { useEffect, useState } from 'react'
import { api } from '../api.js'

const SERVICES = [
  { id: 'catalogue', label: 'Catalogue', port: 8001 },
  { id: 'commandes', label: 'Commandes', port: 8002 },
  { id: 'stocks', label: 'Stocks', port: 8003 },
  { id: 'payments', label: 'Paiements', port: 8004 },
]

// Interroge GET /health de chaque service toutes les 5 secondes.
export default function StatusBar({ role = 'admin' }) {
  const [status, setStatus] = useState({})

  useEffect(() => {
    let active = true
    const check = async () => {
      const results = await Promise.all(
        SERVICES.map((s) =>
          (s.id === 'payments' ? api.getHealthPayments() : api.health(s.id))
            .then(() => [s.id, 'up'])
            .catch(() => [s.id, 'down']),
        ),
      )
      if (active) setStatus(Object.fromEntries(results))
    }
    check()
    const timer = setInterval(check, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  if (role !== 'admin') {
    return null
  }

  return (
    <div className="status-bar">
      {SERVICES.map((s) => (
        <span key={s.id} className="service" title={`GET /health sur le port ${s.port}`}>
          <span className={`dot ${status[s.id] || 'unknown'}`} />
          {s.label}
          <small>{s.id === 'payments' ? `:${s.port} · ${status[s.id] === 'up' ? 'UP' : status[s.id] === 'down' ? 'DOWN' : '…'}` : `:${s.port}`}</small>
        </span>
      ))}
    </div>
  )
}