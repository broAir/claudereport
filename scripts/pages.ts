import { ABOUT, ABOUT_DESCRIPTION, ABOUT_TITLE, HOME_DESCRIPTION } from '../src/about.ts'
import { HOME_TITLE, pageTitle, type Cloud } from '../src/cloud.ts'
import { allTags, tagName, tagSlug, tagTitle } from '../src/tags.ts'

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const jsonLd = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`
const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10)

export const cloudUrl = (site: string, slug: string) => `${site}clouds/${slug}/`
export const tagUrl = (site: string, tag: string) => `${site}tags/${tagSlug(tag)}/`
const withTag = (clouds: Cloud[], tag: string) => clouds.filter((cloud) => cloud.tags?.includes(tag)).sort((a, b) => b.added - a.added)
const describe = (cloud: Cloud) =>
  cloud.description ?? `A report about Claude AI with ${cloud.sources.length} source${cloud.sources.length > 1 ? 's' : ''}: ${cloud.sources[0].title}.`

function head(site: string, page: { title: string; description: string; url: string; type: string }) {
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

const itemList = (site: string, clouds: Cloud[]) => ({
  '@type': 'ItemList',
  itemListElement: clouds.map((cloud, i) => ({ '@type': 'ListItem', position: i + 1, name: cloud.title, url: cloudUrl(site, cloud.slug) })),
})

/** Every report and tag as a plain link, for search engines and screen readers. */
const allLinks = (site: string, clouds: Cloud[]) =>
  `<nav class="sr-only" aria-label="All reports"><ul><li><a tabindex="-1" href="${new URL(site).pathname}about/">About claudereport</a></li>${clouds
    .map((cloud) => `<li><a tabindex="-1" href="${cloudUrl(new URL(site).pathname, cloud.slug)}">${escape(cloud.title)}</a></li>`)
    .join('')}</ul></nav><nav class="sr-only" aria-label="All tags"><ul>${allTags(clouds)
    .map((tag) => `<li><a tabindex="-1" href="${tagUrl(new URL(site).pathname, tag)}">${escape(tag)}</a></li>`)
    .join('')}</ul></nav>`

const fill = (template: string, inHead: string[], body: string, after: string) =>
  template
    .replace('<!--head-->', () => inHead.join('\n    '))
    .replace('<!--content-->', () => body)
    .replace('<!--all-clouds-->', () => after)

export const homePage = (template: string, site: string, clouds: Cloud[]) =>
  fill(
    template,
    [
      ...head(site, { title: HOME_TITLE, description: HOME_DESCRIPTION, url: site, type: 'website' }),
      jsonLd({ '@type': 'WebSite', name: 'claudereport', url: site, description: HOME_DESCRIPTION }),
      jsonLd(itemList(site, clouds)),
    ],
    `<article class="static"><h1>claudereport</h1><p>${escape(HOME_DESCRIPTION)}</p></article>`,
    allLinks(site, clouds),
  )

export function aboutPage(template: string, site: string, clouds: Cloud[]) {
  const url = `${site}about/`
  const [first, ...rest] = ABOUT.map(({ heading, text, link }) => {
    const href = link && ('cloud' in link ? cloudUrl(new URL(site).pathname, link.cloud) : link.url)
    return { heading: escape(heading), body: `<p>${escape(text)}</p>${link ? `<p><a href="${href}">${escape(link.label)}</a></p>` : ''}` }
  })
  return fill(
    template,
    [
      ...head(site, { title: ABOUT_TITLE, description: ABOUT_DESCRIPTION, url, type: 'website' }),
      jsonLd({ '@type': 'AboutPage', name: ABOUT_TITLE, url, description: ABOUT_DESCRIPTION }),
    ],
    `<article class="static"><h1>${first.heading}</h1>${first.body}${rest.map(({ heading, body }) => `<h2>${heading}</h2>${body}`).join('')}</article>`,
    allLinks(site, clouds),
  )
}

export function cloudPage(template: string, site: string, clouds: Cloud[], cloud: Cloud) {
  const url = cloudUrl(site, cloud.slug)
  const description = describe(cloud)
  const reporter = cloud.reporter && `https://github.com/${cloud.reporter}`
  return fill(
    template,
    [
      ...head(site, { title: pageTitle(cloud), description, url, type: 'article' }),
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
    `<article class="static"><h1>${escape(cloud.title)}</h1><p>${escape(description)}</p>${cloud.tags ? `<p>Tags: ${cloud.tags.map((tag) => `<a href="${tagUrl(new URL(site).pathname, tag)}">${escape(tag)}</a>`).join(', ')}</p>` : ''}<h2>Sources</h2><ul>${cloud.sources
      .map((source) => `<li><a href="${escape(source.url)}" rel="nofollow ugc">${escape(source.title)}</a></li>`)
      .join('')}</ul>${reporter ? `<p>Reported by <a href="${reporter}">${cloud.reporter}</a></p>` : ''}</article>`,
    allLinks(site, clouds),
  )
}

export function tagPage(template: string, site: string, clouds: Cloud[], tag: string) {
  const url = tagUrl(site, tag)
  const tagged = withTag(clouds, tag)
  const description = `Community reports about Claude AI tagged ${tag}, with sources and votes: ${tagged.slice(0, 3).map((cloud) => cloud.title).join(', ')}.`
  return fill(
    template,
    [
      ...head(site, { title: tagTitle(tag), description, url, type: 'website' }),
      jsonLd({ '@type': 'CollectionPage', name: tagTitle(tag), url, description, mainEntity: itemList(site, tagged) }),
    ],
    `<article class="static"><h1>Claude ${escape(tagName(tag))}: community reports</h1>${tagged
      .map((cloud) => `<h2><a href="${cloudUrl(new URL(site).pathname, cloud.slug)}">${escape(cloud.title)}</a></h2><p>${escape(describe(cloud))}</p>`)
      .join('')}</article>`,
    allLinks(site, clouds),
  )
}

const entry = (url: string, added: number) => `<url><loc>${url}</loc>${added ? `<lastmod>${day(added)}</lastmod>` : ''}</url>`

export const sitemap = (site: string, clouds: Cloud[]) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `<url><loc>${site}</loc></url>`,
    `<url><loc>${site}about/</loc></url>`,
    ...clouds.map(({ slug, added }) => entry(cloudUrl(site, slug), added)),
    ...allTags(clouds).map((tag) => entry(tagUrl(site, tag), withTag(clouds, tag)[0].added)),
    '</urlset>',
    '',
  ].join('\n')
