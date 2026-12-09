import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // Vista previa de iconos de Iconify en el panel (selector de iconos)
          'img-src': ["'self'", 'data:', 'blob:', 'https://market-assets.strapi.io', 'https://api.iconify.design'],
          'connect-src': ["'self'", 'https:'],
        },
      },
    },
  },
  {
    name: 'strapi::cors',
    config: {
      // Producción: dominios del frontend separados por comas en CORS_ORIGINS.
      // Local (sin la variable): se permite cualquier origen.
      origin: env.array('CORS_ORIGINS', ['*']),
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  {
    // Videos de la galería: hasta 300 MB por archivo (nginx también limita a 300m)
    name: 'strapi::body',
    config: {
      formLimit: '300mb',
      jsonLimit: '10mb',
      textLimit: '10mb',
      formidable: { maxFileSize: 300 * 1024 * 1024 },
    },
  },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
