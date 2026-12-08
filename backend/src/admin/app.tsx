import type { StrapiApp } from '@strapi/strapi/admin';

export default {
  config: {
    locales: ['es'],
  },
  register(app: StrapiApp) {
    app.customFields.register({
      name: 'chips',
      type: 'json',
      intlLabel: {
        id: 'markenses.chips.label',
        defaultMessage: 'Lista de etiquetas',
      },
      intlDescription: {
        id: 'markenses.chips.description',
        defaultMessage: 'Escribe un valor y presiona Enter para agregarlo',
      },
      components: {
        Input: async () => import('./components/ChipsInput'),
      },
    });
  },
};
