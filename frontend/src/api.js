const API_URL = import.meta.env.VITE_STRAPI_URL || 'http://localhost:1337'

// Portada generada por Strapi (1200x630) para compartir en redes
export const shareImageUrl = (slug) => `${API_URL.replace(/\/$/, '')}/api/seo/og-image${slug ? `/${encodeURIComponent(slug)}` : ''}.jpg`

export const DEFAULT_CURRENCIES = [
  { name: 'Quetzales', symbol: 'Q', code: 'GTQ' },
  { name: 'Dólares', symbol: '$', code: 'USD' },
]

const amountFormat = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 2 })

// Precio listo para mostrar: { amount: 'Q50,000', note: 'por cuerda', text: 'Q50,000 por cuerda', currency }
export function formatPrice(property, currencies = DEFAULT_CURRENCIES) {
  const value = Number(property?.price)
  if (property?.showPrice === false || !(value > 0)) return null
  const list = currencies?.length ? currencies : DEFAULT_CURRENCIES
  const code = String(property.currency || list[0].code).toUpperCase()
  const currency = list.find((item) => item.code === code) || DEFAULT_CURRENCIES.find((item) => item.code === code) || { name: code, symbol: code, code }
  const amount = `${currency.symbol}${amountFormat.format(value)}`
  const note = String(property.priceNote || '').trim()
  return { amount, note, text: note ? `${amount} ${note}` : amount, currency }
}

const normalizeCurrencies = (items) => {
  const list = (Array.isArray(items) ? items : [])
    .map((item) => ({ name: String(item?.name || '').trim(), symbol: String(item?.symbol || '').trim(), code: String(item?.code || '').trim().toUpperCase() }))
    .filter((item) => item.code && item.symbol)
  return list.length ? list : DEFAULT_CURRENCIES
}

export const defaultSiteSettings = {
  currencies: DEFAULT_CURRENCIES,
  siteName: 'Markenses',
  tagline: 'Compras y ventas',
  location: 'San Marcos, Guatemala',
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || '50258998797',
  seoTitle: 'Markenses | Compras y ventas',
  seoDescription: 'Casas, terrenos, vehiculos y articulos seleccionados en Guatemala.',
  seoKeywords: 'casas, terrenos, lotes, vehiculos, compra y venta, San Marcos, Guatemala',
  siteUrl: '',
  googleSiteVerification: '',
  bingSiteVerification: '',
  googleAnalyticsId: '',
  allowSearchIndexing: true,
  businessAddress: '',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  logo: null,
  favicon: '/favicon.svg',
  socialImage: null,
}

// Texto plano desde Markdown (para meta descripciones y datos estructurados)
export const plainText = (markdown, max = 160) => {
  const text = String(markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : text
}

const absoluteUrl = (url) => (url ? (url.startsWith('http') ? url : `${API_URL}${url}`) : null)
// Versión reducida que Strapi genera al subir (para tarjetas y miniaturas)
const thumbUrl = (image) => absoluteUrl(image?.formats?.medium?.url || image?.formats?.small?.url || image?.url)

const imageUrl = (image) => {
  const url = image?.url || image?.formats?.large?.url
  if (!url) return null
  return url.startsWith('http') ? url : `${API_URL}${url}`
}

const isVideoMedia = (media) => /^video\//.test(media?.mime || '') || /\.(mp4|m4v|mov|webm|ogv)(\?|$)/i.test(media?.url || '')

// Galería mixta: fotos y videos en el orden de Strapi
const mediaItem = (media) => isVideoMedia(media)
  ? { type: 'video', src: absoluteUrl(media.url), mime: media.mime || 'video/mp4' }
  : { type: 'image', src: imageUrl(media), thumb: thumbUrl(media) || imageUrl(media) }

const normalize = (item) => {
  const data = item.attributes || item
  const mediaItems = data.images?.data || data.images || []
  // "images" son solo fotos (tarjetas, PDF, SEO); "media" incluye videos para la galería
  const imageItems = mediaItems.filter((media) => !isVideoMedia(media))
  const managedImages = imageItems.map(imageUrl).filter(Boolean)
  const managedThumbs = imageItems.map((image) => thumbUrl(image) || imageUrl(image)).filter(Boolean)
  const managedMedia = mediaItems.map(mediaItem).filter((media) => media.src)
  const externalImages = Array.isArray(data.externalImages) ? data.externalImages : []
  return {
    ...data,
    id: item.documentId || item.id,
    price: Number(data.price),
    currency: data.currency ? String(data.currency).toUpperCase() : '',
    priceNote: String(data.priceNote || '').trim(),
    area: Number(data.area),
    status: data.availability || data.status,
    amenities: Array.isArray(data.amenities) ? data.amenities : [],
    specifications: Array.isArray(data.specifications) ? data.specifications : [],
    images: managedImages.length ? managedImages : externalImages,
    thumbs: managedImages.length ? managedThumbs : externalImages,
    media: managedMedia.length ? managedMedia : externalImages.map((src) => ({ type: 'image', src, thumb: src })),
  }
}

export async function getProperties() {
  try {
    const response = await fetch(`${API_URL}/api/properties?populate[images]=true&populate[specifications]=true&sort=featured:desc,createdAt:desc`)
    if (!response.ok) throw new Error('Strapi no disponible')
    const payload = await response.json()
    return payload.data?.map(normalize) || []
  } catch {
    return []
  }
}

export async function getSiteSettings() {
  try {
    const response = await fetch(`${API_URL}/api/site-setting?populate=logo,favicon,socialImage,currencies`)
    if (!response.ok) throw new Error('Configuracion no disponible')
    const payload = await response.json()
    if (!payload.data) return defaultSiteSettings
    const data = payload.data.attributes || payload.data
    return {
      ...defaultSiteSettings,
      ...data,
      logo: imageUrl(data.logo?.data || data.logo),
      favicon: imageUrl(data.favicon?.data || data.favicon) || defaultSiteSettings.favicon,
      socialImage: imageUrl(data.socialImage?.data || data.socialImage),
      currencies: normalizeCurrencies(data.currencies),
    }
  } catch {
    return defaultSiteSettings
  }
}

export async function getPromotion() {
  try {
    const response = await fetch(`${API_URL}/api/promotion?populate=imagen`)
    if (!response.ok) return null
    const payload = await response.json()
    if (!payload.data) return null
    const data = payload.data.attributes || payload.data
    return {
      ...data,
      id: payload.data.documentId || payload.data.id,
      imagen: imageUrl(data.imagen?.data || data.imagen),
    }
  } catch {
    return null
  }
}
