import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // URL pública del backend en producción (p. ej. https://api.midominio.com)
  ...(env('PUBLIC_URL') ? { url: env('PUBLIC_URL') } : {}),
  // Detrás de Nginx con HTTPS: confiar en X-Forwarded-* (cookies seguras, IP real)
  proxy: { koa: env.bool('IS_PROXIED', false) },
  app: {
    keys: env.array('APP_KEYS')!,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});

export default config;
