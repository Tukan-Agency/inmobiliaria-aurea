import type { Core } from '@strapi/strapi';
import { seedProperties } from './seed/properties';

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register() {},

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
  },
};
