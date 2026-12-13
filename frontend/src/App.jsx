import { useState } from 'react'
import StatusBar from './components/StatusBar.jsx'
import ClientTab from './components/ClientTab.jsx'
import OrdersTab from './components/OrdersTab.jsx'
import CatalogueTab from './components/CatalogueTab.jsx'
import StocksTab from './components/StocksTab.jsx'
import PaymentsTab from './components/PaymentsTab.jsx'

const ADMIN_TABS = [
  { id: 'orders', label: 'Commandes' },
  { id: 'catalogue', label: 'Catalogue' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'payments', label: 'Paiements' },
]

export default function App() {
  const [role, setRole] = useState('client') // 'client' | 'admin'
  const [tab, setTab] = useState('orders')
  // Quand une commande change les stocks, on incrémente ce compteur pour recharger les données.
  const [refreshKey, setRefreshKey] = useState(0)
  const bump = () => setRefreshKey((k) => k + 1)

  const [contactOpen, setContactOpen] = useState(false)
  const [contactSent, setContactSent] = useState(false)
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    message: '',
  })

  const handleContactSubmit = (e) => {
    e.preventDefault()
    setContactSent(true)
    setContactForm({ name: '', email: '', message: '' })
  }

  return (
    <div className="app">
      <header className="site-header">
        <div className="brand-block">
          <h1>{role === 'client' ? 'Store' : 'Gestion des commandes'}</h1>
          <p className="muted header-sub">
            {role === 'client'
              ? 'Composants PC, périphériques gaming et suivi de commande en temps réel'
              : 'Supervision des commandes, du catalogue, des stocks et des paiements'}
          </p>
        </div>

        <div className="header-right">
          {role === 'admin' && <StatusBar role={role} />}
          <div className="role-switch" role="group" aria-label="Choisir le rôle">
            <button
              type="button"
              className={role === 'client' ? 'tab active' : 'tab'}
              onClick={() => setRole('client')}
            >
              Vue Client
            </button>
            <button
              type="button"
              className={role === 'admin' ? 'tab active' : 'tab'}
              onClick={() => setRole('admin')}
            >
              Vue Admin
            </button>
          </div>
        </div>
      </header>

      {role === 'admin' && (
        <nav className="tabs">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'tab active' : 'tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <main>
        {role === 'client' ? (
          <ClientTab refreshKey={refreshKey} onChange={bump} />
        ) : (
          <>
            {tab === 'orders' && <OrdersTab refreshKey={refreshKey} onChange={bump} />}
            {tab === 'catalogue' && <CatalogueTab refreshKey={refreshKey} onChange={bump} />}
            {tab === 'stocks' && <StocksTab refreshKey={refreshKey} />}
            {tab === 'payments' && <PaymentsTab refreshKey={refreshKey} />}
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-perks">
          <div className="footer-perk">
            <strong>Disponibilité immédiate</strong>
            <span className="muted">Quantités mises à jour à chaque commande</span>
          </div>
          <div className="footer-perk">
            <strong>Suivi par client</strong>
            <span className="muted">Retrouvez vos commandes par nom saisi</span>
          </div>
          <div className="footer-perk">
            <strong>Matériel &amp; Périphériques</strong>
            <span className="muted">Claviers, souris, audio, GPU, écrans et tapis</span>
          </div>
        </div>

        <div className="footer-info-grid">
          <div className="footer-box">
            <strong>Boutique &amp; Horaires</strong>
            <p className="muted footer-line">Agadir, Quartier Dakhla — Av. Hassan II</p>
            <p className="muted footer-line">Lun – Sam : 9h00 – 21h00</p>
          </div>

          <div className="footer-box">
            <strong>Contact</strong>
            <p className="muted footer-line">Tél : +212 528 00 49 12</p>
            <p className="muted footer-line">Email : gamingStore@gmail.com</p>
            <button
              type="button"
              className="link-btn footer-contact-btn"
              onClick={() => {
                setContactSent(false)
                setContactOpen(true)
              }}
            >
              Contactez-nous
            </button>
          </div>

          <div className="footer-box">
            <strong>Paiement</strong>
            <p className="muted footer-line">Cartes bancaires acceptées</p>
            <div className="card-badges" aria-label="Moyens de paiement acceptés">
              <span className="pay-badge visa">VISA</span>
              <span className="pay-badge mastercard">
                <span className="mc-circles" aria-hidden="true">
                  <span className="mc-red" />
                  <span className="mc-amber" />
                </span>
                Mastercard
              </span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span className="muted">Store — Composants PC &amp; Périphériques Gaming</span>
          <span className="muted">Agadir · Lun–Sam 9h–21h</span>
        </div>
      </footer>

      {contactOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
          onClick={() => setContactOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 id="contact-modal-title">Contactez-nous</h2>
                <p className="muted footer-line">
                  Agadir · Lun – Sam 9h00 – 21h00 · +212 528 00 49 12 · gamingStore@gmail.com
                </p>
              </div>
              <button
                type="button"
                className="ghost"
                onClick={() => setContactOpen(false)}
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>

            {contactSent ? (
              <div className="msg ok">
                Message envoyé à gamingStore@gmail.com. Notre équipe vous répondra dès que possible.
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="contact-form">
                <label>
                  Votre nom
                  <input
                    type="text"
                    placeholder="Enter your name"
                    value={contactForm.name}
                    onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                    required
                  />
                </label>
                <label>
                  Adresse e-mail
                  <input
                    type="email"
                    placeholder="nom@exemple.com"
                    value={contactForm.email}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    required
                  />
                </label>
                <label>
                  Message
                  <textarea
                    rows="3"
                    placeholder="Votre question sur un composant, une commande ou le stock…"
                    value={contactForm.message}
                    onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                    required
                  />
                </label>
                <div className="modal-actions">
                  <button type="button" className="ghost" onClick={() => setContactOpen(false)}>
                    Fermer
                  </button>
                  <button type="submit">Envoyer</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}