import { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function StocksTab({ refreshKey }) {
  const [articles, setArticles] = useState([])
  const [stocks, setStocks] = useState({})
  const [error, setError] = useState(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    setError(null)
    api.articles().then(setArticles).catch(() => setArticles([]))
    api
      .stocks()
      .then(setStocks)
      .catch((e) => {
        setStocks({})
        setError(e.message)
      })
  }, [refreshKey, tick])

  // On croise les ids du Catalogue avec ceux du service Stocks
  const ids = [...new Set([...articles.map((a) => a.id), ...Object.keys(stocks).map(Number)])].sort((a, b) => a - b)

  const badge = (qty) => {
    if (qty === undefined) return <span className="badge EN_ATTENTE">Pas de ligne de stock</span>
    if (qty === 0) return <span className="badge REFUSEE">Rupture</span>
    if (qty <= 5) return <span className="badge ANNULEE">Faible</span>
    return <span className="badge VALIDEE">OK</span>
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Stocks</h2>
        <button className="ghost" onClick={() => setTick(tick + 1)}>
          ↻ Actualiser
        </button>
      </div>
      {error && <p className="msg error">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>Produit</th>
            <th>Nom (Catalogue)</th>
            <th>Quantité (Stocks)</th>
            <th>État</th>
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const qty = stocks[id]
            const article = articles.find((a) => a.id === id)
            return (
              <tr key={id}>
                <td>{id}</td>
                <td>{article ? article.nom : <span className="muted">absent du Catalogue</span>}</td>
                <td>{qty ?? '—'}</td>
                <td>{badge(qty)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {/* <p className="hint">
        Les quantités viennent de la base <code>db-stocks</code>. Passez une commande dans l'onglet « Commandes » puis
        actualisez : la quantité baisse, et remonte si vous annulez la commande.
      </p> */}
    </section>
  )
}
