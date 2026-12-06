# Interface React de test

Petite interface (React + Vite) pour tester les trois services depuis le navigateur :

- **Commandes** : créer une commande (liste d'articles du Catalogue, stock affiché), lister, filtrer, annuler.
- **Catalogue** : voir, ajouter, supprimer des articles.
- **Stocks** : voir les quantités et leur état (OK / faible / rupture).
- **Pastilles en haut** : verte si `GET /health` du service répond, rouge sinon (arrêtez un conteneur pour le voir).

## Lancement

1. Démarrer les services (dossier du dépôt) :

   ```powershell
   docker compose up -d
   ```

2. Installer Node.js LTS (https://nodejs.org) si `node -v` ne répond pas, puis :

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

3. Ouvrir http://localhost:5173

## Comment ça marche

Le navigateur appelle `/api/catalogue`, `/api/commandes` et `/api/stocks` sur le serveur Vite, qui relaie vers
`localhost:8001`, `8002` et `8003` (voir `vite.config.js`). Les services n'ont donc pas besoin d'activer CORS.
Ce proxy ne fonctionne que pour `npm run dev`.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `vite.config.js` | Proxy vers les trois services |
| `src/api.js` | Tous les appels HTTP, erreurs FastAPI (`detail`) converties en texte |
| `src/App.jsx` | Onglets |
| `src/components/StatusBar.jsx` | Pastilles `/health` |
| `src/components/OrdersTab.jsx` | Formulaire de commande, liste, annulation |
| `src/components/CatalogueTab.jsx` | Articles |
| `src/components/StocksTab.jsx` | Quantités |
