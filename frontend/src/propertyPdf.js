import { jsPDF } from 'jspdf'

const lime = [182, 239, 0]
const ink = [13, 15, 13]
const muted = [94, 101, 94]
const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 })

async function loadImage(url, preserveTransparency = false) {
  if (!url) return null
  const response = await fetch(new URL(url, window.location.origin))
  if (!response.ok) throw new Error(`No se pudo cargar ${url}`)
  const bitmap = await createImageBitmap(await response.blob())
  const maxSize = preserveTransparency ? 900 : 1600
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!preserveTransparency) {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL(preserveTransparency ? 'image/png' : 'image/jpeg', 0.84)
}

function addContainedImage(doc, data, x, y, width, height) {
  if (!data) return
  const dimensions = doc.getImageProperties(data)
  const ratio = Math.min(width / dimensions.width, height / dimensions.height)
  const finalWidth = dimensions.width * ratio
  const finalHeight = dimensions.height * ratio
  doc.addImage(data, data.startsWith('data:image/png') ? 'PNG' : 'JPEG', x + (width - finalWidth) / 2, y + (height - finalHeight) / 2, finalWidth, finalHeight, undefined, 'FAST')
}

function addBrand(doc, settings, logo, dark = false) {
  if (logo) addContainedImage(doc, logo, 18, 12, settings.logo ? 52 : 18, 18)
  if (!settings.logo) {
    doc.setTextColor(...(dark ? [255, 255, 255] : ink))
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.text(settings.siteName || 'Markenses', 41, 20)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(settings.tagline || 'Compras y ventas', 41, 25)
  }
}

function addWhatsappButton(doc, url, y, dark = false) {
  doc.setFillColor(...lime)
  doc.roundedRect(18, y, 174, 15, 2, 2, 'F')
  doc.setTextColor(...ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('CONSULTAR POR WHATSAPP', 26, y + 9.5)
  doc.setFontSize(15)
  doc.text('>', 181, y + 10)
  doc.link(18, y, 174, 15, { url })
  if (dark) doc.setTextColor(255, 255, 255)
}

function getSpecifications(property) {
  if (property.specifications?.length) {
    return property.specifications.map((specification) => [specification.label, specification.value])
  }
  return [
    property.area > 0 && ['Superficie', `${Number(property.area).toLocaleString('es-GT')} m2`],
    property.bedrooms > 0 && ['Recamaras', property.bedrooms],
    property.bathrooms > 0 && ['Banos', property.bathrooms],
    property.parkingSpaces > 0 && ['Estacionamientos', property.parkingSpaces],
    property.year > 0 && ['Modelo', property.year],
    property.mileage > 0 && ['Kilometraje', `${Number(property.mileage).toLocaleString('es-GT')} km`],
    property.condition && ['Condicion', property.condition],
  ].filter(Boolean)
}

export async function downloadPropertyPdf(property, settings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const showPrice = property.showPrice !== false && Number(property.price) > 0
  const priceLabel = showPrice ? money.format(property.price) : 'Consultar precio'
  const whatsappMessage = encodeURIComponent(`Hola, me interesa la publicacion ${property.title}${showPrice ? `, con precio de ${priceLabel}` : ''}. Quisiera recibir mas informacion.`)
  const whatsappUrl = `https://wa.me/${settings.whatsappNumber}?text=${whatsappMessage}`
  const logoUrl = settings.logo || '/markenses-icon.png'
  const [logo, ...loadedImages] = await Promise.all([
    loadImage(logoUrl, true).catch(() => null),
    ...property.images.map((image) => loadImage(image).catch(() => null)),
  ])
  const images = loadedImages.filter(Boolean)

  doc.setProperties({
    title: `${property.title} | ${settings.siteName}`,
    subject: property.description,
    author: settings.siteName,
    keywords: `${property.category}, ${property.location}, compra, venta`,
    creator: settings.siteName,
  })

  // Cover
  doc.setFillColor(...ink)
  doc.rect(0, 0, 210, 297, 'F')
  addBrand(doc, settings, logo, true)
  doc.setFillColor(...lime)
  doc.rect(18, 42, 30, 1.4, 'F')
  doc.setTextColor(...lime)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(`${property.category.toUpperCase()}  /  ${property.status.toUpperCase()}`, 18, 52)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(30)
  const titleLines = doc.splitTextToSize(property.title, 174)
  doc.text(titleLines, 18, 67)
  const titleBottom = 67 + titleLines.length * 11
  doc.setTextColor(186, 193, 187)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(property.address || property.location, 18, titleBottom + 4)
  doc.setFillColor(28, 33, 29)
  doc.roundedRect(18, titleBottom + 13, 174, 94, 2, 2, 'F')
  addContainedImage(doc, images[0], 18, titleBottom + 13, 174, 94)
  const priceY = titleBottom + 122
  doc.setTextColor(166, 174, 167)
  doc.setFontSize(8)
  doc.text('PRECIO DE VENTA', 18, priceY)
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.text(priceLabel, 18, priceY + 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(166, 174, 167)
  if (showPrice) doc.text('GTQ', 18, priceY + 18)
  addWhatsappButton(doc, whatsappUrl, Math.min(priceY + 28, 270), true)

  // Complete information
  doc.addPage()
  addBrand(doc, settings, logo)
  doc.setDrawColor(218, 220, 214)
  doc.line(18, 38, 192, 38)
  doc.setTextColor(...ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('Informacion completa', 18, 54)
  doc.setFontSize(8)
  doc.setTextColor(...muted)
  doc.text(`${property.category.toUpperCase()}  /  ${property.status.toUpperCase()}`, 18, 63)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Ubicacion: ${property.location}`, 18, 72)
  doc.text(`Direccion: ${property.address || 'Consultar'}`, 18, 79)
  doc.setTextColor(...ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text(priceLabel, 18, 91)

  const specifications = getSpecifications(property)
  let specY = 104
  specifications.forEach(([label, value], index) => {
    const column = index % 3
    const row = Math.floor(index / 3)
    const x = 18 + column * 58
    const y = specY + row * 23
    doc.setFillColor(246, 247, 243)
    doc.roundedRect(x, y, 54, 18, 1.5, 1.5, 'F')
    doc.setTextColor(...muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.text(String(label).toUpperCase(), x + 4, y + 6)
    doc.setTextColor(...ink)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(String(value), x + 4, y + 13)
  })
  const specRows = Math.ceil(specifications.length / 3)
  let contentY = specY + specRows * 23 + 7
  doc.setTextColor(...ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Sobre esta publicacion', 18, contentY)
  contentY += 8
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...muted)
  doc.setFontSize(9)
  const descriptionLines = doc.splitTextToSize(property.description, 174)
  doc.text(descriptionLines, 18, contentY)
  contentY += descriptionLines.length * 4.7 + 8
  doc.setTextColor(...ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Caracteristicas', 18, contentY)
  contentY += 8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  property.amenities.forEach((amenity, index) => {
    const column = index % 2
    const row = Math.floor(index / 2)
    const x = 18 + column * 87
    const y = contentY + row * 7
    doc.setFillColor(...lime)
    doc.circle(x + 1.5, y - 1, 1.2, 'F')
    doc.setTextColor(...ink)
    doc.text(amenity, x + 6, y)
  })
  const featuresBottom = contentY + Math.ceil(property.amenities.length / 2) * 7
  addWhatsappButton(doc, whatsappUrl, Math.min(Math.max(featuresBottom + 7, 258), 272))

  // Every photograph gets a full presentation page.
  images.forEach((image, index) => {
    doc.addPage()
    addBrand(doc, settings, logo)
    doc.setTextColor(...ink)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(property.title, 18, 42)
    doc.setTextColor(...muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`GALERIA  ${String(index + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}`, 18, 50)
    doc.setFillColor(244, 245, 241)
    doc.roundedRect(18, 60, 174, 198, 2, 2, 'F')
    addContainedImage(doc, image, 18, 60, 174, 198)
    doc.setTextColor(...muted)
    doc.setFontSize(8)
    doc.text(`${property.location}  |  ${priceLabel}`, 18, 270)
    doc.setTextColor(...ink)
    doc.textWithLink('Consultar esta publicacion', 192, 270, { url: whatsappUrl, align: 'right' })
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(page === 1 ? 150 : 120)
    doc.text(`${settings.siteName}  |  ${settings.location || 'Guatemala'}  |  ${page}/${pages}`, 105, 290, { align: 'center' })
  }

  doc.save(`${property.slug || 'publicacion'}-markenses.pdf`)
}
