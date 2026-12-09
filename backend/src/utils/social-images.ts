/**
 * Generador de imágenes para redes sociales.
 *  - Portada para compartir (Open Graph 1200x630) de cada publicación y del inicio.
 *  - Posts cuadrados 1080x1080: el primero es el anuncio con toda la información,
 *    los demás son la foto completa con una franja de contacto.
 *
 * Todo se dibuja como un SVG que sharp convierte a JPEG. El texto se convierte en
 * trazos con opentype.js (fuente Manrope empaquetada), así se ve igual en Windows y
 * en el servidor Linux sin depender de fuentes instaladas.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Core } from '@strapi/strapi';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const opentype: any = require('opentype.js');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const sharp: any = require('sharp');

const LIME = '#b6ef00';
const INK = '#111310';
const WHITE = '#ffffff';

export type SocialSettings = {
  siteName: string;
  tagline: string;
  location: string;
  whatsappNumber: string;
  socialImageUrl?: string;
  website?: string;
};

export type SocialProperty = {
  title: string;
  slug: string;
  category?: string;
  availability?: string;
  price?: number | string | null;
  showPrice?: boolean;
  currency?: string | null;
  currencySymbol?: string;
  priceNote?: string | null;
  location?: string;
  address?: string;
  updatedAt?: string;
  images?: { url: string; mime?: string | null }[];
  externalImages?: unknown;
  specifications?: { value?: string; icon?: string }[];
};

/* ------------------------------------------------------------------ fuentes */

type Weight = 500 | 700 | 800;
let fonts: Record<Weight, any> | null = null;

function loadFonts() {
  if (fonts) return fonts;
  const dir = path.join(process.cwd(), 'node_modules', '@fontsource', 'manrope', 'files');
  const read = (weight: Weight) => {
    const buffer = fs.readFileSync(path.join(dir, `manrope-latin-${weight}-normal.woff`));
    return opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  };
  fonts = { 500: read(500), 700: read(700), 800: read(800) };
  return fonts;
}

const measure = (value: string, size: number, weight: Weight = 800, spacing = 0) =>
  loadFonts()[weight].getAdvanceWidth(value, size, spacing ? { letterSpacing: spacing } : undefined) - (spacing && value ? spacing * size : 0);

type TextOptions = { weight?: Weight; fill?: string; opacity?: number; anchor?: 'start' | 'middle' | 'end'; spacing?: number };

function text(value: string, x: number, y: number, size: number, options: TextOptions = {}) {
  const { weight = 800, fill = WHITE, opacity, anchor = 'start', spacing = 0 } = options;
  if (!value) return '';
  const width = measure(value, size, weight, spacing);
  const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
  const d = loadFonts()[weight].getPath(value, left, y, size, spacing ? { letterSpacing: spacing } : undefined).toPathData(1);
  return `<path d="${d}" fill="${fill}"${opacity !== undefined ? ` fill-opacity="${opacity}"` : ''}/>`;
}

// Corta una línea para que quepa en maxWidth agregando "…"
function truncate(value: string, size: number, weight: Weight, maxWidth: number) {
  if (measure(value, size, weight) <= maxWidth) return value;
  let result = value;
  while (result.length > 1 && measure(`${result}…`, size, weight) > maxWidth) result = result.slice(0, -1);
  return `${result.trimEnd()}…`;
}

function wrap(value: string, size: number, weight: Weight, maxWidth: number, maxLines: number) {
  const words = value.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  let overflow = false;
  for (let index = 0; index < words.length; index += 1) {
    const candidate = current ? `${current} ${words[index]}` : words[index];
    if (measure(candidate, size, weight) <= maxWidth || !current) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = words[index];
    if (lines.length === maxLines) {
      overflow = true;
      break;
    }
  }
  if (!overflow && current) lines.push(current);
  if (overflow) lines[maxLines - 1] = truncate(`${lines[maxLines - 1]} ${current}`, size, weight, maxWidth);
  return { lines: lines.map((line) => truncate(line, size, weight, maxWidth)), overflow };
}

// Elige el tamaño de letra más grande con el que el texto cabe completo
function fit(value: string, sizes: number[], weight: Weight, maxWidth: number, maxLines: number) {
  for (const size of sizes) {
    const result = wrap(value, size, weight, maxWidth, maxLines);
    // Cabe completo y ninguna palabra quedó cortada con "…"
    const cut = result.lines.some((line) => line.endsWith('…') && !value.trim().endsWith('…'));
    if (!result.overflow && !cut) return { size, lines: result.lines };
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrap(value, size, weight, maxWidth, maxLines).lines };
}

/* ------------------------------------------------------------------ iconos */

const iconCache = new Map<string, string | null>();

// Iconos de Iconify (los mismos identificadores que se usan en Strapi). Si no hay red, se omiten.
// Se usa la API JSON (no el .svg suelto) porque Iconify limita las peticiones sueltas (HTTP 429).
async function iconSvg(id: string | undefined, color: string) {
  if (!id || !/^[a-z0-9-]+:[a-z0-9-]+$/i.test(id)) return null;
  const key = `${id}|${color}`;
  if (iconCache.has(key)) return iconCache.get(key) ?? null;
  const [prefix, name] = id.split(':');
  let svg: string | null = null;
  try {
    const response = await fetch(`https://api.iconify.design/${prefix}.json?icons=${name}`, { signal: AbortSignal.timeout(3000) });
    const set: any = response.ok ? await response.json() : {};
    const realName = set.icons?.[name] ? name : set.aliases?.[name]?.parent;
    const icon = realName ? set.icons?.[realName] : undefined;
    if (icon?.body && !/<script|onload=|href=/i.test(icon.body)) {
      const width = icon.width || set.width || 24;
      const height = icon.height || set.height || 24;
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${String(icon.body).replace(/currentColor/g, color)}</svg>`;
    }
  } catch {
    svg = null;
  }
  // Solo se recuerda el resultado si hubo respuesta (un fallo de red se reintenta la próxima vez)
  if (svg) iconCache.set(key, svg);
  return svg;
}

function placeIcon(svg: string | null, x: number, y: number, size: number, fallback = '') {
  if (!svg) return fallback;
  return svg.replace(/^<svg([^>]*)>/, (_match, attributes: string) => {
    const clean = attributes.replace(/\s(width|height|x|y)="[^"]*"/g, '');
    return `<svg${clean} x="${x}" y="${y}" width="${size}" height="${size}">`;
  });
}

// Pin de ubicación (Lucide, licencia ISC)
const pinIcon = (x: number, y: number, size: number, color = LIME) =>
  `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></g>`;

// Globo de chat (Lucide) como respaldo del ícono de WhatsApp
const chatIcon = (x: number, y: number, size: number, color: string) =>
  `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></g>`;

async function whatsappBadge(x: number, y: number, size: number) {
  const svg = await iconSvg('ic:baseline-whatsapp', INK);
  const inner = size * 0.62;
  const offset = (size - inner) / 2;
  return `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}" fill="${LIME}"/>${placeIcon(svg, x + offset, y + offset, inner, chatIcon(x + offset, y + offset, inner, INK))}`;
}

// Trazo tipo pincel bajo el título
const brush = (x: number, y: number, width: number, color = LIME) =>
  `<path d="M${x} ${y + 10} C ${x + width * 0.3} ${y - 6}, ${x + width * 0.7} ${y - 8}, ${x + width} ${y - 2} L ${x + width - 6} ${y + 6} C ${x + width * 0.65} ${y + 2}, ${x + width * 0.3} ${y + 6}, ${x + 10} ${y + 16} Z" fill="${color}"/>`;

/* ------------------------------------------------------------------ imágenes */

let iconDataUri: string | null = null;
function brandIcon() {
  if (!iconDataUri) {
    const file = path.join(process.cwd(), 'assets', 'markenses-icon.png');
    iconDataUri = `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
  }
  return iconDataUri;
}

// Solo fotos: los videos de la galería no se usan en portadas ni posts
const isVideo = (url: string, mime?: string | null) => /^video\//.test(mime || '') || /\.(mp4|m4v|mov|webm|ogv)(\?|$)/i.test(url);

export function propertyImageUrls(property: SocialProperty) {
  const uploaded = (property.images || [])
    .filter((image) => image?.url && !isVideo(image.url, image.mime))
    .map((image) => image.url);
  if (uploaded.length) return uploaded;
  const external = Array.isArray(property.externalImages) ? property.externalImages : [];
  return external
    .map((item: any) => (typeof item === 'string' ? item : item?.url))
    .filter((url: unknown): url is string => typeof url === 'string' && /^https?:\/\//.test(url));
}

async function readSource(strapi: Core.Strapi, url: string): Promise<Buffer | null> {
  try {
    if (url.startsWith('/uploads/')) {
      const uploads = path.join(strapi.dirs.static.public, 'uploads');
      const file = path.resolve(strapi.dirs.static.public, `.${decodeURIComponent(url.split('?')[0])}`);
      if (!file.startsWith(uploads + path.sep)) return null;
      return await fs.promises.readFile(file);
    }
    if (/^https?:\/\//.test(url)) {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return null;
      const buffer = Buffer.from(await response.arrayBuffer());
      return buffer.length <= 25_000_000 ? buffer : null;
    }
  } catch (error) {
    strapi.log.warn(`[social-images] No se pudo leer ${url}: ${(error as Error).message}`);
  }
  return null;
}

// Foto recortada al tamaño pedido (recorte inteligente hacia la zona con más detalle)
async function photo(strapi: Core.Strapi, url: string | undefined, width: number, height: number) {
  if (!url) return null;
  const source = await readSource(strapi, url);
  if (!source) return null;
  try {
    const buffer = await sharp(source)
      .rotate()
      .resize(width, height, { fit: 'cover', position: sharp.strategy.attention })
      .jpeg({ quality: 86 })
      .toBuffer();
    return `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch (error) {
    strapi.log.warn(`[social-images] Imagen no válida ${url}: ${(error as Error).message}`);
    return null;
  }
}

const background = (dataUri: string | null, width: number, height: number) =>
  dataUri
    ? `<image href="${dataUri}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice"/>`
    : `<rect width="${width}" height="${height}" fill="#1c211b"/>`;

async function toJpeg(svg: string, quality = 82) {
  return sharp(Buffer.from(svg)).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer() as Promise<Buffer>;
}

/* ------------------------------------------------------------------ textos */

const amount = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 2 });

// "Q50,000 por cuerda": símbolo de la moneda + cantidad + descripción opcional
const priceLabel = (property: SocialProperty) => {
  const value = Number(property.price);
  if (property.showPrice === false || !(value > 0)) return '';
  const note = String(property.priceNote || '').trim();
  return `${property.currencySymbol || 'Q'}${amount.format(value)}${note ? ` ${note}` : ''}`;
};

const kicker = (property: SocialProperty) => {
  if (property.availability === 'Vendida') return 'VENDIDO';
  if (property.availability === 'Reservada') return 'RESERVADO';
  return property.category ? `SE VENDE · ${property.category.toUpperCase()}` : 'SE VENDE';
};

const place = (property: SocialProperty) => (property.address || property.location || '').trim();

// 50258998797 -> 58998797 (número local de Guatemala)
const localPhone = (number: string) => {
  const digits = String(number || '').replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('502') ? digits.slice(3) : digits;
};

const logoWidth = (height: number, settings: SocialSettings) =>
  height * (174 / 160) + height * 0.18 + Math.max(measure(settings.siteName, height * 0.5, 800), measure(settings.tagline, height * 0.27, 500));

function logo(x: number, y: number, height: number, settings: SocialSettings, anchor: 'start' | 'end' | 'middle' = 'start') {
  const iconWidth = height * (174 / 160);
  const nameSize = height * 0.5;
  const taglineSize = height * 0.27;
  const gap = height * 0.18;
  const total = logoWidth(height, settings);
  const left = anchor === 'end' ? x - total : anchor === 'middle' ? x - total / 2 : x;
  const textX = left + iconWidth + gap;
  return [
    `<image href="${brandIcon()}" x="${left}" y="${y}" width="${iconWidth}" height="${height}"/>`,
    text(settings.siteName, textX, y + height * 0.56, nameSize, { weight: 800, fill: LIME }),
    text(settings.tagline, textX, y + height * 0.94, taglineSize, { weight: 500, fill: WHITE }),
  ].join('');
}

const defs = (width: number, height: number) => `
  <defs>
    <linearGradient id="fadeLeft" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#050605" stop-opacity=".88"/>
      <stop offset=".55" stop-color="#050605" stop-opacity=".55"/>
      <stop offset="1" stop-color="#050605" stop-opacity=".1"/>
    </linearGradient>
    <linearGradient id="fadeTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#050605" stop-opacity=".7"/>
      <stop offset="1" stop-color="#050605" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fadeBottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#050605" stop-opacity="0"/>
      <stop offset="1" stop-color="#050605" stop-opacity=".95"/>
    </linearGradient>
    <radialGradient id="vignette" cx=".5" cy=".46" r=".72">
      <stop offset="0" stop-color="#050605" stop-opacity=".5"/>
      <stop offset="1" stop-color="#050605" stop-opacity=".92"/>
    </radialGradient>
    <clipPath id="canvas"><rect width="${width}" height="${height}"/></clipPath>
  </defs>`;

/* ------------------------------------------------------------------ plantillas */

// Portada para compartir (Facebook, WhatsApp, X...) de una publicación: 1200x630
export async function renderPropertyOg(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const W = 1200;
  const H = 630;
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[0], W, H);
  const parts: string[] = [background(bg, W, H)];
  parts.push(`<rect width="${W}" height="${H}" fill="url(#fadeLeft)"/>`);
  parts.push(`<rect y="${H - 220}" width="${W}" height="220" fill="url(#fadeBottom)"/>`);
  parts.push(logo(56, 44, 58, settings));

  const left = 56;
  const maxWidth = 760;
  let y = 176;
  parts.push(text(kicker(property), left, y, 24, { weight: 800, fill: LIME }));
  const title = fit(property.title, [66, 58, 50, 44], 800, maxWidth, 3);
  y += 16;
  title.lines.forEach((line) => {
    y += title.size * 1.02;
    parts.push(text(line, left, y, title.size, { weight: 800 }));
  });
  const brushWidth = Math.min(380, Math.max(...title.lines.map((line) => measure(line, title.size, 800))));
  parts.push(brush(left, y + 22, brushWidth));
  y += 76;
  const where = place(property);
  if (where) {
    parts.push(pinIcon(left, y - 26, 30));
    parts.push(text(truncate(where, 28, 700, maxWidth - 44), left + 42, y, 28, { weight: 700 }));
    y += 34;
  }

  const price = priceLabel(property) || 'Consultar precio';
  const priceSize = 30;
  const priceWidth = measure(price, priceSize, 800) + 48;
  const priceY = Math.min(y + 18, H - 150);
  parts.push(`<rect x="${left}" y="${priceY}" width="${priceWidth}" height="58" rx="29" fill="${LIME}"/>`);
  parts.push(text(price, left + 24, priceY + 40, priceSize, { weight: 800, fill: INK }));

  const phone = localPhone(settings.whatsappNumber);
  if (phone) {
    parts.push(await whatsappBadge(left, H - 78, 46));
    parts.push(text(`WhatsApp ${phone}`, left + 60, H - 44, 28, { weight: 700 }));
  }
  const cta = 'Ver publicación';
  parts.push(text(cta, W - 92, H - 44, 24, { weight: 700, fill: LIME, anchor: 'end' }));
  parts.push(`<path d="M${W - 80} ${H - 53} h22 m-8 -8 l8 8 l-8 8" fill="none" stroke="${LIME}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`);

  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(W, H)}<g clip-path="url(#canvas)">${parts.join('')}</g></svg>`);
}

// Portada para compartir de la página principal: 1200x630
export async function renderHomeOg(strapi: Core.Strapi, settings: SocialSettings, featured?: SocialProperty) {
  const W = 1200;
  const H = 630;

  // Si en Strapi se cargó una imagen para compartir, se respeta (solo se adapta a 1200x630 sin recortarla)
  if (settings.socialImageUrl) {
    const source = await readSource(strapi, settings.socialImageUrl);
    if (source) {
      try {
        return (await sharp(source)
          .rotate()
          .resize(W, H, { fit: 'contain', background: INK })
          .flatten({ background: INK })
          .jpeg({ quality: 82, mozjpeg: true })
          .toBuffer()) as Buffer;
      } catch {
        // Imagen no válida: se genera la portada automática
      }
    }
  }

  const bg = await photo(strapi, featured ? propertyImageUrls(featured)[0] : undefined, W, H);
  const parts: string[] = [background(bg, W, H)];
  parts.push(`<rect width="${W}" height="${H}" fill="url(#fadeLeft)"/>`);
  parts.push(`<rect y="${H - 260}" width="${W}" height="260" fill="url(#fadeBottom)"/>`);
  parts.push(logo(56, 48, 70, settings));
  parts.push(text('¿Deseas comprar', 56, 268, 76, { weight: 800 }));
  parts.push(text('o vender?', 56, 350, 76, { weight: 800 }));
  parts.push(brush(60, 382, 360));
  parts.push(text('¡Contáctanos!', 56, 452, 34, { weight: 800, fill: LIME }));
  parts.push(text(`Cobertura en ${settings.location}`, 56, 496, 30, { weight: 500 }));
  const phone = localPhone(settings.whatsappNumber);
  if (phone) {
    parts.push(await whatsappBadge(56, H - 92, 56));
    parts.push(text(phone, 128, H - 48, 44, { weight: 800 }));
  }
  parts.push(text('Terrenos · Casas · Vehículos · Muebles', W - 56, H - 48, 26, { weight: 700, fill: LIME, anchor: 'end' }));
  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(W, H)}<g clip-path="url(#canvas)">${parts.join('')}</g></svg>`);
}

// Tarjeta de foto inclinada con borde verde
const card = (dataUri: string, x: number, y: number, width: number, height: number, angle: number, id: string) => `
  <g transform="rotate(${angle} ${x + width / 2} ${y + height / 2})">
    <rect x="${x - 4}" y="${y + 10}" width="${width + 8}" height="${height + 8}" rx="26" fill="#000" fill-opacity=".35"/>
    <clipPath id="${id}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="22"/></clipPath>
    <image href="${dataUri}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>
    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="22" fill="none" stroke="${LIME}" stroke-width="7"/>
  </g>`;

// Plantilla 1 · Impacto: anuncio con toda la información sobre la primera foto
async function coverImpacto(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const S = 1080;
  const urls = propertyImageUrls(property);
  const [bg, side1, side2] = await Promise.all([
    photo(strapi, urls[0], S, S),
    photo(strapi, urls[1], 400, 280),
    photo(strapi, urls[2], 400, 280),
  ]);
  const sides = [side1, side2].filter(Boolean) as string[];
  const parts: string[] = [background(bg, S, S)];
  parts.push(`<rect width="${S}" height="${S}" fill="#000" fill-opacity=".18"/>`);
  parts.push(`<rect width="${S}" height="${S}" fill="url(#fadeLeft)"/>`);
  parts.push(`<rect width="${S}" height="300" fill="url(#fadeTop)"/>`);
  parts.push(`<rect y="${S - 380}" width="${S}" height="380" fill="url(#fadeBottom)"/>`);

  const left = 64;
  const maxWidth = sides.length ? 530 : 900;
  const limit = 820; // a partir de aquí va el bloque de contacto
  parts.push(logo(left, 60, 78, settings));

  let y = 250;
  parts.push(text(kicker(property), left, y, 30, { weight: 800, fill: LIME }));
  const title = fit(property.title, [104, 92, 80, 70, 62], 800, maxWidth, 3);
  y += 12;
  title.lines.forEach((line) => {
    y += title.size * 0.98;
    parts.push(text(line, left, y, title.size, { weight: 800 }));
  });
  const brushWidth = Math.min(480, Math.max(...title.lines.map((line) => measure(line, title.size, 800))));
  parts.push(brush(left + 6, y + 26, brushWidth));
  y += 90;

  const where = place(property);
  if (where) {
    const location = wrap(where, 38, 800, maxWidth, 2);
    location.lines.forEach((line, index) => {
      parts.push(text(line, left, y + index * 46, 38, { weight: 800, fill: LIME }));
    });
    y += location.lines.length * 46 + 6;
  }

  // Datos principales en recuadros (icono + valor), como en Strapi
  const pills: { label: string; icon?: string; fill?: boolean }[] = (property.specifications || [])
    .filter((item) => item?.value)
    .slice(0, 3)
    .map((item) => ({ label: String(item.value), icon: item.icon }));
  const price = priceLabel(property);
  if (price) pills.push({ label: price, fill: true });
  const pillHeight = 74;
  for (const pill of pills) {
    if (y + pillHeight > limit) break;
    const size = pill.fill ? 36 : 32;
    const weight: Weight = pill.fill ? 800 : 700;
    const hasIcon = Boolean(pill.icon) && !pill.fill;
    const textX = left + (hasIcon ? 82 : 30);
    const label = truncate(pill.label, size, weight, maxWidth - (textX - left) - 30);
    const width = textX - left + measure(label, size, weight) + 30;
    if (pill.fill) {
      parts.push(`<rect x="${left}" y="${y}" width="${width}" height="${pillHeight}" rx="22" fill="${LIME}"/>`);
    } else {
      parts.push(`<rect x="${left}" y="${y}" width="${width}" height="${pillHeight}" rx="22" fill="#050605" fill-opacity=".45" stroke="${LIME}" stroke-width="3"/>`);
    }
    if (hasIcon) parts.push(placeIcon(await iconSvg(pill.icon, LIME), left + 26, y + 17, 40));
    parts.push(text(label, textX, y + 49, size, { weight, fill: pill.fill ? INK : WHITE }));
    y += pillHeight + 20;
  }

  // Fotos 2 y 3 como tarjetas inclinadas a la derecha
  if (sides.length === 1) parts.push(card(sides[0], 640, 380, 380, 280, 3, 'side1'));
  if (sides.length === 2) {
    parts.push(card(sides[0], 652, 250, 370, 260, -3, 'side1'));
    parts.push(card(sides[1], 622, 540, 370, 260, 4, 'side2'));
  }

  // Contacto
  const phone = localPhone(settings.whatsappNumber);
  parts.push(text('¡Contáctanos!', left + 118, 900, 40, { weight: 800, fill: LIME }));
  if (phone) {
    parts.push(await whatsappBadge(left, 922, 96));
    parts.push(text(phone, left + 118, 1002, 88, { weight: 700 }));
  }
  parts.push(logo(S - 64, 930, 82, settings, 'end'));

  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${defs(S, S)}<g clip-path="url(#canvas)">${parts.join('')}</g></svg>`, 86);
}

// Plantilla 1 · Impacto: foto completa con franja inferior de contacto y logo
async function photoImpacto(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
  const S = 1080;
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[index], S, S);
  const band = 176;
  const top = S - band;
  const parts: string[] = [background(bg, S, S)];
  parts.push(`<rect y="${top - 140}" width="${S}" height="140" fill="url(#fadeBottom)" fill-opacity=".6"/>`);

  // Etiqueta superior
  const label = kicker(property);
  const labelWidth = measure(label, 24, 800) + 44;
  parts.push(`<rect x="40" y="40" width="${labelWidth}" height="52" rx="26" fill="${LIME}"/>`);
  parts.push(text(label, 62, 75, 24, { weight: 800, fill: INK }));

  // Franja inferior
  parts.push(`<rect y="${top}" width="${S}" height="${band}" fill="${INK}" fill-opacity=".96"/>`);
  parts.push(`<rect y="${top}" width="${S}" height="7" fill="${LIME}"/>`);
  parts.push(logo(40, top + 46, 84, settings));

  const phone = localPhone(settings.whatsappNumber);
  const right = S - 40;
  let infoRight = right;
  if (phone) {
    const phoneWidth = measure(phone, 50, 800);
    parts.push(text(phone, right, top + 122, 50, { weight: 800, anchor: 'end' }));
    parts.push(await whatsappBadge(right - phoneWidth - 72, top + 80, 58));
    parts.push(text('¡Contáctanos!', right, top + 64, 26, { weight: 800, fill: LIME, anchor: 'end' }));
    infoRight = right - phoneWidth - 100;
  }

  const logoWidth = 84 * (174 / 160) + 15 + Math.max(measure(settings.siteName, 42, 800), measure(settings.tagline, 23, 500));
  const infoLeft = 40 + logoWidth + 40;
  const infoWidth = infoRight - infoLeft;
  if (infoWidth > 160) {
    parts.push(`<rect x="${infoLeft - 22}" y="${top + 40}" width="2" height="100" fill="#ffffff" fill-opacity=".2"/>`);
    const where = place(property);
    const title = fit(property.title, [28, 25, 22], 800, infoWidth, where ? 2 : 3);
    const lineHeight = title.size * 1.12;
    let y = top + 30 + (where ? (3 - title.lines.length) * 12 : (4 - title.lines.length) * lineHeight * 0.5);
    title.lines.forEach((line) => {
      y += lineHeight;
      parts.push(text(line, infoLeft, y, title.size, { weight: 800 }));
    });
    if (where) {
      y += 34;
      parts.push(pinIcon(infoLeft, y - 20, 24));
      parts.push(text(truncate(where, 21, 700, infoWidth - 32), infoLeft + 32, y, 21, { weight: 700, fill: LIME }));
    }
  }

  return toJpeg(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${defs(S, S)}<g clip-path="url(#canvas)">${parts.join('')}</g></svg>`, 86);
}

/* ------------------------------------------------------------------ plantillas de posts */

const SQUARE = 1080;
const squareSvg = (parts: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SQUARE}" height="${SQUARE}" viewBox="0 0 ${SQUARE} ${SQUARE}">${defs(SQUARE, SQUARE)}<g clip-path="url(#canvas)">${parts.join('')}</g></svg>`;

const CREAM = '#f7f7f4';
const GRAY = '#5b5f58';

const specValues = (property: SocialProperty, count: number) =>
  (property.specifications || []).filter((item) => item?.value).slice(0, count).map((item) => ({ label: String(item.value), icon: item.icon }));

const roundedImage = (dataUri: string, x: number, y: number, width: number, height: number, radius: number, id: string) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}"/></clipPath><image href="${dataUri}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;

// Botón con WhatsApp + número
async function phoneButton(x: number, y: number, phone: string, options: { height?: number; fill?: string; color?: string; anchor?: 'start' | 'end' | 'middle' } = {}) {
  const { height = 76, fill = INK, color = WHITE, anchor = 'start' } = options;
  const size = height * 0.46;
  const badge = height - 16;
  const width = 8 + badge + 16 + measure(phone, size, 800) + 30;
  const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
  return {
    width,
    svg: `<rect x="${left}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}"/>${await whatsappBadge(left + 8, y + 8, badge)}${text(phone, left + 8 + badge + 16, y + height / 2 + size * 0.36, size, { weight: 800, fill: color })}`,
  };
}

/* 2 · Editorial: foto arriba y ficha clara tipo revista */
async function coverEditorial(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const urls = propertyImageUrls(property);
  const photoHeight = 600;
  const bg = await photo(strapi, urls[0], SQUARE, photoHeight);
  const parts: string[] = [`<rect width="${SQUARE}" height="${SQUARE}" fill="${CREAM}"/>`];
  parts.push(bg ? `<image href="${bg}" x="0" y="0" width="${SQUARE}" height="${photoHeight}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${SQUARE}" height="${photoHeight}" fill="#1c211b"/>`);
  parts.push(`<rect width="${SQUARE}" height="240" fill="url(#fadeTop)"/>`);
  parts.push(logo(56, 48, 70, settings));
  const label = kicker(property);
  const labelWidth = measure(label, 22, 800, 0.12) + 48;
  parts.push(`<rect x="${SQUARE - 56 - labelWidth}" y="56" width="${labelWidth}" height="50" fill="${LIME}"/>`);
  parts.push(text(label, SQUARE - 56 - labelWidth / 2, 89, 22, { weight: 800, fill: INK, anchor: 'middle', spacing: 0.12 }));
  parts.push(`<rect x="0" y="${photoHeight}" width="300" height="12" fill="${LIME}"/>`);

  const left = 56;
  const columnWidth = 600;
  let y = photoHeight + 96;
  const title = fit(property.title, [58, 52, 46, 40], 800, columnWidth, 2);
  title.lines.forEach((line, index) => {
    parts.push(text(line, left, y + index * title.size * 1.08, title.size, { weight: 800, fill: INK }));
  });
  y += (title.lines.length - 1) * title.size * 1.08 + 56;
  const where = place(property);
  if (where) {
    parts.push(pinIcon(left, y - 24, 28, INK));
    parts.push(text(truncate(where, 26, 700, columnWidth - 40), left + 40, y, 26, { weight: 700, fill: '#3d413b' }));
    y += 54;
  }
  specValues(property, 3).forEach((spec, index) => {
    const rowY = y + index * 42;
    if (rowY > SQUARE - 40) return;
    parts.push(`<rect x="${left}" y="${rowY - 16}" width="12" height="12" fill="${LIME}"/>`);
    parts.push(text(truncate(spec.label, 24, 500, columnWidth - 30), left + 26, rowY, 24, { weight: 500, fill: GRAY }));
  });

  // Columna derecha: precio y contacto
  const right = SQUARE - 56;
  const colX = right - 300;
  parts.push(`<rect x="${colX - 34}" y="${photoHeight + 60}" width="1.5" height="380" fill="#d9dbd4"/>`);
  const price = priceLabel(property);
  parts.push(text('PRECIO', colX, photoHeight + 100, 18, { weight: 800, fill: GRAY, spacing: 0.18 }));
  const priceText = price || 'Consúltalo hoy';
  parts.push(text(priceText, colX, photoHeight + 152, fit(priceText, [46, 40, 34, 30], 800, 300, 1).size, { weight: 800, fill: INK }));
  parts.push(text('Agenda tu visita', colX, photoHeight + 236, 26, { weight: 800, fill: INK }));
  parts.push(text('Te respondemos en minutos', colX, photoHeight + 270, 20, { weight: 500, fill: GRAY }));
  const phone = localPhone(settings.whatsappNumber);
  if (phone) parts.push((await phoneButton(colX, photoHeight + 300, phone, { height: 76 })).svg);
  if (settings.website) parts.push(text(settings.website, colX, photoHeight + 432, 20, { weight: 700, fill: GRAY }));
  return toJpeg(squareSvg(parts), 86);
}

async function photoEditorial(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
  const urls = propertyImageUrls(property);
  const margin = 48;
  const photoHeight = 820;
  const bg = await photo(strapi, urls[index], SQUARE - margin * 2, photoHeight);
  const parts: string[] = [`<rect width="${SQUARE}" height="${SQUARE}" fill="${CREAM}"/>`];
  if (bg) parts.push(`<image href="${bg}" x="${margin}" y="${margin}" width="${SQUARE - margin * 2}" height="${photoHeight}" preserveAspectRatio="xMidYMid slice"/>`);
  parts.push(`<rect x="${margin}" y="${margin + photoHeight}" width="200" height="10" fill="${LIME}"/>`);
  const label = kicker(property);
  const labelWidth = measure(label, 20, 800, 0.12) + 40;
  parts.push(`<rect x="${margin + 24}" y="${margin + 24}" width="${labelWidth}" height="44" fill="${INK}"/>`);
  parts.push(text(label, margin + 24 + labelWidth / 2, margin + 53, 20, { weight: 800, fill: LIME, anchor: 'middle', spacing: 0.12 }));
  const logoHeight = 50;
  const capsuleWidth = logoWidth(logoHeight, settings) + 40;
  parts.push(`<rect x="${SQUARE - margin - 24 - capsuleWidth}" y="${margin + 24}" width="${capsuleWidth}" height="${logoHeight + 28}" fill="${INK}" fill-opacity=".88"/>`);
  parts.push(logo(SQUARE - margin - 44, margin + 38, logoHeight, settings, 'end'));

  const phone = localPhone(settings.whatsappNumber);
  let infoWidth = SQUARE - margin * 2;
  if (phone) {
    const button = await phoneButton(SQUARE - margin, 928, phone, { height: 72, anchor: 'end' });
    parts.push(button.svg);
    infoWidth -= button.width + 30;
  }
  parts.push(text(truncate(property.title, 30, 800, infoWidth), margin, 956, 30, { weight: 800, fill: INK }));
  const where = place(property);
  if (where) {
    parts.push(pinIcon(margin, 974, 24, INK));
    parts.push(text(truncate(where, 22, 700, infoWidth - 34), margin + 34, 994, 22, { weight: 700, fill: GRAY }));
  }
  return toJpeg(squareSvg(parts), 86);
}

/* 3 · Oportunidad: cinta, bloque verde y sello con el precio */
const ribbon = (label: string) => {
  const size = 26;
  const cx = SQUARE - 150;
  const cy = 150;
  return `<g transform="rotate(45 ${cx} ${cy})"><rect x="${cx - 330}" y="${cy - 34}" width="660" height="68" fill="${LIME}"/><rect x="${cx - 330}" y="${cy + 30}" width="660" height="4" fill="#000" fill-opacity=".2"/>${text(label, cx, cy + size * 0.36, size, { weight: 800, fill: INK, anchor: 'middle', spacing: 0.14 })}</g>`;
};

function seal(cx: number, cy: number, radius: number, top: string, main: string) {
  const parts = [
    `<circle cx="${cx}" cy="${cy + 8}" r="${radius}" fill="#000" fill-opacity=".35"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${INK}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${radius - 12}" fill="none" stroke="${LIME}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`,
    text(top, cx, cy - radius * 0.3, radius * 0.15, { weight: 800, fill: LIME, anchor: 'middle', spacing: 0.16 }),
  ];
  const fitted = fit(main, [radius * 0.34, radius * 0.29, radius * 0.24, radius * 0.2], 800, radius * 1.4, 2);
  const lineHeight = fitted.size * 1.05;
  const startY = cy + fitted.size * 0.4 - ((fitted.lines.length - 1) * lineHeight) / 2 + radius * 0.08;
  fitted.lines.forEach((line, index) => parts.push(text(line, cx, startY + index * lineHeight, fitted.size, { weight: 800, anchor: 'middle' })));
  return parts.join('');
}

async function coverOportunidad(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[0], SQUARE, SQUARE);
  const parts: string[] = [background(bg, SQUARE, SQUARE)];
  parts.push(`<rect width="${SQUARE}" height="${SQUARE}" fill="#000" fill-opacity=".12"/>`);
  parts.push(`<rect width="${SQUARE}" height="280" fill="url(#fadeTop)"/>`);
  parts.push(logo(56, 52, 74, settings));
  if (property.availability !== 'Vendida') parts.push(ribbon('¡OPORTUNIDAD!'));

  // Barra inferior de contacto
  const barTop = 912;
  parts.push(`<rect y="${barTop}" width="${SQUARE}" height="${SQUARE - barTop}" fill="${INK}"/>`);
  parts.push(text('¡ESCRÍBENOS HOY!', 56, barTop + 70, 26, { weight: 800, fill: LIME, spacing: 0.1 }));
  parts.push(text('Agenda tu visita sin compromiso', 56, barTop + 110, 24, { weight: 500, opacity: 0.8 }));
  const phone = localPhone(settings.whatsappNumber);
  if (phone) {
    parts.push(await whatsappBadge(SQUARE - 56 - measure(phone, 64, 800) - 100, barTop + 42, 84));
    parts.push(text(phone, SQUARE - 56, barTop + 108, 64, { weight: 800, anchor: 'end' }));
  }

  // Bloque verde con la información (crece hacia arriba)
  const blockWidth = 720;
  const inner = blockWidth - 112;
  const title = fit(property.title, [74, 64, 56, 48], 800, inner, 3);
  const where = place(property);
  const lineHeight = title.size * 1.02;
  const blockHeight = 56 + 24 + 20 + title.lines.length * lineHeight + (where ? 60 : 0) + 48;
  const blockTop = barTop - blockHeight;
  parts.push(`<rect x="0" y="${blockTop}" width="${blockWidth}" height="${blockHeight}" fill="${LIME}"/>`);
  parts.push(`<path d="M${blockWidth} ${blockTop} L${blockWidth + 64} ${blockTop} L${blockWidth} ${barTop} Z" fill="${LIME}"/>`);
  let y = blockTop + 56 + 24;
  parts.push(text(kicker(property), 56, y, 24, { weight: 800, fill: INK, spacing: 0.12 }));
  y += 20;
  title.lines.forEach((line) => {
    y += lineHeight;
    parts.push(text(line, 56, y, title.size, { weight: 800, fill: INK }));
  });
  if (where) {
    y += 56;
    parts.push(pinIcon(56, y - 26, 30, INK));
    parts.push(text(truncate(where, 28, 700, inner - 44), 98, y, 28, { weight: 700, fill: INK }));
  }

  // Sello circular: precio o primer dato destacado
  const price = priceLabel(property);
  const spec = specValues(property, 1)[0];
  parts.push(seal(SQUARE - 196, Math.min(Math.max(360, blockTop - 40), blockTop - 20), 150, price || !spec ? 'PRECIO' : 'DESTACADO', price || spec?.label || 'Consúltalo'));
  return toJpeg(squareSvg(parts), 86);
}

async function photoOportunidad(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[index], SQUARE, SQUARE);
  const parts: string[] = [background(bg, SQUARE, SQUARE)];
  if (property.availability !== 'Vendida') parts.push(ribbon('¡OPORTUNIDAD!'));
  const band = 160;
  const top = SQUARE - band;
  parts.push(`<rect y="${top}" width="${SQUARE}" height="${band}" fill="${LIME}"/>`);
  const phone = localPhone(settings.whatsappNumber);
  let infoWidth = SQUARE - 112;
  if (phone) {
    const button = await phoneButton(SQUARE - 48, top + 42, phone, { height: 76, anchor: 'end' });
    parts.push(button.svg);
    infoWidth -= button.width + 20;
  }
  parts.push(text(kicker(property), 56, top + 50, 20, { weight: 800, fill: INK, spacing: 0.12 }));
  parts.push(text(truncate(property.title, 32, 800, infoWidth), 56, top + 92, 32, { weight: 800, fill: INK }));
  const where = place(property);
  if (where) parts.push(text(truncate(where, 22, 700, infoWidth), 56, top + 128, 22, { weight: 700, fill: INK, opacity: 0.75 }));
  const logoHeight = 56;
  parts.push(`<rect x="36" y="36" width="${logoWidth(logoHeight, settings) + 40}" height="${logoHeight + 32}" rx="${(logoHeight + 32) / 2}" fill="${INK}" fill-opacity=".88"/>`);
  parts.push(logo(56, 52, logoHeight, settings));
  return toJpeg(squareSvg(parts), 86);
}

/* 4 · Mosaico: collage de fotos y ficha oscura */
async function coverMosaico(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const urls = propertyImageUrls(property);
  const gap = 16;
  const pad = 40;
  const top = 40;
  const collageHeight = 560;
  const hasSides = urls.length >= 3;
  const mainWidth = hasSides ? 640 : SQUARE - pad * 2;
  const sideWidth = SQUARE - pad * 2 - mainWidth - gap;
  const sideHeight = (collageHeight - gap) / 2;
  const [main, side1, side2] = await Promise.all([
    photo(strapi, urls[0], mainWidth, collageHeight),
    hasSides ? photo(strapi, urls[1], sideWidth, sideHeight) : Promise.resolve(null),
    hasSides ? photo(strapi, urls[2], sideWidth, sideHeight) : Promise.resolve(null),
  ]);
  const parts: string[] = [`<rect width="${SQUARE}" height="${SQUARE}" fill="${INK}"/>`];
  parts.push(main ? roundedImage(main, pad, top, mainWidth, collageHeight, 22, 'm0') : `<rect x="${pad}" y="${top}" width="${mainWidth}" height="${collageHeight}" rx="22" fill="#1c211b"/>`);
  if (side1) parts.push(roundedImage(side1, pad + mainWidth + gap, top, sideWidth, sideHeight, 22, 'm1'));
  if (side2) parts.push(roundedImage(side2, pad + mainWidth + gap, top + sideHeight + gap, sideWidth, sideHeight, 22, 'm2'));
  if (urls.length > 3 && side2) {
    const extra = `+${urls.length - 3} fotos`;
    const width = measure(extra, 22, 800) + 36;
    parts.push(`<rect x="${SQUARE - pad - width - 16}" y="${top + collageHeight - 62}" width="${width}" height="46" rx="23" fill="${INK}" fill-opacity=".85"/>`);
    parts.push(text(extra, SQUARE - pad - 16 - width / 2, top + collageHeight - 31, 22, { weight: 800, anchor: 'middle' }));
  }
  const label = kicker(property);
  const labelWidth = measure(label, 22, 800, 0.1) + 44;
  parts.push(`<rect x="${pad + 20}" y="${top + 20}" width="${labelWidth}" height="50" rx="25" fill="${LIME}"/>`);
  parts.push(text(label, pad + 20 + labelWidth / 2, top + 53, 22, { weight: 800, fill: INK, anchor: 'middle', spacing: 0.1 }));

  // Ficha
  const infoTop = top + collageHeight + 40;
  const columnWidth = 620;
  let y = infoTop;
  const title = fit(property.title, [56, 50, 44, 38], 800, columnWidth, 2);
  title.lines.forEach((line) => {
    y += title.size * 1.04;
    parts.push(text(line, pad, y, title.size, { weight: 800 }));
  });
  const where = place(property);
  if (where) {
    y += 48;
    parts.push(pinIcon(pad, y - 24, 28));
    parts.push(text(truncate(where, 26, 700, columnWidth - 40), pad + 40, y, 26, { weight: 700, fill: LIME }));
  }
  y += 30;
  let x = pad;
  for (const spec of specValues(property, 3)) {
    const size = 22;
    const hasIcon = Boolean(spec.icon);
    const label = truncate(spec.label, size, 700, columnWidth - 90);
    const width = (hasIcon ? 58 : 22) + measure(label, size, 700) + 22;
    if (x + width > pad + columnWidth) {
      x = pad;
      y += 64;
    }
    if (y + 52 > SQUARE - 36) break;
    parts.push(`<rect x="${x}" y="${y}" width="${width}" height="52" rx="26" fill="none" stroke="#ffffff" stroke-opacity=".3" stroke-width="2"/>`);
    if (hasIcon) parts.push(placeIcon(await iconSvg(spec.icon, LIME), x + 18, y + 12, 28));
    parts.push(text(label, x + (hasIcon ? 58 : 22), y + 34, size, { weight: 700 }));
    x += width + 12;
  }

  // Columna derecha
  const colX = pad + columnWidth + 44;
  const colWidth = SQUARE - pad - colX;
  parts.push(`<rect x="${colX - 22}" y="${infoTop + 4}" width="1.5" height="${SQUARE - infoTop - 44}" fill="#ffffff" fill-opacity=".18"/>`);
  parts.push(logo(colX, infoTop + 4, 54, settings));
  const price = priceLabel(property);
  parts.push(text('PRECIO', colX, infoTop + 126, 18, { weight: 800, fill: LIME, spacing: 0.18 }));
  const priceText = price || 'Consúltalo';
  parts.push(text(priceText, colX, infoTop + 172, fit(priceText, [40, 34, 30, 26], 800, colWidth, 1).size, { weight: 800 }));
  parts.push(text('Agenda tu visita', colX, infoTop + 262, 24, { weight: 800 }));
  parts.push(text('Te respondemos en minutos', colX, infoTop + 294, 19, { weight: 500, opacity: 0.7 }));
  const phone = localPhone(settings.whatsappNumber);
  if (phone) {
    const size = fit(phone, [34, 30, 26], 800, colWidth - 70, 1).size;
    parts.push(await whatsappBadge(colX, SQUARE - 104, 56));
    parts.push(text(phone, colX + 70, SQUARE - 64, size, { weight: 800 }));
  }
  return toJpeg(squareSvg(parts), 86);
}

async function photoMosaico(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
  const urls = propertyImageUrls(property);
  const pad = 40;
  const photoHeight = 830;
  const bg = await photo(strapi, urls[index], SQUARE - pad * 2, photoHeight);
  const parts: string[] = [`<rect width="${SQUARE}" height="${SQUARE}" fill="${INK}"/>`];
  if (bg) parts.push(roundedImage(bg, pad, pad, SQUARE - pad * 2, photoHeight, 22, 'p0'));
  const counter = `FOTO ${index + 1} DE ${urls.length}`;
  const counterWidth = measure(counter, 18, 800, 0.12) + 36;
  parts.push(`<rect x="${SQUARE - pad - 20 - counterWidth}" y="${pad + 20}" width="${counterWidth}" height="42" rx="21" fill="${INK}" fill-opacity=".82"/>`);
  parts.push(text(counter, SQUARE - pad - 20 - counterWidth / 2, pad + 47, 18, { weight: 800, anchor: 'middle', spacing: 0.12 }));
  const footerTop = pad + photoHeight;
  parts.push(logo(pad, footerTop + 52, 70, settings));
  const phone = localPhone(settings.whatsappNumber);
  const right = SQUARE - pad;
  let infoRight = right;
  if (phone) {
    const size = 40;
    parts.push(text(phone, right, footerTop + 106, size, { weight: 800, anchor: 'end' }));
    parts.push(await whatsappBadge(right - measure(phone, size, 800) - 66, footerTop + 68, 52));
    infoRight = right - measure(phone, size, 800) - 90;
  }
  const infoLeft = pad + logoWidth(70, settings) + 40;
  const infoWidth = infoRight - infoLeft;
  if (infoWidth > 160) {
    parts.push(text(truncate(property.title, 26, 800, infoWidth), infoLeft, footerTop + 86, 26, { weight: 800 }));
    const where = place(property);
    if (where) parts.push(text(truncate(where, 20, 700, infoWidth), infoLeft, footerTop + 118, 20, { weight: 700, fill: LIME }));
  }
  return toJpeg(squareSvg(parts), 86);
}

/* 5 · Elegante: composición centrada con marco fino */
async function coverElegante(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[0], SQUARE, SQUARE);
  const center = SQUARE / 2;
  const parts: string[] = [background(bg, SQUARE, SQUARE)];
  parts.push(`<rect width="${SQUARE}" height="${SQUARE}" fill="url(#vignette)"/>`);
  parts.push(`<rect x="36" y="36" width="${SQUARE - 72}" height="${SQUARE - 72}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.5"/>`);
  parts.push(logo(center, 86, 70, settings, 'middle'));

  const label = kicker(property);
  const labelWidth = measure(label, 22, 800, 0.24);
  let y = 300;
  parts.push(text(label, center, y, 22, { weight: 800, fill: LIME, anchor: 'middle', spacing: 0.24 }));
  parts.push(`<rect x="${center - labelWidth / 2 - 90}" y="${y - 9}" width="64" height="2" fill="${LIME}"/>`);
  parts.push(`<rect x="${center + labelWidth / 2 + 26}" y="${y - 9}" width="64" height="2" fill="${LIME}"/>`);
  const title = fit(property.title, [86, 76, 66, 58], 800, 880, 3);
  y += 26;
  title.lines.forEach((line) => {
    y += title.size * 1.02;
    parts.push(text(line, center, y, title.size, { weight: 800, anchor: 'middle' }));
  });
  const where = place(property);
  if (where) {
    y += 58;
    const value = truncate(where, 30, 500, 820);
    const width = measure(value, 30, 500);
    parts.push(pinIcon(center - width / 2 - 22, y - 26, 30));
    parts.push(text(value, center + 18, y, 30, { weight: 500, anchor: 'middle' }));
  }
  const specs = specValues(property, 3).map((spec) => spec.label);
  if (specs.length) {
    y += 52;
    parts.push(text(truncate(specs.join('  ·  '), 24, 700, 860), center, y, 24, { weight: 700, fill: LIME, anchor: 'middle' }));
  }
  const price = priceLabel(property);
  if (price && y < 740) {
    y += 76;
    parts.push(text(price, center, y, 54, { weight: 800, anchor: 'middle' }));
  }

  // Llamado a la acción y contacto
  const ctaLabel = 'AGENDA TU VISITA';
  const ctaWidth = measure(ctaLabel, 26, 800, 0.14) + 96;
  const ctaY = 830;
  parts.push(`<rect x="${center - ctaWidth / 2}" y="${ctaY}" width="${ctaWidth}" height="72" rx="36" fill="${LIME}"/>`);
  parts.push(text(ctaLabel, center, ctaY + 46, 26, { weight: 800, fill: INK, anchor: 'middle', spacing: 0.14 }));
  const phone = localPhone(settings.whatsappNumber);
  if (phone) {
    const size = 40;
    const width = 52 + 16 + measure(phone, size, 800);
    parts.push(await whatsappBadge(center - width / 2, 942, 52));
    parts.push(text(phone, center - width / 2 + 68, 982, size, { weight: 800 }));
  }
  return toJpeg(squareSvg(parts), 86);
}

async function photoElegante(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
  const urls = propertyImageUrls(property);
  const bg = await photo(strapi, urls[index], SQUARE, SQUARE);
  const center = SQUARE / 2;
  const parts: string[] = [background(bg, SQUARE, SQUARE)];
  parts.push(`<rect y="${SQUARE - 360}" width="${SQUARE}" height="360" fill="url(#fadeBottom)"/>`);
  parts.push(`<rect x="36" y="36" width="${SQUARE - 72}" height="${SQUARE - 72}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>`);
  // Tarjeta flotante centrada
  const cardWidth = 900;
  const cardHeight = 150;
  const cardX = center - cardWidth / 2;
  const cardY = SQUARE - 72 - cardHeight;
  parts.push(`<rect x="${cardX}" y="${cardY}" width="${cardWidth}" height="${cardHeight}" rx="28" fill="${INK}" fill-opacity=".9" stroke="${LIME}" stroke-opacity=".7" stroke-width="2"/>`);
  parts.push(logo(cardX + 34, cardY + 40, 70, settings));
  const phone = localPhone(settings.whatsappNumber);
  const right = cardX + cardWidth - 34;
  let infoRight = right;
  if (phone) {
    parts.push(text(phone, right, cardY + 100, 40, { weight: 800, anchor: 'end' }));
    parts.push(text('ESCRÍBENOS', right, cardY + 56, 18, { weight: 800, fill: LIME, anchor: 'end', spacing: 0.2 }));
    infoRight = right - measure(phone, 40, 800) - 34;
  }
  const infoLeft = cardX + 34 + logoWidth(70, settings) + 34;
  const infoWidth = infoRight - infoLeft;
  if (infoWidth > 140) {
    parts.push(`<rect x="${infoLeft - 18}" y="${cardY + 34}" width="1.5" height="${cardHeight - 68}" fill="#ffffff" fill-opacity=".2"/>`);
    parts.push(text(truncate(property.title, 24, 800, infoWidth), infoLeft, cardY + 72, 24, { weight: 800 }));
    const where = place(property);
    if (where) parts.push(text(truncate(where, 19, 700, infoWidth), infoLeft, cardY + 104, 19, { weight: 700, fill: LIME }));
  }
  // Etiqueta superior centrada
  const label = kicker(property);
  const labelWidth = measure(label, 20, 800, 0.2) + 48;
  parts.push(`<rect x="${center - labelWidth / 2}" y="70" width="${labelWidth}" height="46" rx="23" fill="${INK}" fill-opacity=".75"/>`);
  parts.push(text(label, center, 100, 20, { weight: 800, fill: LIME, anchor: 'middle', spacing: 0.2 }));
  return toJpeg(squareSvg(parts), 86);
}

export const POST_TEMPLATES = [
  { id: 1, name: 'Impacto' },
  { id: 2, name: 'Editorial' },
  { id: 3, name: 'Oportunidad' },
  { id: 4, name: 'Mosaico' },
  { id: 5, name: 'Elegante' },
];

const covers = [coverImpacto, coverEditorial, coverOportunidad, coverMosaico, coverElegante];
const photos = [photoImpacto, photoEditorial, photoOportunidad, photoMosaico, photoElegante];

// Post n (1 = anuncio, 2..N = cada foto) con la plantilla elegida (1..5)
export function renderPost(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number, template = 1) {
  const position = Math.min(Math.max(Math.trunc(template) || 1, 1), POST_TEMPLATES.length) - 1;
  return index === 1 ? covers[position](strapi, property, settings) : photos[position](strapi, property, settings, index - 1);
}
