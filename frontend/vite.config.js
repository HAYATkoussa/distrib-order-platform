import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le navigateur appelle /api/<service>/... sur le serveur Vite (port 5173),
// qui relaie la requête vers le bon conteneur Docker (ports publiés sur le PC).
// Les services n'ont donc pas besoin d'activer CORS.
const proxy = (target, prefix) => ({
  target,
  changeOrigin: true,
  rewrite: (path) => path.replace(new RegExp(`^${prefix}`), ''),
})

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/catalogue': proxy('http://localhost:8001', '/api/catalogue'),
      '/api/commandes': proxy('http://localhost:8002', '/api/commandes'),
      '/api/stocks': proxy('http://localhost:8003', '/api/stocks'),
    },
  },
})
