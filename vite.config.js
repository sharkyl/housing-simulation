import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Rewrite bare /game to /game/index.html in dev server so both /game and /game/ work identically to Netlify Pretty URLs
const gameFolderDevPlugin = () => ({
  name: 'game-folder-dev-rewrite',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url) {
        const cleanPath = req.url.split('?')[0]
        if (cleanPath === '/game' || cleanPath === '/game/') {
          const qs = req.url.includes('?') ? '?' + req.url.split('?')[1] : ''
          req.url = '/game/index.html' + qs
        }
      }
      next()
    })
  },
})

export default defineConfig({
  plugins: [react(), gameFolderDevPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        game: path.resolve(__dirname, 'game/index.html'),
      },
    },
  },
})
