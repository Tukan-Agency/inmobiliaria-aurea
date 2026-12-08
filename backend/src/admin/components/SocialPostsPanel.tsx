import { useEffect, useState } from 'react';
import { Box, Button, Flex, Typography } from '@strapi/design-system';

type PanelProps = {
  model: string;
  document?: { slug?: string; publishedAt?: string | null; updatedAt?: string } | null;
};

type PostItem = { index: number; kind: 'anuncio' | 'foto'; url: string };
type Template = { id: number; name: string };

const TEMPLATE_HINTS: Record<number, string> = {
  1: 'Foto con degradado, fotos inclinadas y contacto grande',
  2: 'Estilo revista: foto arriba y ficha clara',
  3: 'Cinta de oportunidad, bloque verde y sello',
  4: 'Collage de fotos con ficha oscura',
  5: 'Centrado, marco fino y botón de visita',
};

const withTemplate = (url: string, template: number) => `${url}${url.includes('?') ? '&' : '?'}plantilla=${template}`;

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
  const [templates, setTemplates] = useState<Template[]>([]);
  const [template, setTemplate] = useState(1);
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
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setTemplates(data.templates || []);
      })
      .catch((reason: Error) => active && setError(reason.message));
    return () => {
      active = false;
    };
  }, [slug, version]);

  if (error) return <Typography variant="pi" textColor="neutral600">{error}</Typography>;
  if (!items) return <Typography variant="pi" textColor="neutral600">Cargando posts...</Typography>;

  const downloadAll = async () => {
    for (const item of items) {
      triggerDownload(withTemplate(`${backendUrl()}${item.url}`, template));
      // Pausa corta para que el navegador no bloquee descargas múltiples
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  };

  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      <Typography variant="pi" textColor="neutral600">
        Imágenes 1080×1080 listas para Facebook e Instagram. La 1 es el anuncio; las demás, cada foto con tu contacto.
      </Typography>
      {templates.length > 0 && (
        <Flex direction="column" alignItems="stretch" gap={2}>
          <Typography variant="sigma" textColor="neutral600">Plantilla</Typography>
          <Box style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4 }}>
            {templates.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setTemplate(option.id)}
                title={option.name}
                style={{
                  padding: '6px 0',
                  borderRadius: 4,
                  border: option.id === template ? '2px solid #4945ff' : '1px solid #dcdce4',
                  background: option.id === template ? '#f0f0ff' : '#fff',
                  color: '#32324d',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {option.id}
              </button>
            ))}
          </Box>
          <Typography variant="pi" fontWeight="bold">
            {templates.find((option) => option.id === template)?.name}
          </Typography>
          <Typography variant="pi" textColor="neutral600">{TEMPLATE_HINTS[template]}</Typography>
        </Flex>
      )}
      <Box
        style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}
      >
        {items.map((item) => (
          <button
            key={item.index}
            type="button"
            onClick={() => triggerDownload(withTemplate(`${backendUrl()}${item.url}`, template))}
            title={`Descargar post ${item.index}`}
            style={{ position: 'relative', padding: 0, border: '1px solid #dcdce4', borderRadius: 4, background: '#f6f6f9', cursor: 'pointer', overflow: 'hidden', aspectRatio: '1 / 1' }}
          >
            <img src={withTemplate(`${backendUrl()}${item.url}`, template)} alt={`Post ${item.index}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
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
