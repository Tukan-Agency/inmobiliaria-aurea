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
    // Imágenes generadas: portada para compartir (1200x630) y posts para redes (1080x1080)
    { method: 'GET', path: '/seo/og-image.jpg', handler: 'seo.homeImage', config: { auth: false } },
    { method: 'GET', path: '/seo/og-image/:file', handler: 'seo.propertyImage', config: { auth: false } },
    { method: 'GET', path: '/seo/posts/:slug', handler: 'seo.posts', config: { auth: false } },
    { method: 'GET', path: '/seo/posts/:slug/:file', handler: 'seo.postImage', config: { auth: false } },
  ],
};
