import { useEffect, useState } from 'react'
import { api, euro } from '../api.js'

export default function CatalogueTab({ refreshKey, onChange }) {
  const [articles, setArticles] = useState([])
  const [form, setForm] = useState({ nom: '', prix: '', description: '' })
  const [message, setMessage] = useState(null)

  const load = () =>
    api
      .articles()
      .then(setArticles)
      .catch((e) => {
        setArticles([])
        setMessage({ type: 'error', text: e.message })
      })

  useEffect(() => {
    load()
  }, [refreshKey])

  const submit = async (e) => {
    e.preventDefault()
    setMessage(null)
    try {
      const a = await api.createArticle({
        nom: form.nom,
        prix: Number(form.prix),
        description: form.description || null,
      })
      setMessage({ type: 'ok', text: `Article « ${a.nom} » créé (id ${a.id}).` })
      setForm({ nom: '', prix: '', description: '' })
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
          <table>
            <thead>
              <tr>
                <th>Id</th>
                <th>Nom</th>
                <th>Prix</th>
                <th>Description</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {articles.map((a) => (
                <tr key={a.id}>
                  <td>{a.id}</td>
                  <td>{a.nom}</td>
                  <td>{euro(a.prix)}</td>
                  <td>{a.description || <span className="muted">—</span>}</td>
                  <td>
                    <button className="danger" onClick={() => remove(a.id)}>
                      Supprimer
                    </button>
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
