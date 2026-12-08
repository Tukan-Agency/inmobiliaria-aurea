import { promises as fs } from 'fs';
import path from 'path';
import type { Core } from '@strapi/strapi';

/**
 * Optimiza imágenes con la API Squoosh REST (https://github.com/photodangt-web/squoosh-rest-api)
 * ANTES de que Strapi las guarde y genere sus formatos responsivos.
 *
 * Variables de entorno:
 *   SQUOOSH_API_URL       URL base de la API (vacía = desactivado). Prod: http://squoosh:3000
 *   SQUOOSH_FORMAT        Formato de salida para fotos JPEG/TIFF (jpeg | webp | avif). Por defecto jpeg
 *   SQUOOSH_QUALITY       Calidad 1-100. Por defecto 75 (valor por defecto de Squoosh)
 *   SQUOOSH_MAX_WIDTH     Ancho máximo en px (no amplía). Por defecto 2400
 *   SQUOOSH_MAX_BYTES     Tamaño máximo a enviar. Por defecto 20 MB (la demo pública de Vercel admite 4 MB)
 *   SQUOOSH_TIMEOUT_MS    Tiempo máximo por imagen. Por defecto 90000
 *
 * Si la API falla o no reduce el tamaño, se conserva la imagen original: nunca bloquea una subida.
 */

type UploadedFile = {
  filepath: string;
  originalFilename?: string | null;
  mimetype?: string | null;
  detectedMimeType?: string;
  size: number;
};

type Mode = 'convert' | 'keep-format';

const OPTIMIZABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/tiff']);
const FORMAT_BY_MIME: Record<string, { format: string; mime: string; ext: string }> = {
  'image/jpeg': { format: 'jpeg', mime: 'image/jpeg', ext: '.jpg' },
  'image/png': { format: 'png', mime: 'image/png', ext: '.png' },
  'image/webp': { format: 'webp', mime: 'image/webp', ext: '.webp' },
  'image/avif': { format: 'avif', mime: 'image/avif', ext: '.avif' },
};
const OUTPUT: Record<string, { mime: string; ext: string }> = {
  webp: { mime: 'image/webp', ext: '.webp' },
  avif: { mime: 'image/avif', ext: '.avif' },
  jpeg: { mime: 'image/jpeg', ext: '.jpg' },
};

const env = (name: string, fallback: string) => (process.env[name] ?? '').trim() || fallback;

function encoderOptions(format: string, quality: number) {
  if (format === 'png') return { level: 2 };
  if (format === 'avif') return { quality: Math.round(quality * 0.65), speed: 6 };
  return { quality };
}

async function optimizeOne(strapi: Core.Strapi, file: UploadedFile, mode: Mode) {
  const baseUrl = env('SQUOOSH_API_URL', '').replace(/\/$/, '');
  const mime = file.detectedMimeType || file.mimetype || '';
  if (!baseUrl || !OPTIMIZABLE.has(mime)) return;
  if (file.size > Number(env('SQUOOSH_MAX_BYTES', '20000000'))) {
    strapi.log.warn(`[squoosh] ${file.originalFilename}: supera SQUOOSH_MAX_BYTES, se sube sin optimizar`);
    return;
  }

  const quality = Number(env('SQUOOSH_QUALITY', '75'));
  // JPEG (y TIFF) -> SQUOOSH_FORMAT (jpeg por defecto: compatible con vistas previas de WhatsApp/Facebook).
  // PNG/WebP/AVIF conservan su formato (PNG mantiene transparencia de logos).
  // Al reemplazar un archivo Strapi conserva su extensión, así que nunca se cambia el formato.
  const forced = OUTPUT[env('SQUOOSH_FORMAT', 'jpeg')] ? env('SQUOOSH_FORMAT', 'jpeg') : 'jpeg';
  const convertible = mime === 'image/jpeg' || mime === 'image/tiff';
  const target =
    mode === 'convert' && convertible
      ? { format: forced, ...OUTPUT[forced] }
      : FORMAT_BY_MIME[mime];
  if (!target) return;

  const options = {
    format: target.format,
    resize: { width: Number(env('SQUOOSH_MAX_WIDTH', '2400')), fit: 'inside', withoutEnlargement: true },
    encoderOptions: encoderOptions(target.format, quality),
  };

  const started = Date.now();
  try {
    const input = await fs.readFile(file.filepath);
    const form = new FormData();
    form.append('file', new Blob([input], { type: mime }), file.originalFilename || 'image');
    form.append('options', JSON.stringify(options));

    const response = await fetch(`${baseUrl}/api/v1/optimize`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(Number(env('SQUOOSH_TIMEOUT_MS', '90000'))),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`HTTP ${response.status} ${detail.slice(0, 200)}`);
    }
    const output = Buffer.from(await response.arrayBuffer());
    // TIFF siempre se convierte (los navegadores no lo muestran); el resto solo si pesa menos
    const mustConvert = mime === 'image/tiff';
    if (!output.length || (!mustConvert && output.length >= input.length)) {
      strapi.log.info(`[squoosh] ${file.originalFilename}: ya estaba optimizada, se conserva`);
      return;
    }

    await fs.writeFile(file.filepath, output);
    const oldName = file.originalFilename || 'image';
    file.size = output.length;
    file.mimetype = target.mime;
    file.detectedMimeType = target.mime;
    file.originalFilename = `${path.basename(oldName, path.extname(oldName))}${target.ext}`;

    const saved = Math.round((1 - output.length / input.length) * 100);
    strapi.log.info(
      `[squoosh] ${oldName} -> ${file.originalFilename}: ${(input.length / 1024).toFixed(0)} KB -> ${(output.length / 1024).toFixed(0)} KB (-${saved}%) en ${Date.now() - started} ms`
    );
  } catch (error) {
    strapi.log.warn(`[squoosh] ${file.originalFilename}: no se pudo optimizar (${(error as Error).message}); se sube la original`);
  }
}

export async function optimizeUploadFiles(strapi: Core.Strapi, files: unknown, mode: Mode) {
  const list = (Array.isArray(files) ? files : [files]).filter(Boolean) as UploadedFile[];
  for (const file of list) {
    if (file?.filepath) await optimizeOne(strapi, file, mode);
  }
}
