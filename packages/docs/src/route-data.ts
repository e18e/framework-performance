import {
  defineRouteMiddleware,
  type StarlightRouteData,
} from '@astrojs/starlight/route-data'

const DEFAULT_OG_IMAGE = '/og/index.png'

type Head = StarlightRouteData['head']

/** Replaces an existing `<meta>` tag with the same key, or appends a new one. */
function setMeta(
  head: Head,
  key: 'name' | 'property',
  value: string,
  content: string,
) {
  const existing = head.find(
    ({ tag, attrs }) => tag === 'meta' && attrs?.[key] === value,
  )
  if (existing) existing.attrs = { ...existing.attrs, content }
  else head.push({ tag: 'meta', attrs: { [key]: value, content } })
}

/** Adds social preview tags (Open Graph and Twitter) to every docs page. */
export const onRequest = defineRouteMiddleware((context) => {
  const { entry, head, siteTitle } = context.locals.starlightRoute
  // `entry.data` is untyped because of the annotation on the docs collection.
  const { title, ogImage = DEFAULT_OG_IMAGE } = entry.data as {
    title: string
    ogImage?: string
  }

  // Starlight gives the root index.mdx an empty id.
  const isHome = entry.id === ''

  // Starlight renders the home page as "Framework Performance | Framework Performance".
  const titleTag = head.find(({ tag }) => tag === 'title')
  if (titleTag && isHome) titleTag.content = siteTitle
  const socialTitle = titleTag?.content ?? title

  const description = head.find(
    ({ tag, attrs }) => tag === 'meta' && attrs?.name === 'description',
  )?.attrs?.content
  const image = new URL(ogImage, context.site ?? context.url).href

  setMeta(head, 'property', 'og:title', socialTitle)
  if (isHome) setMeta(head, 'property', 'og:type', 'website')
  setMeta(head, 'property', 'og:image', image)
  setMeta(head, 'property', 'og:image:width', '1200')
  setMeta(head, 'property', 'og:image:height', '630')
  setMeta(head, 'name', 'twitter:title', socialTitle)
  if (typeof description === 'string') {
    setMeta(head, 'name', 'twitter:description', description)
  }
  setMeta(head, 'name', 'twitter:image', image)
})
