import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bath, BedDouble, ChevronDown, Heart, LandPlot, MapPin, Menu, Search, SlidersHorizontal, SquareParking, X } from 'lucide-react'
import { getProperties } from './api'
import './App.css'

const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 })

function Logo() {
  return <Link className="logo" to="/" aria-label="Markenses, inicio"><img src="/markenses-icon.png" alt="" /><span><strong><b>Mark</b>enses</strong><small>Compras y ventas</small></span></Link>
}

function Header({ dark = false }) {
  const [open, setOpen] = useState(false)
  return (
    <header className={dark ? 'header header-dark' : 'header'}>
      <Logo />
      <button className="menu-button" aria-label="Abrir menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav className={open ? 'nav open' : 'nav'}>
        <Link to="/#catalogo">Propiedades</Link>
        <Link to="/#nosotros">Nosotros</Link>
        <a href="#contacto">Contacto</a>
        <Link className="nav-cta" to="/#catalogo">Explorar catalogo <ArrowRight size={16} /></Link>
      </nav>
    </header>
  )
}

function PropertyCard({ property, index }) {
  return (
    <Link className="property-card reveal" style={{ '--delay': `${index * 70}ms` }} to={`/propiedad/${property.slug}`}>
      <div className="card-image">
        <img src={property.images[0]} alt={property.title} />
        <span className={`status ${property.status !== 'Disponible' ? 'reserved' : ''}`}>{property.status}</span>
        <button aria-label="Agregar a favoritos" className="heart" onClick={(event) => event.preventDefault()}><Heart size={18} /></button>
        <span className="view-property">Ver propiedad <ArrowRight size={16} /></span>
      </div>
      <div className="card-body">
        <div className="card-topline"><span>{property.category}</span><span>{property.area.toLocaleString('es-GT')} m2</span></div>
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
  const categories = ['Todos', 'Casa', 'Terreno', 'Apartamento', 'Comercial']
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
        <p className="eyebrow">ESPACIOS QUE TRASCIENDEN</p>
        <h1>Encuentra el lugar<br /><em>que te encuentra a ti.</em></h1>
        <p className="hero-copy">Propiedades extraordinarias, elegidas con criterio para personas que buscan algo mas que un espacio.</p>
        <a className="hero-link" href="#catalogo">Descubrir propiedades <ArrowRight size={18} /></a>
      </div>
      <div className="hero-index"><span>01</span><i /><span>06</span></div>
      <a href="#catalogo" className="scroll-hint">EXPLORAR <ChevronDown size={16} /></a>
    </section>

    <main>
      <section className="intro reveal" id="nosotros">
        <p className="eyebrow dark-text">UNA SELECCION DIFERENTE</p>
        <div><h2>No vendemos metros cuadrados.<br /><em>Conectamos formas de vivir.</em></h2><p>Cada propiedad en nuestra coleccion ha sido seleccionada por su arquitectura, ubicacion y capacidad de convertirse en un hogar excepcional.</p></div>
      </section>

      <section className="catalog" id="catalogo">
        <div className="section-heading reveal"><div><p className="eyebrow dark-text">NUESTRA COLECCION</p><h2>Propiedades seleccionadas</h2></div><span>{filtered.length.toString().padStart(2, '0')} propiedades</span></div>
        <div className="catalog-tools reveal">
          <div className="categories">{categories.map((item) => <button className={category === item ? 'active' : ''} onClick={() => setCategory(item)} key={item}>{item}</button>)}</div>
          <button className="filter-toggle" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17} /> Filtros</button>
        </div>
        <div className={filtersOpen ? 'filters open' : 'filters'}>
          <label><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre o ubicacion" /></label>
          <label><span>Precio maximo</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)}><option value="">Sin limite</option><option value="2000000">$2,000,000</option><option value="4000000">$4,000,000</option><option value="6000000">$6,000,000</option><option value="8000000">$8,000,000</option></select></label>
        </div>
        {filtered.length ? <div className="property-grid">{filtered.map((property, index) => <PropertyCard key={property.id} property={property} index={index} />)}</div> : <div className="empty"><LandPlot /><h3>No encontramos propiedades</h3><p>Prueba cambiando los filtros de busqueda.</p></div>}
      </section>

      <section className="manifesto reveal"><div className="manifesto-image" /><div className="manifesto-copy"><p className="eyebrow">NUESTRO COMPROMISO</p><h2>Elegir bien cambia<br /><em>la forma de habitar.</em></h2><p>Te acompanamos desde la primera visita hasta la entrega de llaves, con asesoria cercana, transparente y profundamente humana.</p><a href="#contacto">Conoce nuestra historia <ArrowRight size={17} /></a></div></section>
    </main>
    <Footer />
  </>
}

function PropertyDetail({ properties }) {
  const { slug } = useParams()
  const property = properties.find((item) => item.slug === slug)
  const [activeImage, setActiveImage] = useState(0)
  if (!property) return <div className="not-found"><Logo /><h1>Propiedad no encontrada</h1><Link to="/">Volver al catalogo</Link></div>
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER || '50258998797'
  const message = encodeURIComponent(`Hola, me interesa la propiedad ${property.title}, ubicada en ${property.location}, con precio de ${money.format(property.price)}. Quisiera recibir mas informacion. ${window.location.href}`)
  return <div className="detail-page">
    <Header />
    <div className="detail-wrap">
      <Link className="back" to="/#catalogo"><ArrowLeft size={17} /> Volver a propiedades</Link>
      <div className="gallery">
        <div className="gallery-main"><img src={property.images[activeImage] || property.images[0]} alt={property.title} /><span>{activeImage + 1} / {property.images.length}</span></div>
        <div className="thumbnails">{property.images.map((image, index) => <button className={index === activeImage ? 'active' : ''} onClick={() => setActiveImage(index)} key={image}><img src={image} alt={`${property.title} ${index + 1}`} /></button>)}</div>
      </div>
      <div className="detail-grid">
        <article>
          <p className="eyebrow dark-text">{property.category} · {property.status}</p>
          <h1>{property.title}</h1>
          <p className="detail-location"><MapPin size={18} /> {property.address || property.location}</p>
          <div className="specs">
            <div><LandPlot /><strong>{property.area.toLocaleString('es-GT')} m2</strong><span>Superficie</span></div>
            {property.bedrooms > 0 && <div><BedDouble /><strong>{property.bedrooms}</strong><span>Recamaras</span></div>}
            {property.bathrooms > 0 && <div><Bath /><strong>{property.bathrooms}</strong><span>Banos</span></div>}
            {property.parkingSpaces > 0 && <div><SquareParking /><strong>{property.parkingSpaces}</strong><span>Estacionamientos</span></div>}
          </div>
          <section className="description"><h2>Sobre esta propiedad</h2><p>{property.description}</p></section>
          <section className="amenities"><h2>Caracteristicas</h2><div>{property.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}</div></section>
        </article>
        <aside className="inquiry-card"><p>Precio de venta</p><h2>{money.format(property.price)}</h2><span>GTQ</span><hr /><p>¿Te interesa esta propiedad?</p><small>Habla con un asesor y agenda una visita personalizada.</small><a href={`https://wa.me/${whatsapp}?text=${message}`} target="_blank" rel="noreferrer">Adquirir o consultar <ArrowRight size={18} /></a><em>Respuesta habitual en menos de 15 minutos</em></aside>
      </div>
    </div>
    <Footer />
  </div>
}

function Footer() {
  return <footer id="contacto"><Logo /><div><p>Propiedades excepcionales.<br />Decisiones bien acompanadas.</p><a href="https://wa.me/50258998797" target="_blank" rel="noreferrer">WhatsApp: +502 5899 8797</a></div><div className="footer-bottom"><span>© 2026 Markenses Compras y Ventas</span><span>San Marcos, Guatemala</span></div></footer>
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
  return <><ScrollManager /><Routes><Route path="/" element={<Home properties={properties} />} /><Route path="/propiedad/:slug" element={<PropertyDetail properties={properties} />} /></Routes></>
}
