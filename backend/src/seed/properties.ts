const propertySpecifications = (area: number, bedrooms = 0, bathrooms = 0, parking = 0) => [
  { label: 'Superficie', value: `${area} m2`, icon: 'solar:ruler-cross-pen-outline' },
  ...(bedrooms ? [{ label: 'Recamaras', value: String(bedrooms), icon: 'solar:bed-outline' }] : []),
  ...(bathrooms ? [{ label: 'Banos', value: String(bathrooms), icon: 'solar:bath-outline' }] : []),
  ...(parking ? [{ label: 'Estacionamientos', value: String(parking), icon: 'solar:garage-outline' }] : []),
];

const vehicleSpecifications = (year: number, mileage: number, condition: string) => [
  { label: 'Modelo', value: String(year), icon: 'solar:calendar-outline' },
  { label: 'Kilometraje', value: `${mileage.toLocaleString('es-GT')} km`, icon: 'solar:speedometer-low-outline' },
  { label: 'Condicion', value: condition, icon: 'solar:shield-check-outline' },
];

export const seedProperties = [
  {
    title: 'Casa Luz del Valle', slug: 'casa-luz-del-valle', category: 'Casa', availability: 'Disponible', price: 4850000, area: 320, bedrooms: 4, bathrooms: 3, parkingSpaces: 2,
    location: 'San Marcos, San Marcos', address: 'Zona 3, San Marcos', featured: true,
    description: 'Una residencia serena donde la arquitectura contemporanea se abre al bosque. Materiales naturales, luz abundante y espacios pensados para convivir con calma.',
    amenities: ['Terraza panoramica', 'Jardin privado', 'Chimenea', 'Cocina equipada', 'Seguridad 24/7', 'Cuarto de servicio'],
    specifications: propertySpecifications(320, 4, 3, 2),
    externalImages: ['https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Residencia Olivo', slug: 'residencia-olivo', category: 'Casa', availability: 'Disponible', price: 7250000, area: 460, bedrooms: 5, bathrooms: 4, parkingSpaces: 3,
    location: 'Quetzaltenango, Quetzaltenango', address: 'Zona 8, Quetzaltenango', featured: true,
    description: 'Volumenes limpios, acabados honestos y una relacion continua entre interior y exterior. Una casa excepcional para una vida sin prisas.',
    amenities: ['Alberca', 'Roof garden', 'Estudio', 'Jardin', 'Bodega', 'Vigilancia'],
    specifications: propertySpecifications(460, 5, 4, 3),
    externalImages: ['https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Terreno Las Palmas', slug: 'terreno-las-palmas', category: 'Terreno', availability: 'Disponible', price: 1950000, area: 1250, bedrooms: 0, bathrooms: 0, parkingSpaces: 0,
    location: 'San Pablo, San Marcos', address: 'Santo Domingo, San Pablo', featured: false,
    description: 'Un terreno rodeado de vegetacion, con acceso conveniente y condiciones ideales para un proyecto residencial de baja densidad.',
    amenities: ['Acceso pavimentado', 'Servicios a pie de lote', 'Escriturado', 'Uso residencial'],
    specifications: propertySpecifications(1250),
    externalImages: ['https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Apartamento Norte 27', slug: 'apartamento-norte-27', category: 'Apartamento', availability: 'Reservada', price: 3680000, area: 142, bedrooms: 2, bathrooms: 2, parkingSpaces: 2,
    location: 'Ciudad de Guatemala, Guatemala', address: 'Zona 15, Ciudad de Guatemala', featured: false,
    description: 'Un refugio urbano con interiores calidos, vistas abiertas y amenidades seleccionadas para disfrutar todos los dias.',
    amenities: ['Piscina', 'Gimnasio', 'Coworking', 'Elevador', 'Lobby', 'Pet friendly'],
    specifications: propertySpecifications(142, 2, 2, 2),
    externalImages: ['https://images.unsplash.com/photo-1600566753051-f0b89df2dd90?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Casa Patio', slug: 'casa-patio', category: 'Casa', availability: 'Disponible', price: 5900000, area: 385, bedrooms: 3, bathrooms: 3, parkingSpaces: 2,
    location: 'Antigua Guatemala, Sacatepequez', address: 'San Pedro Las Huertas, Antigua Guatemala', featured: false,
    description: 'Tradicion reinterpretada con sensibilidad contemporanea. Patios, piedra local y vegetacion enmarcan cada espacio.',
    amenities: ['Patio central', 'Jacuzzi', 'Terraza', 'Cava', 'Paneles solares'],
    specifications: propertySpecifications(385, 3, 3, 2),
    externalImages: ['https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Lote Brisa Alta', slug: 'lote-brisa-alta', category: 'Terreno', availability: 'Disponible', price: 980000, area: 640, bedrooms: 0, bathrooms: 0, parkingSpaces: 0,
    location: 'San Pedro Sacatepequez, San Marcos', address: 'San Pedro Sacatepequez, San Marcos', featured: false,
    description: 'Terreno elevado con vistas abiertas, orientacion privilegiada y servicios disponibles para comenzar a construir.',
    amenities: ['Vista panoramica', 'Electricidad', 'Agua', 'Acceso controlado'],
    specifications: propertySpecifications(640),
    externalImages: ['https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Toyota RAV4 2022', slug: 'toyota-rav4-2022', category: 'Vehiculo', availability: 'Disponible', price: 238000, area: 0, year: 2022, mileage: 38500, condition: 'Seminuevo', bedrooms: 0, bathrooms: 0, parkingSpaces: 0,
    location: 'San Marcos, San Marcos', address: 'Disponible para mostrar en San Marcos', featured: false,
    description: 'SUV familiar en excelente estado, con historial de mantenimiento y documentacion en orden. Comoda, segura y lista para recorrer.',
    amenities: ['Automatico', 'Motor 2.5', 'Camara de retroceso', 'Pantalla tactil', 'Aire acondicionado', 'Documentacion en orden'],
    specifications: vehicleSpecifications(2022, 38500, 'Seminuevo'),
    externalImages: ['https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1504215680853-026ed2a45def?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Mazda CX-5 2021', slug: 'mazda-cx5-2021', category: 'Vehiculo', availability: 'Disponible', price: 205000, area: 0, year: 2021, mileage: 52100, condition: 'Usado', bedrooms: 0, bathrooms: 0, parkingSpaces: 0,
    location: 'Quetzaltenango, Quetzaltenango', address: 'Disponible para mostrar en Quetzaltenango', featured: false,
    description: 'Vehiculo bien cuidado con manejo suave, interiores limpios y equipamiento completo. Inspeccion disponible con cita previa.',
    amenities: ['Automatico', 'Tapiceria de cuero', 'Sensores de parqueo', 'Bluetooth', 'Aire acondicionado'],
    specifications: vehicleSpecifications(2021, 52100, 'Usado'),
    externalImages: ['https://images.unsplash.com/photo-1553440569-bcc63803a83d?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1542362567-b07e54358753?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1550355291-bbee04a92027?auto=format&fit=crop&w=1400&q=85'],
  },
  {
    title: 'Sala Nordica Roble', slug: 'sala-nordica-roble', category: 'Muebles', availability: 'Disponible', price: 12800, area: 0, condition: 'Nuevo', bedrooms: 0, bathrooms: 0, parkingSpaces: 0,
    location: 'San Marcos, San Marcos', address: 'Entrega disponible en San Marcos', featured: false,
    description: 'Juego de sala contemporaneo de lineas limpias, estructura resistente y tapizado neutro facil de combinar.',
    amenities: ['Sofa de tres plazas', 'Dos butacas', 'Madera de roble', 'Tapizado antimanchas', 'Entrega disponible'],
    specifications: [
      { label: 'Condicion', value: 'Nuevo', icon: 'solar:shield-check-outline' },
      { label: 'Incluye', value: '3 piezas', icon: 'solar:sofa-2-outline' },
      { label: 'Material', value: 'Madera de roble', icon: 'solar:layers-outline' },
    ],
    externalImages: ['https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1800&q=85', 'https://images.unsplash.com/photo-1550226891-ef816aed4a98?auto=format&fit=crop&w=1400&q=85', 'https://images.unsplash.com/photo-1550254478-ead40cc54513?auto=format&fit=crop&w=1400&q=85'],
  },
];
