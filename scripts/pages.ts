import { HOME_TITLE, pageTitle, type Cloud } from '../src/cloud.ts'

const HOME_DESCRIPTION =
  'Community reports about Claude AI and Claude Code: bugs, usage limits, quality drops, experiments and wins. Every report has sources and votes from GitHub users.'

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const jsonLd = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`
const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10)

export const cloudUrl = (site: string, slug: string) => `${site}clouds/${slug}/`
const describe = (cloud: Cloud) =>
  cloud.description ?? `A report about Claude AI with ${cloud.sources.length} source${cloud.sources.length > 1 ? 's' : ''}: ${cloud.sources[0].title}.`

function tags(site: string, page: { title: string; description: string; url: string; type: string }) {
  const image = `${site}og.jpg`
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${escape(content)}" />`
  return [
    `<title>${escape(page.title)}</title>`,
    meta('name', 'description', page.description),
    `<link rel="canonical" href="${page.url}" />`,
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    meta('property', 'og:site_name', 'claudereport'),
    meta('property', 'og:type', page.type),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', page.url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', 'A blocky orange creature floating in space, surrounded by report bubbles'),
    meta('name', 'twitter:card', 'summary_large_image'),
  ]
}

/** Every report as a plain link, for search engines and screen readers. */
const allClouds = (site: string, clouds: Cloud[]) =>
  `<nav class="sr-only" aria-label="All reports"><ul>${clouds
    .map((cloud) => `<li><a tabindex="-1" href="${cloudUrl(new URL(site).pathname, cloud.slug)}">${escape(cloud.title)}</a></li>`)
    .join('')}</ul></nav>`

const fill = (template: string, head: string[], body: string, after: string) =>
  template
    .replace('<!--head-->', () => head.join('\n    '))
    .replace('<!--content-->', () => body)
    .replace('<!--all-clouds-->', () => after)

export const homePage = (template: string, site: string, clouds: Cloud[]) =>
  fill(
    template,
    [
      ...tags(site, { title: HOME_TITLE, description: HOME_DESCRIPTION, url: site, type: 'website' }),
      jsonLd({ '@type': 'WebSite', name: 'claudereport', url: site, description: HOME_DESCRIPTION }),
      jsonLd({
        '@type': 'ItemList',
        itemListElement: clouds.map((cloud, i) => ({ '@type': 'ListItem', position: i + 1, name: cloud.title, url: cloudUrl(site, cloud.slug) })),
      }),
    ],
    `<article class="static"><h1>claudereport</h1><p>${escape(HOME_DESCRIPTION)}</p></article>`,
    allClouds(site, clouds),
  )

export function cloudPage(template: string, site: string, clouds: Cloud[], cloud: Cloud) {
  const url = cloudUrl(site, cloud.slug)
  const description = describe(cloud)
  const reporter = cloud.reporter && `https://github.com/${cloud.reporter}`
  return fill(
    template,
    [
      ...tags(site, { title: pageTitle(cloud), description, url, type: 'article' }),
      jsonLd({
        '@type': 'Article',
        headline: cloud.title,
        description,
        url,
        image: `${site}og.jpg`,
        about: { '@type': 'SoftwareApplication', name: 'Claude', applicationCategory: 'AI assistant' },
        citation: cloud.sources.map((source) => ({ '@type': 'CreativeWork', name: source.title, url: source.url })),
        ...(cloud.tags && { keywords: cloud.tags.join(', ') }),
        ...(cloud.added && { datePublished: day(cloud.added) }),
        ...(reporter && { author: { '@type': 'Person', name: cloud.reporter, url: reporter } }),
      }),
    ],
    `<article class="static"><h1>${escape(cloud.title)}</h1><p>${escape(description)}</p>${cloud.tags ? `<p>Tags: ${escape(cloud.tags.join(', '))}</p>` : ''}<h2>Sources</h2><ul>${cloud.sources
      .map((source) => `<li><a href="${escape(source.url)}" rel="nofollow ugc">${escape(source.title)}</a></li>`)
      .join('')}</ul>${reporter ? `<p>Reported by <a href="${reporter}">${cloud.reporter}</a></p>` : ''}</article>`,
    allClouds(site, clouds),
  )
}

export const sitemap = (site: string, clouds: Cloud[]) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `<url><loc>${site}</loc></url>`,
    ...clouds.map(({ slug, added }) => `<url><loc>${cloudUrl(site, slug)}</loc>${added ? `<lastmod>${day(added)}</lastmod>` : ''}</url>`),
    '</urlset>',
    '',
  ].join('\n')
