import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bath, BedDouble, CalendarDays, CarFront, ChevronDown, ChevronLeft, ChevronRight, Gauge, Heart, LandPlot, MapPin, Maximize2, Menu, MessageCircle, RotateCcw, Search, SlidersHorizontal, SquareParking, X, ZoomIn, ZoomOut } from 'lucide-react'
import { getProperties } from './api'
import './App.css'

const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 })

function Logo({ onClick }) {
  return <Link className="logo" to="/" onClick={onClick} aria-label="Markenses, inicio"><img src="/markenses-icon.png" alt="" /><span><strong><b>Mark</b>enses</strong><small>Compras y ventas</small></span></Link>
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
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER || '50258998797'
  const message = encodeURIComponent('Hola, quisiera recibir informacion sobre sus publicaciones en Markenses.')
  return <a className="whatsapp-float" href={`https://wa.me/${whatsapp}?text=${message}`} target="_blank" rel="noreferrer" aria-label="Consultar por WhatsApp"><MessageCircle /><span>WhatsApp</span></a>
}

function PropertyCard({ property, index }) {
  return (
    <Link className="property-card reveal" style={{ '--delay': `${index * 70}ms` }} to={`/propiedad/${property.slug}`}>
      <div className="card-image">
        <img src={property.images[0]} alt={property.title} />
        <span className={`status ${property.status !== 'Disponible' ? 'reserved' : ''}`}>{property.status}</span>
        <button aria-label="Agregar a favoritos" className="heart" onClick={(event) => event.preventDefault()}><Heart size={18} /></button>
        <span className="view-property">Ver publicacion <ArrowRight size={16} /></span>
      </div>
      <div className="card-body">
        <div className="card-topline"><span>{property.category}</span><span>{property.category === 'Vehiculo' ? `${property.year || 'Modelo reciente'} · ${(property.mileage || 0).toLocaleString('es-GT')} km` : property.area ? `${property.area.toLocaleString('es-GT')} m2` : property.condition}</span></div>
        <h3>{property.title}</h3>
        <p className="location"><MapPin size={15} /> {property.location}</p>
        <div className="card-footer">
          <strong>{money.format(property.price)}</strong>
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
    const matchesPrice = !maxPrice || property.price <= Number(maxPrice)
    return matchesCategory && matchesSearch && matchesPrice
  })

  return <>
    <section className="hero-section">
      <Header dark />
      <div className="hero-background" />
      <div className="hero-content">
        <p className="eyebrow">COMPRA Y VENTA CON CONFIANZA</p>
        <h1>Encuentra eso<br /><em>que estas buscando.</em></h1>
        <p className="hero-copy">Casas, terrenos, vehiculos y articulos seleccionados. Conectamos buenas oportunidades con personas listas para dar el siguiente paso.</p>
        <a className="hero-link" href="#catalogo">Explorar catalogo <ArrowRight size={18} /></a>
      </div>
      <div className="hero-index"><span>01</span><i /><span>06</span></div>
      <a href="#catalogo" className="scroll-hint">EXPLORAR <ChevronDown size={16} /></a>
    </section>

    <main>
      <section className="intro reveal" id="nosotros">
        <p className="eyebrow dark-text">UNA SELECCION DIFERENTE</p>
        <div><h2>Mucho mas que comprar y vender.<br /><em>Conectamos oportunidades.</em></h2><p>Nuestra especialidad son los bienes raices, pero tambien seleccionamos vehiculos, muebles y articulos con informacion clara para que puedas decidir con confianza.</p></div>
      </section>

      <section className="catalog" id="catalogo">
        <div className="section-heading reveal"><div><p className="eyebrow dark-text">NUESTRA COLECCION</p><h2>Publicaciones seleccionadas</h2></div><span>{filtered.length.toString().padStart(2, '0')} publicaciones</span></div>
        <div className="catalog-tools reveal">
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
  const property = properties.find((item) => item.slug === slug)
  const [activeImage, setActiveImage] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  if (!property) return <div className="not-found"><Logo /><h1>Publicacion no encontrada</h1><Link to="/">Volver al catalogo</Link></div>
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER || '50258998797'
  const message = encodeURIComponent(`Hola, me interesa la publicacion ${property.title}, ubicada en ${property.location}, con precio de ${money.format(property.price)}. Quisiera recibir mas informacion. ${window.location.href}`)
  return <div className="detail-page">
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
            {property.area > 0 && <div><LandPlot /><strong>{property.area.toLocaleString('es-GT')} m2</strong><span>Superficie</span></div>}
            {property.year > 0 && <div><CalendarDays /><strong>{property.year}</strong><span>Modelo</span></div>}
            {property.mileage > 0 && <div><Gauge /><strong>{property.mileage.toLocaleString('es-GT')} km</strong><span>Recorrido</span></div>}
            {property.category === 'Vehiculo' && property.condition && <div><CarFront /><strong>{property.condition}</strong><span>Condicion</span></div>}
            {property.bedrooms > 0 && <div><BedDouble /><strong>{property.bedrooms}</strong><span>Recamaras</span></div>}
            {property.bathrooms > 0 && <div><Bath /><strong>{property.bathrooms}</strong><span>Banos</span></div>}
            {property.parkingSpaces > 0 && <div><SquareParking /><strong>{property.parkingSpaces}</strong><span>Estacionamientos</span></div>}
          </div>
          <section className="description"><h2>Sobre esta publicacion</h2><p>{property.description}</p></section>
          <section className="amenities"><h2>Caracteristicas</h2><div>{property.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}</div></section>
        </article>
        <aside className="inquiry-card"><p>Precio de venta</p><h2>{money.format(property.price)}</h2><span>GTQ</span><hr /><p>¿Te interesa esta publicacion?</p><small>Habla con un asesor y solicita todos los detalles.</small><a href={`https://wa.me/${whatsapp}?text=${message}`} target="_blank" rel="noreferrer">Adquirir o consultar <ArrowRight size={18} /></a><em>Respuesta habitual en menos de 15 minutos</em></aside>
      </div>
    </div>
    {lightboxOpen && <Lightbox images={property.images} active={activeImage} onChange={setActiveImage} onClose={() => setLightboxOpen(false)} title={property.title} />}
    <Footer />
  </div>
}

function Footer() {
  return <footer id="contacto"><Logo /><div><p>Buenas oportunidades.<br />Decisiones bien acompanadas.</p><a href="https://wa.me/50258998797" target="_blank" rel="noreferrer">WhatsApp: +502 5899 8797</a></div><div className="footer-bottom"><span>© 2026 Markenses Compras y Ventas</span><span>San Marcos, Guatemala</span></div></footer>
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
  const [properties, setProperties] = useState([])
  useEffect(() => { getProperties().then(setProperties) }, [])
  if (!properties.length) return <div className="loader"><Logo /><span /></div>
  return <><ScrollManager /><Routes><Route path="/" element={<Home properties={properties} />} /><Route path="/propiedad/:slug" element={<PropertyDetail properties={properties} />} /></Routes><WhatsAppButton /></>
}
