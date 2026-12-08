const API_URL = import.meta.env.VITE_STRAPI_URL || 'http://localhost:1337'

export const defaultSiteSettings = {
  siteName: 'Markenses',
  tagline: 'Compras y ventas',
  location: 'San Marcos, Guatemala',
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || '50258998797',
  seoTitle: 'Markenses | Compras y ventas',
  seoDescription: 'Casas, terrenos, vehiculos y articulos seleccionados en Guatemala.',
  seoKeywords: 'casas, terrenos, lotes, vehiculos, compra y venta, San Marcos, Guatemala',
  siteUrl: '',
  googleSiteVerification: '',
  allowSearchIndexing: true,
  logo: null,
  favicon: '/favicon.svg',
  socialImage: null,
}

const imageUrl = (image) => {
  const url = image?.url || image?.formats?.large?.url
  if (!url) return null
  return url.startsWith('http') ? url : `${API_URL}${url}`
}

const normalize = (item) => {
  const data = item.attributes || item
  const managedImages = (data.images?.data || data.images || []).map(imageUrl).filter(Boolean)
  return {
    ...data,
    id: item.documentId || item.id,
    price: Number(data.price),
    area: Number(data.area),
    status: data.availability || data.status,
    amenities: Array.isArray(data.amenities) ? data.amenities : [],
    specifications: Array.isArray(data.specifications) ? data.specifications : [],
    images: managedImages.length ? managedImages : (data.externalImages || []),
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
    const response = await fetch(`${API_URL}/api/site-setting?populate=logo,favicon,socialImage`)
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
