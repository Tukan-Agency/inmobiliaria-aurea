import { useEffect, useState } from 'react';
import { Box, Button, Flex, Typography } from '@strapi/design-system';

type PanelProps = {
  model: string;
  document?: { slug?: string; publishedAt?: string | null; updatedAt?: string } | null;
};

type PostItem = { index: number; kind: 'anuncio' | 'foto'; url: string };

const backendUrl = () => ((window as any).strapi?.backendURL || window.location.origin).replace(/\/$/, '');

function triggerDownload(url: string) {
  const link = document.createElement('a');
  link.href = `${url}${url.includes('?') ? '&' : '?'}download`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function SocialPostsContent({ slug, version }: { slug: string; version?: string }) {
  const [items, setItems] = useState<PostItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setItems(null);
    setError('');
    fetch(`${backendUrl()}/api/seo/posts/${encodeURIComponent(slug)}`)
      .then((response) => {
        if (response.status === 404) throw new Error('Publica la publicación para generar los posts.');
        if (!response.ok) throw new Error('No fue posible cargar los posts.');
        return response.json();
      })
      .then((data) => active && setItems(data.items))
      .catch((reason: Error) => active && setError(reason.message));
    return () => {
      active = false;
    };
  }, [slug, version]);

  if (error) return <Typography variant="pi" textColor="neutral600">{error}</Typography>;
  if (!items) return <Typography variant="pi" textColor="neutral600">Cargando posts...</Typography>;

  const downloadAll = async () => {
    for (const item of items) {
      triggerDownload(`${backendUrl()}${item.url}`);
      // Pausa corta para que el navegador no bloquee descargas múltiples
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  };

  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      <Typography variant="pi" textColor="neutral600">
        Imágenes 1080×1080 listas para Facebook e Instagram. La 1 es el anuncio; las demás, cada foto con tu contacto.
      </Typography>
      <Box
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}
      >
        {items.map((item) => (
          <button
            key={item.index}
            type="button"
            onClick={() => triggerDownload(`${backendUrl()}${item.url}`)}
            title={`Descargar post ${item.index}`}
            style={{ position: 'relative', padding: 0, border: '1px solid #dcdce4', borderRadius: 4, background: '#f6f6f9', cursor: 'pointer', overflow: 'hidden', aspectRatio: '1 / 1' }}
          >
            <img src={`${backendUrl()}${item.url}`} alt={`Post ${item.index}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <span style={{ position: 'absolute', left: 4, bottom: 4, padding: '2px 6px', borderRadius: 4, background: 'rgba(17,19,16,.85)', color: '#b6ef00', fontSize: 11, fontWeight: 700 }}>
              {item.index === 1 ? '1 · Anuncio' : `${item.index} · Foto`}
            </span>
          </button>
        ))}
      </Box>
      <Button onClick={downloadAll} fullWidth>
        Descargar todos ({items.length})
      </Button>
      <Button variant="tertiary" fullWidth onClick={() => window.open(`${backendUrl()}/api/seo/og-image/${encodeURIComponent(slug)}.jpg`, '_blank', 'noopener')}>
        Ver portada para compartir
      </Button>
    </Flex>
  );
}

// Panel lateral en la edición de cada publicación (Content Manager)
export const SocialPostsPanel = ({ model, document }: PanelProps) => {
  if (model !== 'api::property.property' || !document?.slug) return null;
  return {
    title: 'Posts para redes sociales',
    content: <SocialPostsContent slug={document.slug} version={document.updatedAt} />,
  };
};
