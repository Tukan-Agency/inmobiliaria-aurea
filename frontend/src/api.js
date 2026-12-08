import { demoProperties } from './data'

const API_URL = import.meta.env.VITE_STRAPI_URL || 'http://localhost:1337'

const imageUrl = (image) => {
  const url = image?.url || image?.formats?.large?.url
  if (!url) return null
  return url.startsWith('http') ? url : `${API_URL}${url}`
}

const normalize = (item) => {
  const data = item.attributes || item
  return {
    ...data,
    id: item.documentId || item.id,
    price: Number(data.price),
    area: Number(data.area),
    amenities: Array.isArray(data.amenities) ? data.amenities : [],
    images: (data.images?.data || data.images || []).map(imageUrl).filter(Boolean),
  }
}

export async function getProperties() {
  try {
    const response = await fetch(`${API_URL}/api/properties?populate=images&sort=featured:desc,createdAt:desc`)
    if (!response.ok) throw new Error('Strapi no disponible')
    const payload = await response.json()
    return payload.data?.length ? payload.data.map(normalize) : demoProperties
  } catch {
    return demoProperties
  }
}
