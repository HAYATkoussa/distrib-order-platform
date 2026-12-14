import { useEffect, useRef, useState } from 'react'
import { api, euro } from '../api.js'
import { getPcPartAdvice } from '../aiAdvisor.js'

const DEFAULT_CLIENT_ID = 'client-web'
const DESCRIPTION_LIMIT = 115

const CATEGORIES = [
  { key: 'ALL', label: 'Tous' },
  { key: 'CLAVIER', label: 'Clavier' },
  { key: 'SOURIS', label: 'Souris' },
  { key: 'AUDIO', label: 'Audio' },
  { key: 'GPU', label: 'GPU' },
  { key: 'CPU', label: 'CPU' },
  { key: 'ÉCRAN', label: 'Écran' },
  { key: 'TAPIS', label: 'Tapis' },
]

const PERIPHERAL_ONLY_PATTERNS = [
  /\bsouris\b/i,
  /\bmouse\b/i,
  /\bg502\b/i,
  /\bclavier\b/i,
  /\bkeyboard\b/i,
  /\bk708\b/i,
  /\bcasque\b/i,
  /\bheadset\b/i,
  /\bblackshark\b/i,
  /\btapis\b/i,
  /\bgigantus\b/i,
  /\bchaise\b/i,
  /\bfauteuil\b/i,
  /\bbureau\b/i,
  /\bwebcam\b/i,
  /\bmanette\b/i,
]

const PC_COMPONENT_PATTERNS = [
  /\brtx\b/i,
  /\bgtx\b/i,
  /\bgpu\b/i,
  /\bcarte graphique\b/i,
  /\bgraphique\b/i,
  /\bgddr\d*\b/i,
  /\bvram\b/i,
  /\bventus\b/i,
  /\bcpu\b/i,
  /\bprocesseur\b/i,
  /\bryzen\b/i,
  /\bintel\b/i,
  /\bcore i[3579]\b/i,
  /\bcarte m[eè]re\b/i,
  /\bmotherboard\b/i,
  /\bram\b/i,
  /\bddr[345]\b/i,
  /\bssd\b/i,
  /\bnvme\b/i,
  /\balimentation\b/i,
  /\bpsu\b/i,
  /\bbo[iî]tier\b/i,
  /\bwatercooling\b/i,
  /\brefroidissement\b/i,
]

function isPcComponentItem(item) {
  const name = String(item?.nom || '')
  if (PERIPHERAL_ONLY_PATTERNS.some((rx) => rx.test(name))) {
    return false
  }
  const fullText = `${name} ${item?.description || ''}`
  return PC_COMPONENT_PATTERNS.some((rx) => rx.test(fullText))
}

function renderFormattedAdvice(rawText = '') {
  const lines = String(rawText)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const renderInlineFormatting = (str) => {
    const tokens = str.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    return tokens.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={idx}>{part.slice(1, -1)}</em>
      }
      return <span key={idx}>{part}</span>
    })
  }

  return lines.map((line, index) => {
    const isBullet = line.startsWith('* ') || line.startsWith('- ') || line.startsWith('• ')
    const cleanLine = isBullet ? line.slice(2).trim() : line

    if (isBullet) {
      return (
        <div
          key={index}
          style={{
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-start',
            marginTop: '6px',
            lineHeight: 1.45,
          }}
        >
          <span style={{ color: '#93c5fd', fontWeight: 700 }}>•</span>
          <div style={{ flex: 1 }}>{renderInlineFormatting(cleanLine)}</div>
        </div>
      )
    }

    return (
      <p
        key={index}
        style={{
          margin: index === 0 ? '0 0 6px 0' : '8px 0 4px 0',
          lineHeight: 1.45,
          fontWeight: index === 0 ? 600 : 400,
        }}
      >
        {renderInlineFormatting(cleanLine)}
      </p>
    )
  })
}

function resolveProductMeta(name = '') {
  const lower = String(name).toLowerCase()

  if (lower.includes('gigantus') || lower.includes('tapis')) {
    return { src: encodeURI('/images/images5.jpg'), tag: 'TAPIS' }
  }
  if (
    lower.includes('clavier') ||
    lower.includes('keyboard') ||
    lower.includes('redragon') ||
    lower.includes('k708')
  ) {
    return { src: encodeURI('/images/images (2).jpg'), tag: 'CLAVIER' }
  }
  if (lower.includes('mouse') || lower.includes('souris') || lower.includes('g502')) {
    return { src: encodeURI('/images/images (1).jpg'), tag: 'SOURIS' }
  }
  if (
    lower.includes('casque') ||
    lower.includes('headset') ||
    lower.includes('blackshark') ||
    lower.includes('razer') ||
    lower.includes('audio')
  ) {
    return { src: encodeURI('/images/images.jpg'), tag: 'AUDIO' }
  }
  if (lower.includes('3060')) {
    return { src: encodeURI('/images/3060.jpg'), tag: 'GPU' }
  }
  if (lower.includes('5070')) {
    return { src: encodeURI('/images/5070.jpg'), tag: 'GPU' }
  }
  if (
    lower.includes('rtx') ||
    lower.includes('gtx') ||
    lower.includes('gpu') ||
    lower.includes('graphique') ||
    lower.includes('gddr') ||
    lower.includes('ventus')
  ) {
    return { src: encodeURI('/images/images (4).jpg'), tag: 'GPU' }
  }
  if (lower.includes('14600') || lower.includes('i5-14600kf')) {
    return { src: encodeURI('/images/Intel Core i5-14600KF.jpg'), tag: 'CPU' }
  }
  if (lower.includes('7600x') || lower.includes('ryzen 5 7600x')) {
    return { src: encodeURI('/images/AMD Ryzen 5 7600X.png'), tag: 'CPU' }
  }
  if (
    lower.includes('cpu') ||
    lower.includes('processeur') ||
    lower.includes('ryzen') ||
    lower.includes('intel')
  ) {
    return { src: null, tag: 'CPU' }
  }
  if (
    lower.includes('écran') ||
    lower.includes('ecran') ||
    lower.includes('moniteur') ||
    lower.includes('monitor') ||
    lower.includes('hz') ||
    lower.includes('27"') ||
    lower.includes('aoc')
  ) {
    return { src: encodeURI('/images/images (3).jpg'), tag: 'ÉCRAN' }
  }

  return { src: null, tag: 'MATÉRIEL' }
}

function ProductVisual({ name = '', tag }) {
  const { src } = resolveProductMeta(name)
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [src])

  return (
    <div className="product-thumb thumb-card">
      <span className="thumb-tag">{tag}</span>
      {src && !imgFailed ? (
        <img
          src={src}
          alt={name}
          className="product-img"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="thumb-fallback">
          <span>{tag}</span>
        </div>
      )}
    </div>
  )
}

export default function ClientTab({ refreshKey, onChange }) {
  const [articles, setArticles] = useState([])
  const [stocks, setStocks] = useState({})
  const [customerOrders, setCustomerOrders] = useState([])
  const [clientId, setClientId] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [selectedId, setSelectedId] = useState(null)
  const [expandedIds, setExpandedIds] = useState({})
  const [addedId, setAddedId] = useState(null)
  const [cart, setCart] = useState([]) // [{ product_id, nom, prix, quantity }]
  const [message, setMessage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [aiAdvice, setAiAdvice] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const addedTimerRef = useRef(null)

  const activeClient = clientId.trim() || DEFAULT_CLIENT_ID

  const enrichedCart = cart.map((item) => {
    const matched = articles.find((a) => a.id === item.product_id)
    return {
      ...item,
      description: matched?.description || '',
    }
  })

  const hasEligiblePcPart = enrichedCart.some((item) => isPcComponentItem(item))

  useEffect(() => {
    if (cart.length === 0 || !hasEligiblePcPart) {
      setAiAdvice('')
    }
  }, [cart.length, hasEligiblePcPart])

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      api.articles().catch(() => []),
      api.stocks().catch(() => ({})),
    ]).then(([arts, stks]) => {
      if (!active) return
      const seenNames = new Set()
      const uniqueArts = (Array.isArray(arts) ? arts : []).filter((item) => {
        const key = String(item.nom || '').trim().toLowerCase()
        if (!key) return true
        if (seenNames.has(key)) return false
        seenNames.add(key)
        return true
      })

      setArticles(uniqueArts)
      setStocks(stks || {})
      if (uniqueArts.length > 0 && !uniqueArts.some((a) => a.id === selectedId)) {
        setSelectedId(uniqueArts[0].id)
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [refreshKey])

  useEffect(() => {
    api
      .orders({ customer: activeClient })
      .then((list) => setCustomerOrders(Array.isArray(list) ? list : []))
      .catch(() => setCustomerOrders([]))
  }, [refreshKey, activeClient])

  const filteredArticles = articles.filter((a) => {
    const meta = resolveProductMeta(a.nom)
    if (selectedCategory !== 'ALL' && meta.tag !== selectedCategory) {
      return false
    }
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      String(a.nom || '').toLowerCase().includes(q) ||
      String(a.description || '').toLowerCase().includes(q)
    )
  })

  const toggleReadMore = (e, id) => {
    e.stopPropagation()
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleCartAiAdvice = async () => {
    if (cart.length === 0 || !hasEligiblePcPart) return
    setAiAdvice('')
    setAiLoading(true)

    const cartIds = new Set(cart.map((item) => item.product_id))
    const pcItemsOnly = enrichedCart.filter((item) => isPcComponentItem(item))
    const primaryProduct = pcItemsOnly[0] || enrichedCart[0]

    const cartSummaryText = enrichedCart
      .map(
        (item) =>
          `${item.nom} (x${item.quantity}, ${item.prix} EUR)${
            item.description ? ` - ${item.description}` : ''
          }`,
      )
      .join(' | ')

    const focusProduct = {
      id: primaryProduct.product_id,
      nom:
        enrichedCart.length > 1
          ? `Configuration panier incluant ${primaryProduct.nom}`
          : primaryProduct.nom,
      prix: enrichedCart.reduce((sum, item) => sum + Number(item.prix) * Number(item.quantity), 0),
      description: `Articles du panier : ${cartSummaryText}. Indique ce qu'il faut au minimum pour faire fonctionner ces composants PC (notamment GPU / composants internes) du niveau moyen jusqu'au meilleur niveau (alimentation/PSU, CPU, RAM, carte mère, boîtier, affichage) afin que le client sache s'il a déjà ce qu'il faut, et suggère des articles pertinents du catalogue.`,
    }

    const otherCatalog = articles.filter((a) => !cartIds.has(a.id))

    try {
      const reply = await getPcPartAdvice(focusProduct, otherCatalog, enrichedCart)
      setAiAdvice(reply)
    } catch {
      setAiAdvice("L'assistant IA est temporairement indisponible. Vous pouvez continuer vos achats normalement.")
    } finally {
      setAiLoading(false)
    }
  }

  const addToCart = (article, addQty = 1) => {
    setMessage(null)
    setAiAdvice('')
    const qtyToAdd = Math.max(1, Number(addQty) || 1)
    const available = stocks[article.id]
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === article.id)
      if (existing) {
        const nextQty =
          typeof available === 'number' && available > 0
            ? Math.min(existing.quantity + qtyToAdd, available)
            : existing.quantity + qtyToAdd
        return prev.map((item) =>
          item.product_id === article.id ? { ...item, quantity: nextQty } : item,
        )
      }
      const initialQty =
        typeof available === 'number' && available > 0
          ? Math.min(qtyToAdd, available)
          : qtyToAdd
      return [
        ...prev,
        { product_id: article.id, nom: article.nom, prix: Number(article.prix), quantity: initialQty },
      ]
    })

    setAddedId(article.id)
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current)
    addedTimerRef.current = setTimeout(() => {
      setAddedId((curr) => (curr === article.id ? null : curr))
    }, 900)
  }

  const updateQty = (productId, rawQty) => {
    const qty = Math.max(1, Number(rawQty) || 1)
    setAiAdvice('')
    setCart((prev) =>
      prev.map((item) => (item.product_id === productId ? { ...item, quantity: qty } : item)),
    )
  }

  const removeFromCart = (productId) => {
    setAiAdvice('')
    setCart((prev) => prev.filter((item) => item.product_id !== productId))
  }

  const clearCart = () => {
    setCart([])
    setAiAdvice('')
    setMessage(null)
  }

  const getCartQty = (productId) => {
    const found = cart.find((item) => item.product_id === productId)
    return found ? Number(found.quantity || 0) : 0
  }

  const totalItems = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  const total = cart.reduce((sum, item) => sum + Number(item.prix) * Number(item.quantity), 0)

  const placeOrder = async (e) => {
    e.preventDefault()
    if (cart.length === 0) {
      setMessage({ type: 'error', text: 'Votre panier est vide.' })
      return
    }

    const customerName = clientId.trim()
    if (!customerName) {
      setMessage({ type: 'error', text: 'Veuillez entrer votre nom.' })
      return
    }

    setSubmitting(true)
    setMessage(null)
    try {
      const payload = {
        customer_id: customerName,
        items: cart.map((item) => ({
          product_id: item.product_id,
          quantity: Number(item.quantity),
        })),
      }
      const order = await api.createOrder(payload)
      setMessage({
        type: 'ok',
        text: `Commande #${order.id} pour ${customerName} confirmée (${order.status}) — Total ${euro(order.total)}.`,
      })
      if (order.status !== 'REFUSEE') {
        setCart([])
        setAiAdvice('')
      }
      onChange()
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
      onChange()
    } finally {
      setSubmitting(false)
    }
  }

  const renderStockBadge = (qty) => {
    if (qty === undefined) return <span className="badge EN_ATTENTE nowrap-badge">Stock non défini</span>
    if (qty === 0) return <span className="badge REFUSEE nowrap-badge">Indisponible</span>
    if (qty <= 5) return <span className="badge ANNULEE nowrap-badge">Dernières pièces ({qty})</span>
    return <span className="badge VALIDEE nowrap-badge">Produit en stock ({qty})</span>
  }

  return (
    <div className="store-wrap">
      <div className="store-banner" role="region" aria-label="Informations boutique">
        <span>Stock vérifié en temps réel</span>
        <span>•</span>
        <span>{articles.length} référence{articles.length > 1 ? 's' : ''} disponible{articles.length > 1 ? 's' : ''}</span>
        <span>•</span>
        <span>Suivi instantané par client</span>
      </div>

      <div className="store-layout">
        <div className="store-main">
          <section className="card store-catalog">
            <div className="store-header">
              <h2>Catalogue</h2>
              <input
                type="search"
                className="search-input"
                placeholder="Rechercher un produit…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Rechercher un produit"
              />
            </div>

            <div className="category-pills" role="tablist" aria-label="Filtrer par catégorie">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat.key}
                  className={`pill-btn ${selectedCategory === cat.key ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat.key)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {loading ? (
              <p className="muted">Chargement des articles…</p>
            ) : filteredArticles.length === 0 ? (
              <p className="muted">Aucun article trouvé.</p>
            ) : (
              <div className="product-grid">
                {filteredArticles.map((a) => {
                  const meta = resolveProductMeta(a.nom)
                  const qty = stocks[a.id]
                  const outOfStock = qty === 0
                  const isSelected = selectedId === a.id
                  const inCartQty = getCartQty(a.id)
                  const isJustAdded = addedId === a.id
                  const desc = a.description || ''
                  const isLong = desc.length > DESCRIPTION_LIMIT
                  const isExpanded = !!expandedIds[a.id]

                  return (
                    <article
                      key={a.id}
                      className={`product-card clickable ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedId(a.id)}
                    >
                      <ProductVisual name={a.nom} tag={meta.tag} />

                      <div className="product-top">
                        <span className="product-id">Réf. #{a.id}</span>
                        {renderStockBadge(qty)}
                      </div>

                      <h3 className="product-title">{a.nom}</h3>

                      {inCartQty > 0 && (
                        <span className="in-cart-note">Dans le panier ({inCartQty})</span>
                      )}

                      <div className="product-desc-wrap">
                        {desc ? (
                          <>
                            <p className={`product-desc ${!isExpanded && isLong ? 'clamped' : ''}`}>
                              {desc}
                            </p>
                            {isLong && (
                              <button
                                type="button"
                                className="link-btn"
                                onClick={(e) => toggleReadMore(e, a.id)}
                              >
                                {isExpanded ? 'Réduire' : 'Lire plus'}
                              </button>
                            )}
                          </>
                        ) : (
                          <p className="product-desc">
                            <span className="muted">Article disponible dans le catalogue</span>
                          </p>
                        )}
                      </div>

                      <div className="product-footer">
                        <strong className="product-price">{euro(a.prix)}</strong>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedId(a.id)
                            addToCart(a, 1)
                          }}
                          disabled={outOfStock || submitting}
                        >
                          {isJustAdded ? 'Ajouté ✓' : '+ Ajouter'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <div className="store-sidebar">
          <section className="card">
            <div className="card-head">
              <h2>
                <span className="cart-title-wrap">
                  <svg
                    className="cart-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="20" r="1.5" />
                    <circle cx="18" cy="20" r="1.5" />
                    <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h9.6a2 2 0 0 0 2-1.6L23 7H6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Panier
                </span>
              </h2>
              <div className="cart-head-right">
                <span className="badge">{totalItems} article{totalItems > 1 ? 's' : ''}</span>
                {cart.length > 0 && (
                  <button
                    type="button"
                    className="ghost clear-cart-btn"
                    onClick={clearCart}
                    disabled={submitting}
                  >
                    Vider
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={placeOrder}>
              <label>
                Client name
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  maxLength={64}
                  required
                />
              </label>

              {cart.length === 0 ? (
                <p className="muted">Votre panier est vide.</p>
              ) : (
                <div className="cart-list">
                  {cart.map((item) => (
                    <div key={item.product_id} className="cart-item">
                      <div className="cart-item-info">
                        <strong>{item.nom}</strong>
                        <small className="muted">{euro(item.prix)} / unité</small>
                      </div>
                      <div className="cart-item-controls">
                        <input
                          type="number"
                          min="1"
                          max="1000"
                          value={item.quantity}
                          onChange={(e) => updateQty(item.product_id, e.target.value)}
                          aria-label={`Quantité pour ${item.nom}`}
                          className="qty-input"
                        />
                        <span className="cart-subtotal">
                          {euro(Number(item.prix) * Number(item.quantity))}
                        </span>
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => removeFromCart(item.product_id)}
                          title="Retirer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="cart-summary">
                <span>Total</span>
                <strong>{euro(total)}</strong>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ghost"
                  onClick={handleCartAiAdvice}
                  disabled={cart.length === 0 || !hasEligiblePcPart || aiLoading || submitting}
                  title={
                    cart.length > 0 && !hasEligiblePcPart
                      ? 'Disponible surtout pour les composants PC (ex. GPU)'
                      : 'Vérifier la config requise'
                  }
                >
                  {aiLoading ? 'Analyse IA…' : 'Conseil IA'}
                </button>
                <button type="submit" disabled={submitting || cart.length === 0}>
                  {submitting ? 'Validation en cours…' : 'Passer la commande'}
                </button>
              </div>

              {cart.length > 0 && !hasEligiblePcPart && (
                <p className="muted" style={{ fontSize: '12px', marginTop: '8px', marginBottom: 0 }}>
                  Conseil IA réservé aux composants PC (GPU, etc.), pas aux accessoires seuls.
                </p>
              )}
            </form>

            {aiAdvice && cart.length > 0 && hasEligiblePcPart && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'linear-gradient(145deg, rgba(37, 99, 235, 0.16), rgba(79, 70, 229, 0.12))',
                  border: '1px solid rgba(129, 140, 248, 0.45)',
                  color: '#e2e8f0',
                  fontSize: '13px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '6px',
                    color: '#a5b4fc',
                    fontWeight: 700,
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  <span>Conseil IA • Compatibilité PC</span>
                  <button
                    type="button"
                    className="ghost"
                    style={{ padding: '2px 7px', fontSize: '11px' }}
                    onClick={() => setAiAdvice('')}
                  >
                    Masquer
                  </button>
                </div>
                {renderFormattedAdvice(aiAdvice)}
              </div>
            )}

            {message && <p className={`msg ${message.type}`}>{message.text}</p>}
          </section>

          <section className="card">
            <h2>Mes commandes ({activeClient})</h2>
            {customerOrders.length === 0 ? (
              <p className="muted">Aucune commande passée pour « {activeClient} ».</p>
            ) : (
              <div className="mini-orders">
                {customerOrders.slice(0, 5).map((o) => {
                  const count = Array.isArray(o.items)
                    ? o.items.reduce((acc, it) => acc + Number(it.quantity || 0), 0)
                    : 0
                  return (
                    <div key={o.id} className="mini-order-row">
                      <div>
                        <strong>Commande #{o.id}</strong>
                        <br />
                        <small className="muted">
                          {euro(o.total)}
                          {count > 0 ? ` · ${count} article${count > 1 ? 's' : ''}` : ''}
                        </small>
                      </div>
                      <span className={`badge ${o.status}`}>{o.status}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}