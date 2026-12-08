// Rutas públicas de SEO. Nginx del frontend las expone como:
//   https://markenses.com.gt/sitemap.xml  -> /api/seo/sitemap.xml
//   https://markenses.com.gt/robots.txt   -> /api/seo/robots.txt
//   bots de redes sociales en / y /propiedad/:slug -> /api/seo/share[/:slug]
export default {
  routes: [
    { method: 'GET', path: '/seo/sitemap.xml', handler: 'seo.sitemap', config: { auth: false } },
    { method: 'GET', path: '/seo/robots.txt', handler: 'seo.robots', config: { auth: false } },
    { method: 'GET', path: '/seo/share', handler: 'seo.share', config: { auth: false } },
    { method: 'GET', path: '/seo/share/:slug', handler: 'seo.share', config: { auth: false } },
  ],
};
