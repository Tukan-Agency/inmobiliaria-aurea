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
};

export type SocialProperty = {
  title: string;
  slug: string;
  category?: string;
  availability?: string;
  price?: number | string | null;
  showPrice?: boolean;
  location?: string;
  address?: string;
  updatedAt?: string;
  images?: { url: string }[];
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

const measure = (value: string, size: number, weight: Weight = 800) => loadFonts()[weight].getAdvanceWidth(value, size);

type TextOptions = { weight?: Weight; fill?: string; opacity?: number; anchor?: 'start' | 'middle' | 'end' };

function text(value: string, x: number, y: number, size: number, options: TextOptions = {}) {
  const { weight = 800, fill = WHITE, opacity, anchor = 'start' } = options;
  if (!value) return '';
  const width = measure(value, size, weight);
  const left = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
  const d = loadFonts()[weight].getPath(value, left, y, size).toPathData(1);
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
    if (!result.overflow) return { size, lines: result.lines };
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrap(value, size, weight, maxWidth, maxLines).lines };
}

/* ------------------------------------------------------------------ iconos */

const iconCache = new Map<string, string | null>();

// Iconos de Iconify (los mismos identificadores que se usan en Strapi). Si no hay red, se omiten.
async function iconSvg(id: string | undefined, color: string) {
  if (!id || !/^[a-z0-9-]+:[a-z0-9-]+$/i.test(id)) return null;
  const key = `${id}|${color}`;
  if (iconCache.has(key)) return iconCache.get(key) ?? null;
  const [prefix, name] = id.split(':');
  let svg: string | null = null;
  try {
    const response = await fetch(`https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(color)}`, {
      signal: AbortSignal.timeout(3000),
    });
    const body = response.ok ? await response.text() : '';
    svg = body.startsWith('<svg') && !/<script|onload=|href=/i.test(body) ? body : null;
  } catch {
    svg = null;
  }
  iconCache.set(key, svg);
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

export function propertyImageUrls(property: SocialProperty) {
  const uploaded = (property.images || []).map((image) => image?.url).filter(Boolean) as string[];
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

const money = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 });

const priceLabel = (property: SocialProperty) => {
  const value = Number(property.price);
  return property.showPrice !== false && value > 0 ? money.format(value) : '';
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

function logo(x: number, y: number, height: number, settings: SocialSettings, anchor: 'start' | 'end' = 'start') {
  const iconWidth = height * (174 / 160);
  const nameSize = height * 0.5;
  const taglineSize = height * 0.27;
  const gap = height * 0.18;
  const textWidth = Math.max(measure(settings.siteName, nameSize, 800), measure(settings.tagline, taglineSize, 500));
  const left = anchor === 'end' ? x - iconWidth - gap - textWidth : x;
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

// Post 1 (1080x1080): anuncio con toda la información sobre la primera foto
export async function renderPostCover(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings) {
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

// Posts 2..N (1080x1080): foto completa con franja inferior de contacto y logo
export async function renderPostPhoto(strapi: Core.Strapi, property: SocialProperty, settings: SocialSettings, index: number) {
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
