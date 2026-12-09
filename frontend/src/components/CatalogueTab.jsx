import { useEffect, useState } from 'react'
import { api, euro } from '../api.js'

export default function CatalogueTab({ refreshKey, onChange }) {
  const [articles, setArticles] = useState([])
  const [stocks, setStocks] = useState({})
  const [form, setForm] = useState({ nom: '', prix: '', description: '', quantity: '0' })
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState(null)

  const load = async () => {
    const [articlesResult, stocksResult] = await Promise.allSettled([api.articles(), api.stocks()])
    if (articlesResult.status === 'fulfilled') {
      setArticles(articlesResult.value)
    } else {
      setArticles([])
      setMessage({ type: 'error', text: articlesResult.reason.message })
    }
    if (stocksResult.status === 'fulfilled') {
      setStocks(stocksResult.value || {})
    } else {
      setStocks({})
      setMessage({ type: 'error', text: `Stocks indisponibles : ${stocksResult.reason.message}` })
    }
  }

  useEffect(() => {
    load()
  }, [refreshKey])

  const submit = async (e) => {
    e.preventDefault()
    setMessage(null)
    let createdArticle = null
    try {
      const a = await api.createArticle({
        nom: form.nom,
        prix: Number(form.prix),
        description: form.description || null,
      })
      createdArticle = a
      await api.updateStock(a.id, { quantity: Number(form.quantity), product_name: a.nom })
      setMessage({ type: 'ok', text: `Article « ${a.nom} » créé avec son stock initial (${form.quantity}).` })
      setForm({ nom: '', prix: '', description: '', quantity: '0' })
      onChange()
    } catch (err) {
      setMessage({ type: 'error', text: createdArticle ? `Article créé (id ${createdArticle.id}), mais initialisation du stock impossible : ${err.message}` : err.message })
      if (createdArticle) onChange()
    }
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    setMessage(null)
    try {
      await api.updateArticle(editing.id, {
        nom: editing.nom,
        prix: Number(editing.prix),
        description: editing.description || null,
      })
      setEditing(null)
      setMessage({ type: 'ok', text: 'Article modifié.' })
      onChange()
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  const remove = async (id) => {
    setMessage(null)
    try {
      await api.deleteArticle(id)
      onChange()
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  return (
    <div className="grid-2">
      <section className="card">
        <h2>Nouvel article</h2>
        <form onSubmit={submit}>
          <label>
            Nom
            <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required maxLength={120} />
          </label>
          <label>
            Prix (€)
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={form.prix}
              onChange={(e) => setForm({ ...form, prix: e.target.value })}
              required
            />
          </label>
          <label>
            Description
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
          </label>
          <label>
            Quantité
            <input type="number" min="0" step="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
          </label>
          <button type="submit">Ajouter au catalogue</button>
        </form>
        {message && <p className={`msg ${message.type}`}>{message.text}</p>}
        {/* <p className="hint">
          Un article créé ici n'a pas encore de ligne dans le service Stocks (il n'existe pas de route pour en créer) :
          une commande qui le contient sera refusée avec « inconnu du service Stocks ».
        </p> */}
      </section>

      <section className="card">
        <h2>Articles</h2>
        {articles.length === 0 ? (
          <p className="muted">Aucun article.</p>
        ) : (
          <table className="catalogue-table">
            <thead>
              <tr>
                <th>Id</th>
                <th>Nom</th>
                <th>Prix</th>
                <th>Quantité</th>
                <th>Description</th>
                <th className="actions-heading">Actions</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((a) => {
                const quantity = stocks[a.id] ?? null
                const quantityClass = quantity === null ? 'stock-quantity' : quantity === 0 ? 'stock-quantity empty' : quantity <= 5 ? 'stock-quantity low' : 'stock-quantity'
                return (
                <tr key={a.id}>
                  <td data-label="Id">{a.id}</td>
                  {editing?.id === a.id ? (
                    <>
                      <td data-label="Nom"><input aria-label="Nom" value={editing.nom} onChange={(e) => setEditing({ ...editing, nom: e.target.value })} required /></td>
                      <td data-label="Prix"><input aria-label="Prix" type="number" min="0.01" step="0.01" value={editing.prix} onChange={(e) => setEditing({ ...editing, prix: e.target.value })} required /></td>
                    </>
                  ) : (
                    <>
                      <td data-label="Nom">{a.nom}</td>
                      <td data-label="Prix" className="numeric-cell">{euro(a.prix)}</td>
                    </>
                  )}
                  <td data-label="Quantité" className="numeric-cell">
                    <span className={quantityClass}>{quantity ?? '—'}</span>
                    {quantity === 0 && <small className="stock-hint empty">Rupture</small>}
                    {quantity > 0 && quantity <= 5 && <small className="stock-hint low">Stock faible</small>}
                  </td>
                  <td data-label="Description">
                    {editing?.id === a.id
                      ? <input aria-label="Description" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                      : a.description || <span className="muted">—</span>}
                  </td>
                  <td data-label="Actions">
                    <div className="payment-actions">
                      {editing?.id === a.id ? (
                        <form className="row-actions catalogue-edit-actions" onSubmit={saveEdit}>
                          <button type="submit">Enregistrer</button>
                          <button type="button" className="ghost" onClick={() => setEditing(null)}>Annuler</button>
                        </form>
                      ) : <button className="ghost" onClick={() => setEditing({ ...a, prix: String(a.prix), description: a.description || '' })}>Modifier</button>}
                      <button className="danger" onClick={() => remove(a.id)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
