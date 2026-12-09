import type { Core } from '@strapi/strapi';
import {
  POST_TEMPLATES,
  propertyImageUrls,
  renderHomeOg,
  renderPost,
  renderPropertyOg,
  type SocialSettings,
} from '../../../utils/social-images';

const DEFAULT_SITE_URL = 'https://markenses.com.gt';

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Texto plano a partir del Markdown de la descripción
export const plainText = (markdown: unknown, max = 160) => {
  const text = String(markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : text;
};

const absolute = (strapi: Core.Strapi, url?: string | null) => {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  const base = String(strapi.config.get('server.url') || '').replace(/\/$/, '');
  return `${base}${url}`;
};

async function loadSettings(strapi: Core.Strapi) {
  const settings: any = await strapi
    .documents('api::site-setting.site-setting')
    .findFirst({ status: 'published', populate: ['socialImage', 'logo'] } as any);
  const social: SocialSettings = {
    siteName: settings?.siteName || 'Markenses',
    tagline: settings?.tagline || 'Compras y ventas',
    location: settings?.location || 'San Marcos, Guatemala',
    whatsappNumber: settings?.whatsappNumber || '50258998797',
    socialImageUrl: settings?.socialImage?.url || '',
    website: String(settings?.siteUrl || DEFAULT_SITE_URL).replace(/^https?:\/\//, '').replace(/\/$/, ''),
  };
  return {
    social,
    version: settings?.updatedAt ? new Date(settings.updatedAt).getTime() : 0,
    siteName: settings?.siteName || 'Markenses',
    seoTitle: settings?.seoTitle || 'Markenses | Compras y ventas',
    seoDescription: settings?.seoDescription || 'Casas, terrenos, vehiculos y articulos seleccionados en Guatemala.',
    siteUrl: String(settings?.siteUrl || DEFAULT_SITE_URL).replace(/\/$/, ''),
    allowSearchIndexing: settings?.allowSearchIndexing !== false,
    socialImage: absolute(strapi, settings?.socialImage?.url) || absolute(strapi, settings?.logo?.url),
  };
}

const DEFAULT_SYMBOLS: Record<string, string> = { GTQ: 'Q', USD: '$' };

// Símbolo de cada moneda según Configuración del sitio (GTQ → Q, USD → $…)
async function currencySymbols(strapi: Core.Strapi) {
  const settings: any = await strapi
    .documents('api::site-setting.site-setting')
    .findFirst({ status: 'published', populate: ['currencies'] } as any);
  const symbols: Record<string, string> = { ...DEFAULT_SYMBOLS };
  for (const item of settings?.currencies || []) {
    const code = String(item?.code || '').trim().toUpperCase();
    if (code && item?.symbol) symbols[code] = String(item.symbol).trim();
  }
  const first = String(settings?.currencies?.[0]?.code || 'GTQ').trim().toUpperCase();
  return { symbols, first };
}

async function publishedProperties(strapi: Core.Strapi, slug?: string) {
  const { symbols, first } = await currencySymbols(strapi);
  const properties = (await strapi.documents('api::property.property').findMany({
    status: 'published',
    filters: slug ? { slug } : undefined,
    fields: ['title', 'slug', 'description', 'seoTitle', 'seoDescription', 'price', 'showPrice', 'currency', 'priceNote', 'location', 'address', 'updatedAt', 'category', 'availability', 'externalImages'],
    populate: { images: { fields: ['url', 'alternativeText', 'width', 'height', 'mime'] }, specifications: true },
    sort: ['featured:desc', 'updatedAt:desc'],
    limit: slug ? 1 : 5000,
  } as any)) as any[];
  return properties.map((property) => {
    const code = String(property.currency || first).toUpperCase();
    return { ...property, currencySymbol: symbols[code] || code };
  });
}

// Caché en memoria de las imágenes generadas (la clave cambia cuando se edita la publicación o la configuración)
const imageCache = new Map<string, Buffer>();
async function cachedImage(key: string, render: () => Promise<Buffer>) {
  const hit = imageCache.get(key);
  if (hit) return hit;
  const buffer = await render();
  imageCache.set(key, buffer);
  if (imageCache.size > 150) imageCache.delete(imageCache.keys().next().value as string);
  return buffer;
}

const stamp = (date?: string) => (date ? new Date(date).getTime() : 0);

function sendJpeg(ctx: any, buffer: Buffer, filename?: string) {
  ctx.set('Cache-Control', 'public, max-age=3600');
  if (filename) ctx.set('Content-Disposition', `attachment; filename="${filename}"`);
  ctx.type = 'image/jpeg';
  ctx.body = buffer;
}

const fileIndex = (value: unknown) => {
  const match = /^(\d{1,3})(\.jpg)?$/.exec(String(value ?? ''));
  return match ? Number(match[1]) : NaN;
};

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async sitemap(ctx: any) {
    const settings = await loadSettings(strapi);
    const properties = await publishedProperties(strapi);
    const lastmod = (date?: string) => (date ? new Date(date).toISOString() : new Date().toISOString());
    const newest = properties[0]?.updatedAt;

    const urls = [
      `  <url><loc>${settings.siteUrl}/</loc><lastmod>${lastmod(newest)}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      ...properties.map((property) => {
        const images = propertyImageUrls(property)
          .slice(0, 10)
          .map((url: string) => `<image:image><image:loc>${escapeHtml(absolute(strapi, url))}</image:loc></image:image>`)
          .join('');
        return `  <url><loc>${settings.siteUrl}/propiedad/${encodeURIComponent(property.slug)}</loc><lastmod>${lastmod(property.updatedAt)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority>${images}</url>`;
      }),
    ];

    ctx.set('Cache-Control', 'public, max-age=900');
    ctx.type = 'application/xml; charset=utf-8';
    ctx.body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  },

  async robots(ctx: any) {
    const settings = await loadSettings(strapi);
    ctx.set('Cache-Control', 'public, max-age=900');
    ctx.type = 'text/plain; charset=utf-8';
    ctx.body = settings.allowSearchIndexing
      ? `User-agent: *\nAllow: /\n\nSitemap: ${settings.siteUrl}/sitemap.xml\n`
      : 'User-agent: *\nDisallow: /\n';
  },

  // HTML mínimo con Open Graph para bots que no ejecutan JavaScript (WhatsApp, Facebook, X, LinkedIn, Telegram...)
  async share(ctx: any) {
    const settings = await loadSettings(strapi);
    const slug = ctx.params?.slug;
    let title = settings.seoTitle;
    let description = settings.seoDescription;
    let image = absolute(strapi, `/api/seo/og-image.jpg?v=${settings.version}`);
    let url = `${settings.siteUrl}/`;
    let type = 'website';

    if (slug) {
      const [property] = await publishedProperties(strapi, slug);
      if (property) {
        title = `${property.seoTitle || property.title} | ${settings.siteName}`;
        description = property.seoDescription || plainText(property.description) || description;
        image = absolute(strapi, `/api/seo/og-image/${encodeURIComponent(property.slug)}.jpg?v=${stamp(property.updatedAt) + settings.version}`);
        url = `${settings.siteUrl}/propiedad/${encodeURIComponent(property.slug)}`;
      }
    }

    const meta = [
      `<meta name="description" content="${escapeHtml(description)}">`,
      `<meta name="robots" content="${settings.allowSearchIndexing ? 'index, follow' : 'noindex, nofollow'}">`,
      `<link rel="canonical" href="${escapeHtml(url)}">`,
      `<meta property="og:site_name" content="${escapeHtml(settings.siteName)}">`,
      `<meta property="og:locale" content="es_GT">`,
      `<meta property="og:type" content="${type}">`,
      `<meta property="og:title" content="${escapeHtml(title)}">`,
      `<meta property="og:description" content="${escapeHtml(description)}">`,
      `<meta property="og:url" content="${escapeHtml(url)}">`,
      image ? `<meta property="og:image" content="${escapeHtml(image)}">` : '',
      image ? `<meta property="og:image:secure_url" content="${escapeHtml(image)}">` : '',
      image ? '<meta property="og:image:type" content="image/jpeg">' : '',
      image ? '<meta property="og:image:width" content="1200">' : '',
      image ? '<meta property="og:image:height" content="630">' : '',
      image ? `<meta property="og:image:alt" content="${escapeHtml(title)}">` : '',
      `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
      `<meta name="twitter:title" content="${escapeHtml(title)}">`,
      `<meta name="twitter:description" content="${escapeHtml(description)}">`,
      image ? `<meta name="twitter:image" content="${escapeHtml(image)}">` : '',
    ].filter(Boolean);

    ctx.set('Cache-Control', 'public, max-age=300');
    ctx.type = 'text/html; charset=utf-8';
    ctx.body = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${meta.join('')}</head><body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></body></html>`;
  },

  // Portada para compartir de la página principal (1200x630)
  async homeImage(ctx: any) {
    const settings = await loadSettings(strapi);
    const [featured] = await publishedProperties(strapi);
    const key = `home-${settings.version}-${featured?.slug || ''}-${stamp(featured?.updatedAt)}`;
    sendJpeg(ctx, await cachedImage(key, () => renderHomeOg(strapi, settings.social, featured)));
  },

  // Portada para compartir de una publicación (1200x630)
  async propertyImage(ctx: any) {
    const slug = String(ctx.params?.file || '').replace(/\.jpg$/, '');
    const [property] = await publishedProperties(strapi, slug);
    if (!property) return ctx.notFound();
    const settings = await loadSettings(strapi);
    const key = `og-${slug}-${stamp(property.updatedAt)}-${settings.version}`;
    sendJpeg(ctx, await cachedImage(key, () => renderPropertyOg(strapi, property, settings.social)));
  },

  // Lista de posts disponibles para redes sociales (uno por foto)
  async posts(ctx: any) {
    const [property] = await publishedProperties(strapi, ctx.params?.slug);
    if (!property) return ctx.notFound();
    const total = Math.max(1, propertyImageUrls(property).length);
    const version = stamp(property.updatedAt);
    ctx.set('Cache-Control', 'no-store');
    ctx.body = {
      slug: property.slug,
      title: property.title,
      templates: POST_TEMPLATES,
      items: Array.from({ length: total }, (_value, index) => ({
        index: index + 1,
        kind: index === 0 ? 'anuncio' : 'foto',
        url: `/api/seo/posts/${encodeURIComponent(property.slug)}/${index + 1}.jpg?v=${version}`,
      })),
    };
  },

  // Post cuadrado (1080x1080): 1 = anuncio completo, 2..N = foto con franja de contacto
  async postImage(ctx: any) {
    const slug = String(ctx.params?.slug || '');
    const index = fileIndex(ctx.params?.file);
    const [property] = await publishedProperties(strapi, slug);
    if (!property || !Number.isInteger(index) || index < 1) return ctx.notFound();
    const total = Math.max(1, propertyImageUrls(property).length);
    if (index > total) return ctx.notFound();
    const settings = await loadSettings(strapi);
    const template = Math.min(Math.max(Number.parseInt(String(ctx.query?.plantilla ?? '1'), 10) || 1, 1), POST_TEMPLATES.length);
    const key = `post-${slug}-${index}-t${template}-${stamp(property.updatedAt)}-${settings.version}`;
    const buffer = await cachedImage(key, () => renderPost(strapi, property, settings.social, index, template));
    const download = ctx.query?.download !== undefined;
    const name = POST_TEMPLATES[template - 1].name.toLowerCase();
    sendJpeg(ctx, buffer, download ? `${slug}-${name}-${index}.jpg` : undefined);
  },
});
