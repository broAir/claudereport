import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { loadSite } from './scripts/clouds.ts'

/** Serves the clouds to the app as `virtual:clouds`, and their names to the vote API as clouds.json. */
function clouds(): Plugin {
  const id = '\0virtual:clouds'
  const root = import.meta.dirname
  const slugs = () => JSON.stringify(loadSite(root).map((cloud) => cloud.slug))
  return {
    name: 'clouds',
    resolveId: (source) => (source === 'virtual:clouds' ? id : undefined),
    load: (source) => (source === id ? `export default ${JSON.stringify(loadSite(root))}` : undefined),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'clouds.json', source: slugs() })
    },
    configureServer(server) {
      server.middlewares.use('/clouds.json', (_req, res) => {
        res.setHeader('content-type', 'application/json')
        res.end(slugs())
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), clouds()],
})
