import { useState } from 'react'
import StatusBar from './components/StatusBar.jsx'
import OrdersTab from './components/OrdersTab.jsx'
import CatalogueTab from './components/CatalogueTab.jsx'
import StocksTab from './components/StocksTab.jsx'
import PaymentsTab from './components/PaymentsTab.jsx'

const TABS = [
  { id: 'orders', label: 'Commandes' },
  { id: 'catalogue', label: 'Catalogue' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'payments', label: 'Paiements' },
]

export default function App() {
  const [tab, setTab] = useState('orders')
  // Quand une commande change les stocks, on incrémente ce compteur pour recharger les données.
  const [refreshKey, setRefreshKey] = useState(0)
  const bump = () => setRefreshKey((k) => k + 1)

  return (
    <div className="app">
      <header>
        <h1>Gestion des commandes</h1>
        <StatusBar />
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'orders' && <OrdersTab refreshKey={refreshKey} onChange={bump} />}
        {tab === 'catalogue' && <CatalogueTab refreshKey={refreshKey} onChange={bump} />}
        {tab === 'stocks' && <StocksTab refreshKey={refreshKey} />}
        {tab === 'payments' && <PaymentsTab refreshKey={refreshKey} />}
      </main>
    </div>
  )
}
