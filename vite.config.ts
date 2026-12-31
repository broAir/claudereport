import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { loadSite } from './scripts/clouds.ts'
import { aboutPage, cloudPage, homePage, sitemap, tagPage } from './scripts/pages.ts'
import { allTags, tagSlug } from './src/tags.ts'

// Full public address with the final slash; search engines need it in every page.
const SITE_URL = process.env.SITE_URL || 'https://broair.github.io/claudereport/'

/** Serves the clouds to the app as `virtual:clouds`, and writes a page for each one and for each tag. */
function clouds(): Plugin {
  const id = '\0virtual:clouds'
  const site = loadSite(import.meta.dirname)
  const slugs = JSON.stringify(site.map((cloud) => cloud.slug))
  return {
    name: 'clouds',
    resolveId: (source) => (source === 'virtual:clouds' ? id : undefined),
    load: (source) => (source === id ? `export default ${JSON.stringify(site)}` : undefined),
    transformIndexHtml: {
      order: 'post',
      // The build fills in every page below; the dev server only has this one.
      handler: (html, { server }) => (server ? homePage(html, SITE_URL, site) : html),
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') throw new Error('index.html is missing from the build')
        const template = String(index.source)
        index.source = homePage(template, SITE_URL, site)
        this.emitFile({ type: 'asset', fileName: 'about/index.html', source: aboutPage(template, SITE_URL, site) })
        for (const cloud of site) {
          this.emitFile({ type: 'asset', fileName: `clouds/${cloud.slug}/index.html`, source: cloudPage(template, SITE_URL, site, cloud) })
        }
        for (const tag of allTags(site)) {
          this.emitFile({ type: 'asset', fileName: `tags/${tagSlug(tag)}/index.html`, source: tagPage(template, SITE_URL, site, tag) })
        }
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(SITE_URL, site) })
        this.emitFile({ type: 'asset', fileName: 'clouds.json', source: slugs })
        // How to add a report, at the address agents look for.
        this.emitFile({ type: 'asset', fileName: 'llms.txt', source: readFileSync(join(import.meta.dirname, 'AGENTS.md'), 'utf8') })
      },
    },
    configureServer(server) {
      server.middlewares.use('/clouds.json', (_req, res) => {
        res.setHeader('content-type', 'application/json')
        res.end(slugs)
      })
    },
  }
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? new URL(SITE_URL).pathname : '/',
  plugins: [react(), tailwindcss(), clouds()],
}))
