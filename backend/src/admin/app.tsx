import type { StrapiApp } from '@strapi/strapi/admin';
import { SocialPostsPanel } from './components/SocialPostsPanel';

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
    app.customFields.register({
      name: 'currency',
      type: 'string',
      intlLabel: { id: 'markenses.currency.label', defaultMessage: 'Moneda' },
      intlDescription: { id: 'markenses.currency.description', defaultMessage: 'Moneda del precio' },
      components: {
        Input: async () => import('./components/CurrencySelectInput') as any,
      },
    });
    app.customFields.register({
      name: 'icon',
      type: 'string',
      intlLabel: {
        id: 'markenses.icon.label',
        defaultMessage: 'Icono',
      },
      intlDescription: {
        id: 'markenses.icon.description',
        defaultMessage: 'Buscador de iconos de Iconify',
      },
      components: {
        Input: async () => import('./components/IconPickerInput') as any,
      },
    });
  },
  bootstrap(app: StrapiApp) {
    // Panel para descargar los posts de redes sociales de cada publicación
    (app.getPlugin('content-manager') as any).apis.addEditViewSidePanel([SocialPostsPanel]);
  },
};
