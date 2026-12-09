import type { Core } from '@strapi/strapi';
import { seedProperties } from './seed/properties';

type FieldLabel = { label: string; description?: string; placeholder?: string; visible?: boolean };

const spanishLabels: Record<string, Record<string, FieldLabel>> = {
  'api::property.property': {
    title: { label: 'Título' },
    slug: { label: 'Enlace permanente (automático)', description: 'Déjalo vacío: se crea solo a partir del título al guardar. Solo cámbialo si quieres un enlace distinto' },
    description: { label: 'Descripción completa' },
    category: { label: 'Categoría' },
    availability: { label: 'Disponibilidad' },
    price: { label: 'Precio', description: 'Solo el número, sin símbolo ni comas. Ej. 50000' },
    currency: { label: 'Moneda', description: 'Las monedas se administran en Configuración del sitio' },
    priceNote: { label: 'Descripción del precio o medida (opcional)', description: 'Se muestra junto al precio: por cuerda, por metro², por lote, negociable…', placeholder: 'Ej. por cuerda' },
    showPrice: { label: 'Mostrar precio', description: 'Desactiva para mostrar "Consultar precio"' },
    area: { label: 'Superficie en metros cuadrados' },
    bedrooms: { label: 'Habitaciones' },
    bathrooms: { label: 'Baños' },
    parkingSpaces: { label: 'Estacionamientos' },
    year: { label: 'Año o modelo' },
    mileage: { label: 'Kilometraje' },
    condition: { label: 'Condición' },
    location: { label: 'Ubicación general' },
    address: { label: 'Dirección' },
    featured: { label: 'Publicacion destacada' },
    amenities: { label: 'Características rápidas', description: 'Escribe una característica y presiona Enter' },
    specifications: { label: 'Datos principales con icono', description: 'Agrega el valor visible y el identificador de Iconify' },
    images: { label: 'Galería de imágenes y videos', description: 'Carga y ordena fotos y videos (MP4, hasta 300 MB). Las fotos se optimizan al subirlas; los videos se guardan tal cual' },
    seoTitle: { label: 'Título SEO (opcional)', description: 'Máx. 60-70 caracteres. Si se deja vacío se usa el título', placeholder: 'Ej. Lotes en venta en San Pablo, San Marcos' },
    seoDescription: { label: 'Descripción SEO (opcional)', description: 'Máx. 150-160 caracteres. Aparece en Google y al compartir en WhatsApp/Facebook' },
    externalImages: { label: 'Imagenes externas internas', visible: false },
  },
  'api::site-setting.site-setting': {
    siteName: { label: 'Nombre comercial' },
    currencies: { label: 'Monedas', description: 'Monedas que podrás elegir en cada publicación. La primera es la predeterminada. Ej. Quetzales · Q · GTQ, Dólares · $ · USD' },
    tagline: { label: 'Eslogan' },
    location: { label: 'Ubicación de la empresa' },
    whatsappNumber: { label: 'Número de WhatsApp', description: 'Con código de país, sin espacios ni símbolos' },
    seoTitle: { label: 'Título SEO de la página principal', description: 'Máx. 60-70 caracteres. Ej. Markenses | Casas y terrenos en San Marcos' },
    seoDescription: { label: 'Descripción SEO', description: 'Máx. 150-160 caracteres. Resume qué ofreces y dónde' },
    seoKeywords: { label: 'Palabras clave SEO', description: 'Separadas por comas' },
    siteUrl: { label: 'Dominio público del sitio', description: 'Con https y sin barra final: https://markenses.com.gt. Se usa en el sitemap y en las URLs canónicas' },
    googleSiteVerification: { label: 'Verificación de Google Search Console', description: 'Solo el código del meta tag (content="...")' },
    bingSiteVerification: { label: 'Verificación de Bing Webmaster Tools', description: 'Solo el código del meta tag msvalidate.01' },
    googleAnalyticsId: { label: 'ID de Google Tag Manager o Analytics 4', description: 'Pega solo el ID: GTM-XXXXXXX (Tag Manager) o G-XXXXXXXXXX (Analytics 4). Vacío = sin medición' },
    allowSearchIndexing: { label: 'Permitir indexación en buscadores', description: 'Desactívalo solo temporalmente: añade noindex y bloquea robots.txt' },
    businessAddress: { label: 'Dirección del negocio', description: 'Para Google (datos estructurados de negocio local)' },
    facebookUrl: { label: 'Facebook (URL)' },
    instagramUrl: { label: 'Instagram (URL)' },
    tiktokUrl: { label: 'TikTok (URL)' },
    youtubeUrl: { label: 'YouTube (URL)' },
    logo: { label: 'Logo principal' },
    favicon: { label: 'Favicon del navegador' },
    socialImage: { label: 'Imagen para compartir en redes' },
  },
  'api::promotion.promotion': {
    activo: { label: 'Mostrar popup' },
    titulo: { label: 'Título del anuncio' },
    texto: { label: 'Texto del anuncio' },
    imagen: { label: 'Imagen publicitaria' },
    textoBoton: { label: 'Texto del boton' },
    enlaceBoton: { label: 'Enlace del boton', description: 'Puede ser una pagina o un enlace de WhatsApp' },
    posicion: { label: 'Posición en pantalla' },
    demoraSegundos: { label: 'Segundos antes de mostrar' },
    frecuencia: { label: 'Frecuencia de aparición', description: 'Siempre, una vez por sesión o una vez al día' },
    cerrable: { label: 'Permitir cerrar' },
    colorFondo: { label: 'Color de fondo' },
    colorTexto: { label: 'Color del texto' },
    colorAcento: { label: 'Color de acento y boton' },
  },
};

const slugify = (value: string) =>
  String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');

async function fillSlug(strapi: Core.Strapi, data: any, rowId?: number) {
  if (!data || String(data.slug || '').trim()) return;
  let documentId = data.documentId;
  let title = data.title;
  if ((!documentId || !title) && rowId) {
    const row: any = await strapi.db.query('api::property.property').findOne({ where: { id: rowId }, select: ['documentId', 'title'] });
    documentId = documentId || row?.documentId;
    title = title || row?.title;
  }
  const base = slugify(title) || 'publicacion';
  const taken = new Set(
    ((await strapi.db.query('api::property.property').findMany({
      where: { slug: { $startsWith: base }, ...(documentId ? { documentId: { $ne: documentId } } : {}) },
      select: ['slug'],
    })) as any[]).map((row) => row.slug),
  );
  let slug = base;
  for (let index = 2; taken.has(slug); index += 1) slug = `${base}-${index}`;
  data.slug = slug;
}

async function localizeContentManager(strapi: Core.Strapi) {
  const service = strapi.plugin('content-manager').service('content-types') as any;
  for (const [uid, fields] of Object.entries(spanishLabels)) {
    const model = service.findContentType(uid);
    if (!model) continue;
    const configuration = await service.findConfiguration(model);
    for (const [name, options] of Object.entries(fields)) {
      const metadata = configuration.metadatas[name];
      if (!metadata) continue;
      metadata.edit = { ...metadata.edit, ...options };
      metadata.list = { ...metadata.list, label: options.label };
    }
    await service.updateConfiguration(model, {
      settings: configuration.settings,
      layouts: configuration.layouts,
      metadatas: configuration.metadatas,
    });
  }

  const componentService = strapi.plugin('content-manager').service('components') as any;
  const currencyComponent = componentService.findComponent('shared.currency');
  if (currencyComponent) {
    const configuration = await componentService.findConfiguration(currencyComponent);
    const labels: Record<string, FieldLabel> = {
      name: { label: 'Nombre', placeholder: 'Ej. Quetzales' },
      symbol: { label: 'Símbolo', placeholder: 'Ej. Q' },
      code: { label: 'Código (3 letras)', placeholder: 'Ej. GTQ' },
    };
    for (const [name, options] of Object.entries(labels)) {
      if (!configuration.metadatas[name]) continue;
      configuration.metadatas[name].edit = { ...configuration.metadatas[name].edit, ...options };
      configuration.metadatas[name].list = { ...configuration.metadatas[name].list, label: options.label };
    }
    await componentService.updateConfiguration(currencyComponent, {
      settings: { ...configuration.settings, mainField: 'name' },
      layouts: configuration.layouts,
      metadatas: configuration.metadatas,
    });
  }
  const component = componentService.findComponent('shared.specification');
  if (component) {
    const configuration = await componentService.findConfiguration(component);
    const labels: Record<string, FieldLabel> = {
      value: { label: 'Valor', placeholder: 'Ej. Alumbrado público' },
      icon: { label: 'Icono', description: 'Pulsa "Buscar icono" y escribe en español (casa, agua, luz, carretera…). También puedes pegar un código como solar:home-2-outline' },
    };
    for (const [name, options] of Object.entries(labels)) {
      if (!configuration.metadatas[name]) continue;
      configuration.metadatas[name].edit = { ...configuration.metadatas[name].edit, ...options };
      configuration.metadatas[name].list = { ...configuration.metadatas[name].list, label: options.label };
    }
    // El valor es el título visible de cada elemento en el panel
    await componentService.updateConfiguration(component, {
      settings: { ...configuration.settings, mainField: 'value' },
      layouts: configuration.layouts,
      metadatas: configuration.metadatas,
    });
  }
}

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.customFields.register({
      name: 'chips',
      type: 'json',
      inputSize: { default: 12, isResizable: true },
    });
    // Selector de iconos de Iconify (se guarda como texto "prefijo:nombre")
    // Selector de moneda (guarda el código, p. ej. GTQ) según las monedas de Configuración del sitio
    strapi.customFields.register({
      name: 'currency',
      type: 'string',
      inputSize: { default: 4, isResizable: true },
    });
    strapi.customFields.register({
      name: 'icon',
      type: 'string',
      inputSize: { default: 12, isResizable: true },
    });
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Enlace permanente automático: si el slug viene vacío se crea a partir del título
    strapi.db.lifecycles.subscribe({
      models: ['api::property.property'],
      async beforeCreate(event: any) {
        await fillSlug(strapi, event.params.data);
      },
      async beforeUpdate(event: any) {
        const data = event.params.data;
        if (!data || !('slug' in data)) return;
        await fillSlug(strapi, data, event.params.where?.id);
      },
    });

    const publicRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'public' } });

    if (!publicRole) return;

    const permissions = [
      'api::property.property.find',
      'api::property.property.findOne',
      'api::site-setting.site-setting.find',
      'api::promotion.promotion.find',
    ];

    for (const action of permissions) {
      const exists = await strapi
        .query('plugin::users-permissions.permission')
        .findOne({ where: { action, role: publicRole.id } });

      if (!exists) {
        await strapi.query('plugin::users-permissions.permission').create({
          data: { action, role: publicRole.id, enabled: true },
        });
      }
    }

    await localizeContentManager(strapi);

    const propertyCount = await strapi.db.query('api::property.property').count();
    if (propertyCount === 0) {
      for (const property of seedProperties) {
        await strapi.documents('api::property.property').create({
          data: property as any,
          status: 'published',
        });
      }
      strapi.log.info(`Seeded ${seedProperties.length} catalog publications`);
    } else {
      const publications = await strapi.documents('api::property.property').findMany({
        status: 'published',
        populate: ['specifications'],
      } as any);

      for (const publication of publications as any[]) {
        if (publication.specifications?.length) continue;
        const seeded = seedProperties.find((item) => item.slug === publication.slug);
        if (!seeded?.specifications) continue;
        await strapi.documents('api::property.property').update({
          documentId: publication.documentId,
          data: { specifications: seeded.specifications } as any,
          status: 'published',
        });
      }
    }

    const promotionCount = await strapi.db.query('api::promotion.promotion' as any).count();
    if (promotionCount === 0) {
      await strapi.documents('api::promotion.promotion' as any).create({
        data: {
          activo: false,
          titulo: '¿Buscas comprar o vender?',
          texto: 'Conoce las oportunidades destacadas de Markenses o habla directamente con nuestro equipo.',
          textoBoton: 'Contactar ahora',
          enlaceBoton: 'https://wa.me/50258998797',
          posicion: 'Centro',
          demoraSegundos: 3,
          frecuencia: 'Sesion',
          cerrable: true,
          colorFondo: '#111310',
          colorTexto: '#ffffff',
          colorAcento: '#b6ef00',
        } as any,
        status: 'published',
      });
    }
  },
};
