import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Icon } from '@iconify/react'
import Lightbox from 'yet-another-react-lightbox'
import Counter from 'yet-another-react-lightbox/plugins/counter'
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen'
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails'
import Video from 'yet-another-react-lightbox/plugins/video'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import { Swiper, SwiperSlide } from 'swiper/react'
import { A11y, FreeMode, Keyboard, Navigation, Thumbs } from 'swiper/modules'
import { ArrowLeft, ArrowRight, Bath, BedDouble, ChevronDown, ChevronLeft, ChevronRight, FileDown, Heart, Images, LandPlot, MapPin, Maximize2, Menu, MessageCircle, Play, Search, Share2, SlidersHorizontal, X } from 'lucide-react'
import { defaultSiteSettings, formatPrice, getProperties, getPromotion, getSiteSettings, plainText, shareImageUrl } from './api'
import { getSpecifications } from './specifications'
import 'swiper/css'
import 'swiper/css/free-mode'
import 'swiper/css/thumbs'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/thumbnails.css'
import 'yet-another-react-lightbox/plugins/counter.css'
import './App.css'

const SiteSettingsContext = createContext(defaultSiteSettings)
const displaysPrice = (property) => property.showPrice !== false && Number(property.price) > 0

const useSiteSettings = () => useContext(SiteSettingsContext)

// Precio con moneda y descripción opcional: "Q50,000 por cuerda"
function PriceText({ property }) {
  const { currencies } = useSiteSettings()
  const price = formatPrice(property, currencies)
  if (!price) return 'Consultar precio'
  return <>{price.amount}{price.note && <span className="price-note"> {price.note}</span>}</>
}

// ---------- Favoritos (guardados en el navegador, sin cuenta) ----------
const FAVORITES_KEY = 'markenses-favorites'
const FavoritesContext = createContext({ favorites: [], isFavorite: () => false, toggleFavorite: () => {} })
const useFavorites = () => useContext(FavoritesContext)
const readFavorites = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]')
    return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

function FavoritesProvider({ children }) {
  const [favorites, setFavorites] = useState(readFavorites)
  useEffect(() => {
    // Sincroniza entre pestañas abiertas
    const onStorage = (event) => event.key === FAVORITES_KEY && setFavorites(readFavorites())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const toggleFavorite = useCallback((slug) => {
    setFavorites((current) => {
      const next = current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]
      try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)) } catch { /* modo privado */ }
      return next
    })
  }, [])
  const value = useMemo(() => ({ favorites, isFavorite: (slug) => favorites.includes(slug), toggleFavorite }), [favorites, toggleFavorite])
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

function FavoriteButton({ slug, title, className = 'heart', withLabel = false }) {
  const { isFavorite, toggleFavorite } = useFavorites()
  const saved = isFavorite(slug)
  return <button
    type="button"
    className={`${className}${saved ? ' saved' : ''}`}
    aria-pressed={saved}
    aria-label={saved ? `Quitar ${title} de guardados` : `Guardar ${title}`}
    title={saved ? 'Quitar de guardados' : 'Guardar'}
    onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleFavorite(slug) }}
  ><Heart size={18} fill={saved ? 'currentColor' : 'none'} />{withLabel && <span>{saved ? 'Guardado' : 'Guardar'}</span>}</button>
}

// ---------- SEO ----------
const absoluteSiteUrl = (settings, path = window.location.pathname) => `${(settings.siteUrl || window.location.origin).replace(/\/$/, '')}${path}`

function useScript(id, src) {
  useEffect(() => {
    if (!src || document.getElementById(id)) return
    const script = document.createElement('script')
    script.id = id
    script.async = true
    script.src = src
    document.head.appendChild(script)
  }, [id, src])
}

function Analytics() {
  const { googleAnalyticsId } = useSiteSettings()
  const location = useLocation()
  const tagId = String(googleAnalyticsId || '').trim().toUpperCase()
  const gtmId = /^GTM-[A-Z0-9]+$/.test(tagId) ? tagId : ''
  const validId = /^G-[A-Z0-9]+$/.test(tagId) ? tagId : ''
  // Google Tag Manager: el contenedor decide qué etiquetas (GA4, píxeles...) se cargan
  useEffect(() => {
    if (!gtmId || window.__gtmLoaded) return
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    window.__gtmLoaded = true
  }, [gtmId])
  useScript('gtm', gtmId && `https://www.googletagmanager.com/gtm.js?id=${gtmId}`)
  useEffect(() => {
    if (!gtmId) return
    // SPA: avisar a Tag Manager de cada cambio de página
    const timer = setTimeout(() => window.dataLayer.push({ event: 'page_view', page_title: document.title, page_location: window.location.href, page_path: location.pathname }), 50)
    return () => clearTimeout(timer)
  }, [gtmId, location.pathname])
  // Google Analytics 4 directo (gtag.js)
  useScript('ga4', validId && `https://www.googletagmanager.com/gtag/js?id=${validId}`)
  useEffect(() => {
    if (!validId) return
    window.dataLayer = window.dataLayer || []
    window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments) }
    if (!window.__gaConfigured) {
      window.gtag('js', new Date())
      window.gtag('config', validId, { send_page_view: false })
      window.__gaConfigured = true
    }
  }, [validId])
  useEffect(() => {
    if (!validId || !window.gtag) return
    // SPA: registrar cada cambio de página
    const timer = setTimeout(() => window.gtag('event', 'page_view', { page_title: document.title, page_location: window.location.href, page_path: location.pathname }), 50)
    return () => clearTimeout(timer)
  }, [validId, location.pathname])
  return null
}

function Seo({ title, description, image, type = 'website', jsonLd }) {
  const settings = useSiteSettings()
  useEffect(() => {
    const finalTitle = title ? `${title} | ${settings.siteName}` : settings.seoTitle
    const finalDescription = plainText(description || settings.seoDescription, 160)
    const finalImage = image || settings.socialImage
    const canonicalUrl = absoluteSiteUrl(settings)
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
    setMeta('name', 'msvalidate.01', settings.bingSiteVerification)
    setMeta('property', 'og:site_name', settings.siteName)
    setMeta('property', 'og:locale', 'es_GT')
    setMeta('property', 'og:image:alt', finalImage ? finalTitle : '')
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

    // Datos estructurados (schema.org) para Google
    const ld = jsonLd || null
    let script = document.getElementById('json-ld')
    if (!ld) script?.remove()
    else {
      if (!script) {
        script = document.createElement('script')
        script.id = 'json-ld'
        script.type = 'application/ld+json'
        document.head.appendChild(script)
      }
      script.textContent = JSON.stringify(ld)
    }
  }, [description, image, jsonLd, settings, title, type])
  return null
}

function businessJsonLd(settings) {
  const url = absoluteSiteUrl(settings, '/')
  const sameAs = [settings.facebookUrl, settings.instagramUrl, settings.tiktokUrl, settings.youtubeUrl].filter((item) => /^https?:\/\//.test(item || ''))
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'RealEstateAgent',
        '@id': `${url}#negocio`,
        name: settings.siteName,
        description: settings.seoDescription,
        url,
        logo: settings.logo || absoluteSiteUrl(settings, '/markenses-icon.png'),
        image: settings.socialImage || settings.logo || undefined,
        telephone: settings.whatsappNumber ? `+${settings.whatsappNumber}` : undefined,
        address: { '@type': 'PostalAddress', streetAddress: settings.businessAddress || undefined, addressLocality: settings.location, addressCountry: 'GT' },
        areaServed: settings.location,
        sameAs: sameAs.length ? sameAs : undefined,
      },
      { '@type': 'WebSite', '@id': `${url}#sitio`, url, name: settings.siteName, inLanguage: 'es-GT', publisher: { '@id': `${url}#negocio` } },
    ],
  }
}

function propertyJsonLd(property, settings) {
  const url = absoluteSiteUrl(settings, `/propiedad/${property.slug}`)
  const home = absoluteSiteUrl(settings, '/')
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: property.title,
        description: plainText(property.seoDescription || property.description, 500),
        image: property.images.slice(0, 10),
        category: property.category,
        url,
        offers: {
          '@type': 'Offer',
          url,
          priceCurrency: formatPrice(property, settings.currencies)?.currency.code || property.currency || settings.currencies?.[0]?.code || 'GTQ',
          ...(displaysPrice(property) ? { price: Number(property.price) } : {}),
          availability: property.status === 'Vendida' ? 'https://schema.org/SoldOut' : property.status === 'Reservada' ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/InStock',
          seller: { '@type': 'RealEstateAgent', name: settings.siteName, url: home },
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: home },
          { '@type': 'ListItem', position: 2, name: property.category, item: `${home.replace(/\/$/, '')}/#catalogo` },
          { '@type': 'ListItem', position: 3, name: property.title, item: url },
        ],
      },
    ],
  }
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
        <img src={property.thumbs?.[0] || property.images[0]} alt={property.title} loading={index > 2 ? 'lazy' : 'eager'} decoding="async" />
        <span className={`status ${property.status !== 'Disponible' ? 'reserved' : ''}`}>{property.status}</span>
        <FavoriteButton slug={property.slug} title={property.title} />
        <span className="view-property">Ver publicacion <ArrowRight size={16} /></span>
      </div>
      <div className="card-body">
        <div className="card-topline"><span>{property.category}</span><span>{property.specifications?.[0]?.value || (property.area ? `${property.area.toLocaleString('es-GT')} m2` : property.condition)}</span></div>
        <h3>{property.title}</h3>
        <p className="location"><MapPin size={15} /> {property.location}</p>
        <div className="card-footer">
          <strong><PriceText property={property} /></strong>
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
  const settings = useSiteSettings()
  const { favorites } = useFavorites()
  const jsonLd = useMemo(() => businessJsonLd(settings), [settings])
  const categories = ['Todos', 'Casa', 'Terreno', 'Apartamento', 'Vehiculo', 'Muebles', 'Otros']
  const savedCount = properties.filter((property) => favorites.includes(property.slug)).length
  const activeCategory = category === 'Guardados' && !savedCount ? 'Todos' : category
  const filtered = properties.filter((property) => {
    const matchesCategory = activeCategory === 'Todos' || (activeCategory === 'Guardados' ? favorites.includes(property.slug) : property.category === activeCategory)
    const matchesSearch = `${property.title} ${property.location}`.toLowerCase().includes(search.toLowerCase())
    const matchesPrice = !maxPrice || !displaysPrice(property) || property.price <= Number(maxPrice)
    return matchesCategory && matchesSearch && matchesPrice
  })

  return <>
    <Seo jsonLd={jsonLd} image={shareImageUrl()} />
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
          <div className="categories">
            {categories.map((item) => <button className={activeCategory === item ? 'active' : ''} onClick={() => setCategory(item)} key={item}>{item}</button>)}
            {savedCount > 0 && <button className={activeCategory === 'Guardados' ? 'active saved-filter' : 'saved-filter'} onClick={() => setCategory('Guardados')}><Heart size={14} fill="currentColor" /> Guardados <b>{savedCount}</b></button>}
          </div>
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

// ---------- Galería: carrusel táctil (Swiper) + miniaturas + visor a pantalla completa ----------
const pauseVideos = (root) => root?.querySelectorAll('video').forEach((video) => video.pause())

function PropertyGallery({ property }) {
  const media = property.media?.length ? property.media : property.images.map((src) => ({ type: 'image', src, thumb: src }))
  const [thumbsSwiper, setThumbsSwiper] = useState(null)
  const [mainSwiper, setMainSwiper] = useState(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const total = media.length
  if (!total) return <div className="gallery gallery-empty"><Images /><span>Sin fotografías</span></div>

  const isVideoActive = media[activeIndex]?.type === 'video'
  const openLightbox = () => {
    pauseVideos(mainSwiper?.el)
    setLightboxOpen(true)
  }
  return <section className="gallery" aria-label={`Galería de ${property.title}`}>
    <div className={`gallery-stage${isVideoActive ? ' is-video' : ''}`}>
      <Swiper
        modules={[Navigation, Keyboard, Thumbs, A11y]}
        onSwiper={setMainSwiper}
        onSlideChange={(swiper) => { setActiveIndex(swiper.realIndex); pauseVideos(swiper.el) }}
        thumbs={{ swiper: thumbsSwiper && !thumbsSwiper.destroyed ? thumbsSwiper : null }}
        keyboard={{ enabled: true }}
        spaceBetween={0}
        speed={450}
        grabCursor
        a11y={{ prevSlideMessage: 'Anterior', nextSlideMessage: 'Siguiente', slideLabelMessage: 'Elemento {{index}} de {{slidesLength}}' }}
        className="gallery-main"
      >
        {media.map((item, index) => <SwiperSlide key={`${item.src}-${index}`}>
          {item.type === 'video'
            ? <div className="gallery-slide gallery-video">
              {/* El video no arrastra el carrusel para no chocar con sus controles; se navega con flechas o miniaturas */}
              <video className="swiper-no-swiping" src={`${item.src}#t=0.1`} controls playsInline preload="metadata" aria-label={`${property.title} - video ${index + 1}`}><source src={item.src} type={item.mime} /></video>
            </div>
            : <button type="button" className="gallery-slide" onClick={openLightbox} aria-label={`Ampliar foto ${index + 1} de ${total}`}>
              <span className="gallery-backdrop" style={{ backgroundImage: `url("${item.src}")` }} aria-hidden="true" />
              <img src={item.src} alt={`${property.title} - foto ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" fetchPriority={index === 0 ? 'high' : 'auto'} />
            </button>}
        </SwiperSlide>)}
      </Swiper>
      {total > 1 && <>
        <button type="button" className="gallery-arrow prev" onClick={() => mainSwiper?.slidePrev()} disabled={activeIndex === 0} aria-label="Anterior"><ChevronLeft /></button>
        <button type="button" className="gallery-arrow next" onClick={() => mainSwiper?.slideNext()} disabled={activeIndex === total - 1} aria-label="Siguiente"><ChevronRight /></button>
      </>}
      <span className="gallery-counter">{activeIndex + 1} / {total}</span>
      <button type="button" className="gallery-expand" onClick={openLightbox}><Maximize2 size={16} /> Ver en pantalla completa</button>
    </div>

    {total > 1 && <Swiper
      modules={[FreeMode, Thumbs]}
      onSwiper={setThumbsSwiper}
      watchSlidesProgress
      freeMode
      slidesPerView="auto"
      spaceBetween={10}
      className="gallery-thumbs"
    >
      {media.map((item, index) => <SwiperSlide key={`${item.src}-thumb-${index}`} className={item.type === 'video' ? 'is-video' : undefined}>
        {item.type === 'video'
          ? <><video src={`${item.src}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} /><span className="thumb-play" aria-label="Video"><Play size={18} fill="currentColor" /></span></>
          : <img src={item.thumb || item.src} alt="" loading="lazy" decoding="async" />}
      </SwiperSlide>)}
    </Swiper>}

    <Lightbox
      open={lightboxOpen}
      close={() => setLightboxOpen(false)}
      index={activeIndex}
      slides={media.map((item, index) => item.type === 'video'
        ? { type: 'video', sources: [{ src: item.src, type: item.mime }], width: 1920, height: 1080 }
        : { src: item.src, alt: `${property.title} - foto ${index + 1}` })}
      plugins={[Counter, Fullscreen, Video, Zoom, Thumbnails]}
      on={{ view: ({ index }) => { setActiveIndex(index); mainSwiper?.slideTo(index, 0) } }}
      counter={{ container: { style: { top: 'unset', bottom: 0 } } }}
      video={{ controls: true, playsInline: true, autoPlay: true, preload: 'metadata' }}
      zoom={{ maxZoomPixelRatio: 3, zoomInMultiplier: 2, scrollToZoom: true, doubleClickMaxStops: 2 }}
      thumbnails={{ position: 'bottom', width: 96, height: 64, border: 0, borderRadius: 6, padding: 0, gap: 10, imageFit: 'cover', vignette: false, showToggle: true, hidden: window.innerWidth < 800 }}
      carousel={{ finite: total <= 1, preload: 2, padding: window.innerWidth < 800 ? '8px' : '24px', spacing: '8%', imageFit: 'contain' }}
      controller={{ closeOnBackdropClick: true, closeOnPullDown: true, closeOnPullUp: true }}
      animation={{ swipe: 350 }}
      labels={{ Next: 'Siguiente', Previous: 'Anterior', Close: 'Cerrar', 'Zoom in': 'Acercar', 'Zoom out': 'Alejar', 'Enter Fullscreen': 'Pantalla completa', 'Exit Fullscreen': 'Salir de pantalla completa', 'Show thumbnails': 'Mostrar miniaturas', 'Hide thumbnails': 'Ocultar miniaturas' }}
      className="markenses-lightbox"
    />
  </section>
}

function ShareButton({ property }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: property.title, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch { /* el usuario canceló */ }
  }
  return <button type="button" className="detail-action" onClick={share}><Share2 size={17} /><span>{copied ? 'Enlace copiado' : 'Compartir'}</span></button>
}

function PropertyDetail({ properties }) {
  const { slug } = useParams()
  const settings = useSiteSettings()
  const { whatsappNumber } = settings
  const property = properties.find((item) => item.slug === slug)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [ctaElement, setCtaElement] = useState(null)
  const [showContactBar, setShowContactBar] = useState(false)
  useEffect(() => {
    if (!ctaElement || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(([entry]) => setShowContactBar(!entry.isIntersecting), { rootMargin: '0px 0px -40px 0px' })
    observer.observe(ctaElement)
    return () => observer.disconnect()
  }, [ctaElement])
  const jsonLd = useMemo(() => property && propertyJsonLd(property, settings), [property, settings])
  if (!property) return <div className="not-found"><Seo title="Publicacion no encontrada" /><Logo /><h1>Publicacion no encontrada</h1><Link to="/">Volver al catalogo</Link></div>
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
  const price = formatPrice(property, settings.currencies)
  const message = encodeURIComponent(`Hola, me interesa la publicacion ${property.title}, ubicada en ${property.location}${price ? `, con precio de ${price.text}` : ''}. Quisiera recibir mas informacion. ${window.location.href}`)
  const specifications = getSpecifications(property)
  const keySpecs = specifications.slice(0, 3)
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${message}`
  const hasPrice = Boolean(price)
  return <div className="detail-page">
    <Seo title={property.seoTitle || property.title} description={property.seoDescription || property.description} image={shareImageUrl(property.slug)} type="website" jsonLd={jsonLd} />
    <Header />
    <div className="detail-wrap">
      <div className="detail-toolbar">
        <Link className="back" to="/#catalogo"><ArrowLeft size={17} /> Volver al catalogo</Link>
        <div className="detail-actions"><ShareButton property={property} /><FavoriteButton slug={property.slug} title={property.title} className="detail-action" withLabel /></div>
      </div>
      <div className="pd-layout">
        <div className="pd-media"><PropertyGallery property={property} /></div>
        <aside className="pd-summary" aria-label="Resumen y contacto">
          <div className="pd-card">
            <span className="pd-chip">{property.category} · {property.status}</span>
            <h1 className="pd-title">{property.title}</h1>
            <p className="pd-location"><MapPin size={16} aria-hidden="true" /><span>{property.address || property.location}</span></p>
            <div className="pd-price">
              <span className="pd-label">{hasPrice ? 'Precio de venta' : 'Informacion de precio'}</span>
              <strong><PriceText property={property} /></strong>
              {hasPrice && <small>{price.currency.name ? `${price.currency.name} (${price.currency.code})` : price.currency.code}</small>}
            </div>
            {keySpecs.length > 0 && <ul className="pd-keyspecs">
              {keySpecs.map((specification, index) => <li key={specification.id || `${specification.value}-${index}`}><Icon icon={specification.icon} aria-hidden="true" /><span>{specification.value}</span></li>)}
            </ul>}
            <a ref={setCtaElement} className="pd-cta" href={whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={19} aria-hidden="true" /> Adquirir o consultar</a>
            <p className="pd-trust">Respuesta habitual en menos de 15 minutos</p>
            <button type="button" className="pd-secondary" onClick={handlePdfDownload} disabled={pdfLoading}><FileDown size={18} aria-hidden="true" /> {pdfLoading ? 'Preparando PDF...' : 'Descargar ficha PDF'}</button>
          </div>
        </aside>
        <div className="pd-content">
          {specifications.length > 0 && <section className="pd-section">
            <h2>Caracteristicas principales</h2>
            <ul className="pd-specs">
              {specifications.map((specification, index) => <li key={specification.id || `${specification.value}-${index}`}><Icon icon={specification.icon} aria-hidden="true" /><span>{specification.value}</span></li>)}
            </ul>
          </section>}
          {property.description && <section className="pd-section">
            <h2>Sobre esta publicacion</h2>
            <p className="pd-description">{property.description}</p>
          </section>}
          {property.amenities.length > 0 && <section className="pd-section">
            <h2>Amenidades y servicios</h2>
            <ul className="pd-amenities">{property.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
          </section>}
          <section className="pd-closing">
            <div>
              <h2>¿Te interesa esta publicacion?</h2>
              <p>Habla con un asesor, agenda una visita y recibe todos los detalles.</p>
            </div>
            <div className="pd-closing-actions">
              <a className="pd-cta" href={whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={19} aria-hidden="true" /> Consultar por WhatsApp</a>
              <button type="button" className="pd-secondary" onClick={handlePdfDownload} disabled={pdfLoading}><FileDown size={18} aria-hidden="true" /> Ficha PDF</button>
            </div>
          </section>
        </div>
      </div>
    </div>
    <div className={`pd-bar${showContactBar ? ' visible' : ''}`} aria-hidden={!showContactBar}>
      <div className="pd-bar-price"><span>{hasPrice ? 'Precio de venta' : property.category}</span><strong><PriceText property={property} /></strong></div>
      <a className="pd-cta" href={whatsappUrl} target="_blank" rel="noreferrer" tabIndex={showContactBar ? 0 : -1}><MessageCircle size={18} aria-hidden="true" /> Consultar</a>
    </div>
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
  return <SiteSettingsContext.Provider value={settings}><FavoritesProvider><Analytics />{properties === null ? <div className="loader"><Logo /><span /></div> : <><ScrollManager /><Routes><Route path="/" element={<Home properties={properties} />} /><Route path="/propiedad/:slug" element={<PropertyDetail properties={properties} />} /></Routes><WhatsAppButton /><PromotionPopup promotion={promotion} /></>}</FavoritesProvider></SiteSettingsContext.Provider>
}
