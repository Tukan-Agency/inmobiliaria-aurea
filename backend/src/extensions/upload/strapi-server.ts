import type { Core } from '@strapi/strapi';
import { optimizeUploadFiles } from '../../utils/image-optimizer';

/**
 * Extiende el plugin de subida: cada imagen pasa por la API Squoosh antes de guardarse.
 * Aplica a subidas desde el panel (/admin), la Media Library y la API REST.
 */
export default (plugin: any) => {
  const createUploadService = plugin.services.upload;

  plugin.services.upload = ({ strapi }: { strapi: Core.Strapi }) => {
    const service = createUploadService({ strapi });
    return {
      ...service,
      async upload(args: { data: unknown; files: unknown }, opts?: unknown) {
        await optimizeUploadFiles(strapi, args?.files, 'convert');
        return service.upload(args, opts);
      },
      async replace(id: unknown, args: { data: unknown; file: unknown }, opts?: unknown) {
        // Al reemplazar, Strapi mantiene la URL/extensión: se optimiza sin cambiar formato
        await optimizeUploadFiles(strapi, args?.file, 'keep-format');
        return service.replace(id, args, opts);
      },
    };
  };

  return plugin;
};
