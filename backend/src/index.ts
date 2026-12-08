import type { Core } from '@strapi/strapi';
import { seedProperties } from './seed/properties';

type FieldLabel = { label: string; description?: string; placeholder?: string; visible?: boolean };

const spanishLabels: Record<string, Record<string, FieldLabel>> = {
  'api::property.property': {
    title: { label: 'Título' },
    slug: { label: 'Enlace permanente', description: 'Se genera a partir del titulo' },
    description: { label: 'Descripción completa' },
    category: { label: 'Categoría' },
    availability: { label: 'Disponibilidad' },
    price: { label: 'Precio' },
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
    specifications: { label: 'Datos principales con icono', description: 'Agrega nombre, valor e identificador de Iconify' },
    images: { label: 'Galería de imágenes', description: 'Carga y ordena las fotografías de la publicación' },
    externalImages: { label: 'Imagenes externas internas', visible: false },
  },
  'api::site-setting.site-setting': {
    siteName: { label: 'Nombre comercial' },
    tagline: { label: 'Eslogan' },
    location: { label: 'Ubicación de la empresa' },
    whatsappNumber: { label: 'Número de WhatsApp', description: 'Con código de país, sin espacios ni símbolos' },
    seoTitle: { label: 'Título SEO' },
    seoDescription: { label: 'Descripción SEO' },
    seoKeywords: { label: 'Palabras clave SEO' },
    siteUrl: { label: 'Dominio publico del sitio' },
    googleSiteVerification: { label: 'Verificacion de Google Search Console' },
    allowSearchIndexing: { label: 'Permitir indexación en buscadores' },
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
  const component = componentService.findComponent('shared.specification');
  if (component) {
    const configuration = await componentService.findConfiguration(component);
    const labels: Record<string, FieldLabel> = {
      label: { label: 'Nombre de la característica', placeholder: 'Ej. Medidas' },
      value: { label: 'Valor', placeholder: 'Ej. 10 x 20 metros' },
      icon: { label: 'Icono de Iconify', description: 'Ej. boxicons:area' },
    };
    for (const [name, options] of Object.entries(labels)) {
      configuration.metadatas[name].edit = { ...configuration.metadatas[name].edit, ...options };
      configuration.metadatas[name].list = { ...configuration.metadatas[name].list, label: options.label };
    }
    await componentService.updateConfiguration(component, {
      settings: configuration.settings,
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
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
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
