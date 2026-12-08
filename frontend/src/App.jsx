import { createContext, useContext, useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Icon } from '@iconify/react'
import { ArrowLeft, ArrowRight, Bath, BedDouble, ChevronDown, ChevronLeft, ChevronRight, FileDown, Heart, LandPlot, MapPin, Maximize2, Menu, MessageCircle, RotateCcw, Search, SlidersHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react'
import { defaultSiteSettings, getProperties, getPromotion, getSiteSettings } from './api'
import './App.css'

const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 })
const SiteSettingsContext = createContext(defaultSiteSettings)
const displaysPrice = (property) => property.showPrice !== false && Number(property.price) > 0
const propertyPrice = (property) => displaysPrice(property) ? money.format(property.price) : 'Consultar precio'

const useSiteSettings = () => useContext(SiteSettingsContext)

function Seo({ title, description, image, type = 'website' }) {
  const settings = useSiteSettings()
  useEffect(() => {
    const finalTitle = title ? `${title} | ${settings.siteName}` : settings.seoTitle
    const finalDescription = description || settings.seoDescription
    const finalImage = image || settings.socialImage
    const canonicalUrl = settings.siteUrl ? `${settings.siteUrl.replace(/\/$/, '')}${window.location.pathname}` : window.location.href.split('#')[0]
    const setMeta = (attribute, key, value) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
      if (!value) {
        element?.remove()
        return
      }
      if (!element) {
        element = document.createElement('meta')
        element.setAttribute(attribute, key)
        document.head.appendChild(element)
      }
      element.setAttribute('content', value)
    }
    const setLink = (rel, href) => {
      if (!href) return
      let element = document.head.querySelector(`link[rel="${rel}"]`)
      if (!element) {
        element = document.createElement('link')
        element.setAttribute('rel', rel)
        document.head.appendChild(element)
      }
      element.setAttribute('href', href)
      if (rel === 'icon') element.removeAttribute('type')
    }

    document.documentElement.lang = 'es'
    document.title = finalTitle
    setMeta('name', 'description', finalDescription)
    setMeta('name', 'keywords', settings.seoKeywords)
    setMeta('name', 'robots', settings.allowSearchIndexing ? 'index, follow' : 'noindex, nofollow')
    setMeta('name', 'google-site-verification', settings.googleSiteVerification)
    setMeta('property', 'og:title', finalTitle)
    setMeta('property', 'og:description', finalDescription)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:url', canonicalUrl)
    setMeta('property', 'og:image', finalImage)
    setMeta('name', 'twitter:card', finalImage ? 'summary_large_image' : 'summary')
    setMeta('name', 'twitter:title', finalTitle)
    setMeta('name', 'twitter:description', finalDescription)
    setMeta('name', 'twitter:image', finalImage)
    setLink('canonical', canonicalUrl)
    setLink('icon', settings.favicon)
  }, [description, image, settings, title, type])
  return null
}

function Logo({ onClick }) {
  const settings = useSiteSettings()
  return <Link className={settings.logo ? 'logo uploaded' : 'logo'} to="/" onClick={onClick} aria-label={`${settings.siteName}, inicio`}>{settings.logo ? <img src={settings.logo} alt={settings.siteName} /> : <><img src="/markenses-icon.png" alt="" /><span><strong><b>Mark</b>enses</strong><small>{settings.tagline}</small></span></>}</Link>
}

function Header({ dark = false }) {
  const [open, setOpen] = useState(false)
  const closeMenu = () => setOpen(false)
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  return (
    <header className={dark ? 'header header-dark' : 'header'}>
      <Logo onClick={closeMenu} />
      <button className={open ? 'menu-button open' : 'menu-button'} aria-label={open ? 'Cerrar menu' : 'Abrir menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav className={open ? 'nav open' : 'nav'}>
        <Link to="/#catalogo" onClick={closeMenu}>Catalogo</Link>
        <Link to="/#nosotros" onClick={closeMenu}>Nosotros</Link>
        <a href="#contacto" onClick={closeMenu}>Contacto</a>
        <Link className="nav-cta" to="/#catalogo" onClick={closeMenu}>Ver publicaciones <ArrowRight size={16} /></Link>
      </nav>
    </header>
  )
}

function Lightbox({ images, active, onChange, onClose, title }) {
  const [zoom, setZoom] = useState(1)
  const previous = () => { setZoom(1); onChange((active - 1 + images.length) % images.length) }
  const next = () => { setZoom(1); onChange((active + 1) % images.length) }

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') previous()
      if (event.key === 'ArrowRight') next()
      if (event.key === '+' || event.key === '=') setZoom((value) => Math.min(value + 0.25, 3))
      if (event.key === '-') setZoom((value) => Math.max(value - 0.25, 1))
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKey)
    }
  })

  return <div className="lightbox" role="dialog" aria-modal="true" aria-label={`Galeria de ${title}`} onClick={onClose}>
    <div className="lightbox-top"><span>{active + 1} / {images.length}</span><button onClick={onClose} aria-label="Cerrar galeria"><X /></button></div>
    {images.length > 1 && <button className="lightbox-arrow previous" onClick={(event) => { event.stopPropagation(); previous() }} aria-label="Imagen anterior"><ChevronLeft /></button>}
    <div className="lightbox-stage" onClick={(event) => event.stopPropagation()}>
      <img src={images[active]} alt={`${title} ampliada`} style={{ transform: `scale(${zoom})` }} />
    </div>
    {images.length > 1 && <button className="lightbox-arrow next" onClick={(event) => { event.stopPropagation(); next() }} aria-label="Imagen siguiente"><ChevronRight /></button>}
    <div className="lightbox-controls" onClick={(event) => event.stopPropagation()}>
      <button onClick={() => setZoom((value) => Math.max(value - 0.25, 1))} disabled={zoom === 1} aria-label="Alejar"><ZoomOut /></button>
      <span>{Math.round(zoom * 100)}%</span>
      <button onClick={() => setZoom((value) => Math.min(value + 0.25, 3))} disabled={zoom === 3} aria-label="Acercar"><ZoomIn /></button>
      <button onClick={() => setZoom(1)} aria-label="Restablecer zoom"><RotateCcw /></button>
    </div>
  </div>
}

function WhatsAppButton() {
  const { whatsappNumber } = useSiteSettings()
  const message = encodeURIComponent('Hola, quisiera recibir informacion sobre sus publicaciones en Markenses.')
  return <a className="whatsapp-float" href={`https://wa.me/${whatsappNumber}?text=${message}`} target="_blank" rel="noreferrer" aria-label="Consultar por WhatsApp"><MessageCircle /><span>WhatsApp</span></a>
}

function PromotionPopup({ promotion }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!promotion?.activo) return undefined
    const key = `markenses-promotion-${promotion.id}`
    const today = new Date().toISOString().slice(0, 10)
    if (promotion.frecuencia === 'Sesion' && sessionStorage.getItem(key)) return undefined
    if (promotion.frecuencia === 'Diario' && localStorage.getItem(key) === today) return undefined
    const timer = window.setTimeout(() => {
      setVisible(true)
      if (promotion.frecuencia === 'Sesion') sessionStorage.setItem(key, 'shown')
      if (promotion.frecuencia === 'Diario') localStorage.setItem(key, today)
    }, Math.max(0, Number(promotion.demoraSegundos) || 0) * 1000)
    return () => window.clearTimeout(timer)
  }, [promotion])

  if (!visible || !promotion?.activo) return null
  const style = {
    '--promotion-bg': promotion.colorFondo || '#111310',
    '--promotion-text': promotion.colorTexto || '#ffffff',
    '--promotion-accent': promotion.colorAcento || '#b6ef00',
  }
  return <div className={`promotion-layer ${promotion.posicion === 'Inferior' ? 'bottom' : 'center'}`} role="dialog" aria-modal="true" aria-label={promotion.titulo}>
    <div className="promotion-card" style={style}>
      {promotion.cerrable !== false && <button className="promotion-close" onClick={() => setVisible(false)} aria-label="Cerrar anuncio"><X /></button>}
      {promotion.imagen && <img src={promotion.imagen} alt="" />}
      <div className="promotion-content"><span>DESTACADO</span><h2>{promotion.titulo}</h2>{promotion.texto && <p>{promotion.texto}</p>}{promotion.enlaceBoton && <a href={promotion.enlaceBoton} target="_blank" rel="noreferrer">{promotion.textoBoton || 'Ver mas'} <ArrowRight /></a>}</div>
    </div>
  </div>
}

function PropertyCard({ property, index }) {
  return (
    <Link className="property-card" style={{ '--delay': `${index * 60}ms` }} to={`/propiedad/${property.slug}`}>
      <div className="card-image">
        <img src={property.images[0]} alt={property.title} />
        <span className={`status ${property.status !== 'Disponible' ? 'reserved' : ''}`}>{property.status}</span>
        <button aria-label="Agregar a favoritos" className="heart" onClick={(event) => event.preventDefault()}><Heart size={18} /></button>
        <span className="view-property">Ver publicacion <ArrowRight size={16} /></span>
      </div>
      <div className="card-body">
        <div className="card-topline"><span>{property.category}</span><span>{property.specifications?.[0]?.value || (property.area ? `${property.area.toLocaleString('es-GT')} m2` : property.condition)}</span></div>
        <h3>{property.title}</h3>
        <p className="location"><MapPin size={15} /> {property.location}</p>
        <div className="card-footer">
          <strong>{propertyPrice(property)}</strong>
          {property.bedrooms > 0 && <span><BedDouble size={16} /> {property.bedrooms}</span>}
          {property.bathrooms > 0 && <span><Bath size={16} /> {property.bathrooms}</span>}
        </div>
      </div>
    </Link>
  )
}

function Home({ properties }) {
  const [category, setCategory] = useState('Todos')
  const [search, setSearch] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const categories = ['Todos', 'Casa', 'Terreno', 'Apartamento', 'Vehiculo', 'Muebles', 'Otros']
  const filtered = properties.filter((property) => {
    const matchesCategory = category === 'Todos' || property.category === category
    const matchesSearch = `${property.title} ${property.location}`.toLowerCase().includes(search.toLowerCase())
    const matchesPrice = !maxPrice || !displaysPrice(property) || property.price <= Number(maxPrice)
    return matchesCategory && matchesSearch && matchesPrice
  })

  return <>
    <Seo />
    <section className="hero-section">
      <Header dark />
      <div className="hero-background" />
      <div className="hero-content">
        <p className="eyebrow">COMPRA Y VENTA EN SAN MARCOS</p>
        <h1>Encuentra eso<br /><em>que estas buscando.</em></h1>
        <p className="hero-copy">Casas, terrenos, vehiculos y articulos seleccionados. Conectamos buenas oportunidades con personas listas para dar el siguiente paso.</p>
        <a className="hero-link" href="#catalogo">Explorar catalogo <ArrowRight size={18} /></a>
      </div>
      <div className="hero-index"><span>01</span><i /><span>06</span></div>
      <a href="#catalogo" className="scroll-hint">EXPLORAR <ChevronDown size={16} /></a>
    </section>

    <main>
      <section className="intro" id="nosotros">
        <p className="eyebrow dark-text">UNA SELECCION DIFERENTE</p>
        <div><h2>Mucho mas que comprar y vender.<br /><em>Conectamos oportunidades.</em></h2><p>Nuestra especialidad son los bienes raices, pero tambien seleccionamos vehiculos, muebles y articulos con informacion clara para que puedas decidir con confianza.</p></div>
      </section>

      <section className="catalog" id="catalogo">
        <div className="section-heading"><div><p className="eyebrow dark-text">NUESTRA COLECCION</p><h2>Publicaciones seleccionadas</h2></div><span>{filtered.length.toString().padStart(2, '0')} publicaciones</span></div>
        <div className="catalog-tools">
          <div className="categories">{categories.map((item) => <button className={category === item ? 'active' : ''} onClick={() => setCategory(item)} key={item}>{item}</button>)}</div>
          <button className="filter-toggle" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17} /> Filtros</button>
        </div>
        <div className={filtersOpen ? 'filters open' : 'filters'}>
          <label><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre o ubicacion" /></label>
          <label><span>Precio maximo</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)}><option value="">Sin limite</option><option value="100000">Q100,000</option><option value="250000">Q250,000</option><option value="500000">Q500,000</option><option value="1000000">Q1,000,000</option><option value="2000000">Q2,000,000</option><option value="5000000">Q5,000,000</option><option value="8000000">Q8,000,000</option></select></label>
        </div>
        {filtered.length ? <div className="property-grid">{filtered.map((property, index) => <PropertyCard key={property.id} property={property} index={index} />)}</div> : <div className="empty"><LandPlot /><h3>No encontramos publicaciones</h3><p>Prueba cambiando los filtros de busqueda.</p></div>}
      </section>

      <section className="manifesto reveal"><div className="manifesto-image" /><div className="manifesto-copy"><p className="eyebrow">NUESTRO COMPROMISO</p><h2>Elegir bien cambia<br /><em>lo que viene despues.</em></h2><p>En inmuebles y en cada categoria, te acompanamos con informacion clara, trato cercano y una gestion transparente de principio a fin.</p><a href="#contacto">Habla con nosotros <ArrowRight size={17} /></a></div></section>
    </main>
    <Footer />
  </>
}

function PropertyDetail({ properties }) {
  const { slug } = useParams()
  const settings = useSiteSettings()
  const { whatsappNumber } = settings
  const property = properties.find((item) => item.slug === slug)
  const [activeImage, setActiveImage] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [pdfLoading, setPdfLoading] = useState(false)
  if (!property) return <div className="not-found"><Logo /><h1>Publicacion no encontrada</h1><Link to="/">Volver al catalogo</Link></div>
  const handlePdfDownload = async () => {
    setPdfLoading(true)
    try {
      const { downloadPropertyPdf } = await import('./propertyPdf')
      await downloadPropertyPdf(property, settings)
    } catch (error) {
      console.error(error)
      window.alert('No fue posible generar el PDF. Intenta nuevamente en unos segundos.')
    } finally {
      setPdfLoading(false)
    }
  }
  const message = encodeURIComponent(`Hola, me interesa la publicacion ${property.title}, ubicada en ${property.location}${displaysPrice(property) ? `, con precio de ${money.format(property.price)}` : ''}. Quisiera recibir mas informacion. ${window.location.href}`)
  const specifications = property.specifications?.length ? property.specifications : [
    property.area > 0 && { label: 'Superficie', value: `${property.area.toLocaleString('es-GT')} m2`, icon: 'solar:ruler-cross-pen-outline' },
    property.year > 0 && { label: 'Modelo', value: String(property.year), icon: 'solar:calendar-outline' },
    property.mileage > 0 && { label: 'Kilometraje', value: `${property.mileage.toLocaleString('es-GT')} km`, icon: 'solar:speedometer-low-outline' },
    property.condition && { label: 'Condicion', value: property.condition, icon: 'solar:shield-check-outline' },
    property.bedrooms > 0 && { label: 'Recamaras', value: String(property.bedrooms), icon: 'solar:bed-outline' },
    property.bathrooms > 0 && { label: 'Banos', value: String(property.bathrooms), icon: 'solar:bath-outline' },
    property.parkingSpaces > 0 && { label: 'Estacionamientos', value: String(property.parkingSpaces), icon: 'solar:garage-outline' },
  ].filter(Boolean)
  return <div className="detail-page">
    <Seo title={property.title} description={property.description} image={property.images[0]} type="product" />
    <Header />
    <div className="detail-wrap">
      <Link className="back" to="/#catalogo"><ArrowLeft size={17} /> Volver al catalogo</Link>
      <div className="gallery">
        <button className="gallery-main" onClick={() => setLightboxOpen(true)} aria-label="Ampliar imagen"><img src={property.images[activeImage] || property.images[0]} alt={property.title} /><span>{activeImage + 1} / {property.images.length}</span><i><Maximize2 /> Ampliar</i></button>
        <div className="thumbnails">{property.images.map((image, index) => <button className={index === activeImage ? 'active' : ''} onClick={() => setActiveImage(index)} key={image}><img src={image} alt={`${property.title} ${index + 1}`} /></button>)}</div>
      </div>
      <div className="detail-grid">
        <article>
          <p className="eyebrow dark-text">{property.category} · {property.status}</p>
          <h1>{property.title}</h1>
          <p className="detail-location"><MapPin size={18} /> {property.address || property.location}</p>
          <div className="specs">
            {specifications.map((specification, index) => <div key={specification.id || `${specification.label}-${index}`}><Icon icon={specification.icon || 'solar:info-circle-outline'} /><strong>{specification.value}</strong><span>{specification.label}</span></div>)}
          </div>
          <section className="description"><h2>Sobre esta publicacion</h2><p>{property.description}</p></section>
          <section className="amenities"><h2>Caracteristicas</h2><div>{property.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}</div></section>
        </article>
        <aside className="inquiry-card"><span className="inquiry-category">{property.category} · {property.status}</span><h3>{property.title}</h3><p>{displaysPrice(property) ? 'Precio de venta' : 'Informacion de precio'}</p><h2>{propertyPrice(property)}</h2>{displaysPrice(property) && <span>GTQ</span>}<hr /><p>¿Te interesa esta publicacion?</p><small>Habla con un asesor y solicita todos los detalles.</small><a href={`https://wa.me/${whatsappNumber}?text=${message}`} target="_blank" rel="noreferrer">Adquirir o consultar <ArrowRight size={18} /></a><em>Respuesta habitual en menos de 15 minutos</em></aside>
      </div>
      <button className="pdf-download" onClick={handlePdfDownload} disabled={pdfLoading}><FileDown /><span><strong>{pdfLoading ? 'Preparando PDF...' : 'Descargar ficha PDF'}</strong><small>Informacion, precio, caracteristicas y galeria completa</small></span><ArrowRight /></button>
    </div>
    {lightboxOpen && <Lightbox images={property.images} active={activeImage} onChange={setActiveImage} onClose={() => setLightboxOpen(false)} title={property.title} />}
    <Footer />
  </div>
}

function Footer() {
  const settings = useSiteSettings()
  return <footer id="contacto"><Logo /><div><p>Buenas oportunidades.<br />Decisiones bien acompanadas.</p><a href={`https://wa.me/${settings.whatsappNumber}`} target="_blank" rel="noreferrer">WhatsApp: +{settings.whatsappNumber}</a></div><div className="footer-bottom"><span>© 2026 {settings.siteName} {settings.tagline}  | Desarrollado por: <a target="_blank" href="https://lionsoft.cloud"><b>Lionsoft</b></a></span><span>{settings.location}</span></div></footer>
}

function ScrollManager() {
  const location = useLocation()
  useEffect(() => {
    if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 50)
    else window.scrollTo(0, 0)
  }, [location])
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add('visible')), { threshold: 0.12 })
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [location])
  return null
}

export default function App() {
  const [properties, setProperties] = useState(null)
  const [settings, setSettings] = useState(defaultSiteSettings)
  const [promotion, setPromotion] = useState(null)
  useEffect(() => { getProperties().then(setProperties) }, [])
  useEffect(() => { getSiteSettings().then(setSettings) }, [])
  useEffect(() => { getPromotion().then(setPromotion) }, [])
  return <SiteSettingsContext.Provider value={settings}>{properties === null ? <div className="loader"><Logo /><span /></div> : <><ScrollManager /><Routes><Route path="/" element={<Home properties={properties} />} /><Route path="/propiedad/:slug" element={<PropertyDetail properties={properties} />} /></Routes><WhatsAppButton /><PromotionPopup promotion={promotion} /></>}</SiteSettingsContext.Provider>
}
