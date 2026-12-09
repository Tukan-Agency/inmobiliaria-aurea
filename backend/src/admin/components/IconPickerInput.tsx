import { forwardRef, useEffect, useRef, useState } from 'react';
import { Box, Field, Flex, Typography } from '@strapi/design-system';
import { useIntl, type MessageDescriptor } from 'react-intl';

/**
 * Selector de iconos de Iconify dentro de Strapi.
 * Busca en https://api.iconify.design (también acepta palabras en español),
 * muestra los resultados en una cuadrícula y guarda el identificador "prefijo:nombre".
 */

type IconPickerInputProps = {
  attribute: { type: string };
  disabled?: boolean;
  error?: MessageDescriptor | string;
  hint?: string;
  intlLabel: MessageDescriptor | string;
  name: string;
  onChange: (event: { target: { name: string; type: string; value: string } }) => void;
  required?: boolean;
  value?: unknown;
};

const API = 'https://api.iconify.design';
const ICON_ID = /^[a-z0-9-]+:[a-z0-9-]+$/;

// Colecciones con estilo de línea parecido al del sitio
const COLLECTIONS: { label: string; prefixes: string }[] = [
  { label: 'Todas', prefixes: '' },
  { label: 'Solar', prefixes: 'solar' },
  { label: 'Tabler', prefixes: 'tabler' },
  { label: 'Lucide', prefixes: 'lucide' },
  { label: 'Phosphor', prefixes: 'ph' },
  { label: 'Material', prefixes: 'mdi,material-symbols' },
];

// Iconify busca en inglés: traducimos las palabras más comunes del rubro
const SPANISH: Record<string, string> = {
  casa: 'house', hogar: 'home', terreno: 'land', lote: 'land', finca: 'farm', campo: 'field', apartamento: 'building',
  edificio: 'building', local: 'shop', tienda: 'store', oficina: 'office', bodega: 'warehouse', habitacion: 'bed',
  habitaciones: 'bed', dormitorio: 'bed', cama: 'bed', baño: 'bath', bano: 'bath', baños: 'bath', ducha: 'shower',
  cocina: 'kitchen', sala: 'sofa', comedor: 'dining', parqueo: 'parking', garaje: 'garage', estacionamiento: 'parking',
  carro: 'car', auto: 'car', vehiculo: 'car', vehículo: 'car', moto: 'motorcycle', camion: 'truck', camión: 'truck',
  kilometraje: 'speedometer', motor: 'engine', gasolina: 'fuel', combustible: 'fuel', llave: 'key', llaves: 'key',
  luz: 'light', electricidad: 'electricity', energia: 'energy', energía: 'energy', alumbrado: 'lightbulb', foco: 'lightbulb',
  agua: 'water', drenaje: 'drain', tuberia: 'pipe', tubería: 'pipe', calle: 'road', carretera: 'road', camino: 'road',
  acceso: 'road', asfalto: 'road', ubicacion: 'location', ubicación: 'location', mapa: 'map', medida: 'ruler',
  medidas: 'ruler', metros: 'ruler', area: 'area', área: 'area', superficie: 'area', plano: 'blueprint', planos: 'blueprint',
  escritura: 'document', escrituras: 'document', documento: 'document', papeles: 'document', legal: 'legal', contrato: 'contract',
  seguridad: 'shield', garita: 'security', camara: 'camera', cámara: 'camera', muro: 'wall', cerca: 'fence', porton: 'gate',
  portón: 'gate', jardin: 'garden', jardín: 'garden', arbol: 'tree', árbol: 'tree', arboles: 'tree', piscina: 'pool',
  internet: 'wifi', wifi: 'wifi', telefono: 'phone', teléfono: 'phone', escuela: 'school', colegio: 'school',
  hospital: 'hospital', iglesia: 'church', mercado: 'market', parque: 'park', precio: 'price', dinero: 'money',
  calendario: 'calendar', año: 'calendar', modelo: 'calendar', fecha: 'calendar', nuevo: 'new', usado: 'used',
  mueble: 'furniture', muebles: 'furniture', sillon: 'sofa', sillón: 'sofa', mesa: 'table', silla: 'chair',
  vista: 'view', montaña: 'mountain', montana: 'mountain', rio: 'river', río: 'river', clima: 'weather', sol: 'sun',
  nivel: 'level', pendiente: 'slope', esquina: 'corner', puerta: 'door', ventana: 'window', techo: 'roof',
  pisos: 'stairs', piso: 'floor', escalera: 'stairs', lavanderia: 'laundry', lavandería: 'laundry', aire: 'air conditioner',
  check: 'check', verificado: 'verified', estrella: 'star', informacion: 'info', información: 'info',
};

// Sugerencias rápidas cuando el buscador está vacío
const SUGGESTED = [
  'solar:home-2-outline', 'solar:buildings-2-outline', 'tabler:building-estate', 'solar:bed-outline', 'solar:bath-outline',
  'tabler:car', 'tabler:parking', 'tabler:ruler-measure', 'tabler:dimensions', 'solar:map-point-outline',
  'tabler:road', 'akar-icons:light-bulb', 'solar:waterdrops-outline', 'tabler:bolt', 'solar:document-text-outline',
  'tabler:file-certificate', 'solar:shield-check-outline', 'tabler:fence', 'tabler:trees', 'tabler:wifi',
  'tabler:school', 'solar:calendar-outline', 'tabler:gauge', 'tabler:sofa', 'solar:info-circle-outline',
];

const translateQuery = (query: string) =>
  query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => SPANISH[word] || word)
    .join(' ');

/*
 * Los iconos se piden en bloque (una petición por colección) a la API JSON de Iconify y se
 * dibujan como SVG local. Pedir cada .svg por separado hace que Iconify responda 429.
 */
const svgCache = new Map<string, string | null>();

type IconSet = {
  width?: number;
  height?: number;
  icons?: Record<string, { body: string; width?: number; height?: number }>;
  aliases?: Record<string, { parent: string }>;
};

const toDataUri = (body: string, width: number, height: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="24" height="24" style="color:#32324d">${body}</svg>`,
  )}`;

async function loadIcons(ids: string[]) {
  const missing = ids.filter((id) => ICON_ID.test(id) && !svgCache.has(id));
  const byPrefix = new Map<string, string[]>();
  for (const id of missing) {
    const [prefix, iconName] = id.split(':');
    byPrefix.set(prefix, [...(byPrefix.get(prefix) || []), iconName]);
  }
  await Promise.all(
    [...byPrefix.entries()].map(async ([prefix, names]) => {
      try {
        const response = await fetch(`${API}/${prefix}.json?icons=${names.join(',')}`);
        const set: IconSet = response.ok ? await response.json() : {};
        for (const iconName of names) {
          const realName = set.icons?.[iconName] ? iconName : set.aliases?.[iconName]?.parent;
          const icon = realName ? set.icons?.[realName] : undefined;
          svgCache.set(
            `${prefix}:${iconName}`,
            icon ? toDataUri(icon.body, icon.width || set.width || 24, icon.height || set.height || 24) : null,
          );
        }
      } catch {
        // Sin conexión: se reintentará en la próxima búsqueda
      }
    }),
  );
}

// Devuelve las vistas previas de los iconos pedidos y se actualiza cuando llegan
function useIconPreviews(ids: string[]) {
  const [, setVersion] = useState(0);
  const key = ids.join('|');
  useEffect(() => {
    let active = true;
    loadIcons(ids).then(() => active && setVersion((version) => version + 1));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (id: string) => svgCache.get(id) || null;
}

function IconPreview({ src, id, size }: { src: string | null; id: string; size: number }) {
  if (src) return <img src={src} alt={id} width={size} height={size} />;
  return <span aria-hidden style={{ width: size, height: size, borderRadius: 4, background: '#eaeaef', display: 'block' }} />;
}

const IconPickerInput = forwardRef<HTMLInputElement, IconPickerInputProps>((props, ref) => {
  const { attribute, disabled, error, hint, intlLabel, name, onChange, required, value } = props;
  const { formatMessage } = useIntl();
  const current = typeof value === 'string' ? value : '';
  const [query, setQuery] = useState('');
  const [collection, setCollection] = useState(0);
  const [results, setResults] = useState<string[]>(SUGGESTED);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchError, setSearchError] = useState('');
  const requestId = useRef(0);
  const preview = useIconPreviews(open ? [current, ...results] : [current]);

  const translate = (message?: MessageDescriptor | string) => {
    if (!message) return undefined;
    if (typeof message === 'string') return message;
    if (message.id) return formatMessage(message);
    return typeof message.defaultMessage === 'string' ? message.defaultMessage : undefined;
  };
  const errorMessage = translate(error);
  const label = translate(intlLabel) || 'Icono';

  const select = (id: string) => {
    onChange({ target: { name, type: attribute.type, value: id } });
    setOpen(false);
  };

  // Búsqueda con espera corta mientras se escribe
  useEffect(() => {
    if (!open) return undefined;
    const term = translateQuery(query);
    const prefixes = COLLECTIONS[collection].prefixes;
    if (!term) {
      setResults(prefixes ? SUGGESTED.filter((id) => prefixes.split(',').includes(id.split(':')[0])) : SUGGESTED);
      setSearchError('');
      return undefined;
    }
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setSearchError('');
      try {
        const params = new URLSearchParams({ query: term, limit: '96' });
        if (prefixes) params.set('prefixes', prefixes);
        const search = async (searchParams: URLSearchParams) => {
          const response = await fetch(`${API}/search?${searchParams}`);
          const data = await response.json();
          return Array.isArray(data.icons) ? (data.icons as string[]) : [];
        };
        let icons = await search(params);
        let note = '';
        // Si la colección elegida no tiene ese icono, se busca en todas
        if (!icons.length && prefixes) {
          params.delete('prefixes');
          icons = await search(params);
          if (icons.length) note = `No hay en ${COLLECTIONS[collection].label}; mostrando de todas las colecciones`;
        }
        if (id !== requestId.current) return;
        setResults(icons);
        setSearchError(icons.length ? note : 'Sin resultados. Prueba otra palabra (por ejemplo: casa, agua, luz, carretera, medidas).');
      } catch {
        if (id === requestId.current) setSearchError('No fue posible conectar con Iconify. Revisa tu conexión.');
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, collection, open]);

  return (
    <Field.Root name={name} error={errorMessage} hint={hint} required={required}>
      <Field.Label>{label}</Field.Label>
      <Flex gap={2} alignItems="stretch">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((value) => !value)}
          title={open ? 'Cerrar buscador' : 'Buscar icono'}
          style={{ width: 40, minWidth: 40, border: '1px solid #dcdce4', borderRadius: 4, background: '#fff', display: 'grid', placeItems: 'center', cursor: disabled ? 'default' : 'pointer' }}
        >
          {ICON_ID.test(current) ? <IconPreview src={preview(current)} id={current} size={22} /> : <span aria-hidden>?</span>}
        </button>
        <input
          ref={ref}
          value={current}
          disabled={disabled}
          placeholder="prefijo:nombre (ej. solar:home-2-outline)"
          onChange={(event) => onChange({ target: { name, type: attribute.type, value: event.target.value.trim() } })}
          style={{ flex: 1, minWidth: 0, height: 40, padding: '0 12px', border: `1px solid ${errorMessage ? '#ee5e52' : '#dcdce4'}`, borderRadius: 4, font: 'inherit', color: 'inherit', background: '#fff' }}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((value) => !value)}
          style={{ padding: '0 14px', border: '1px solid #4945ff', borderRadius: 4, background: open ? '#4945ff' : '#f0f0ff', color: open ? '#fff' : '#4945ff', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
        >
          {open ? 'Cerrar' : 'Buscar icono'}
        </button>
      </Flex>

      {open && (
        <Box marginTop={2} padding={3} background="neutral100" borderColor="neutral200" borderStyle="solid" borderWidth="1px" borderRadius="4px">
          <Flex direction="column" alignItems="stretch" gap={2}>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar: casa, agua, luz, carretera, medidas, escrituras…"
              style={{ height: 38, padding: '0 12px', border: '1px solid #dcdce4', borderRadius: 4, font: 'inherit', background: '#fff' }}
            />
            <Flex gap={1} wrap="wrap">
              {COLLECTIONS.map((option, index) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setCollection(index)}
                  style={{ padding: '4px 10px', borderRadius: 999, border: index === collection ? '1px solid #4945ff' : '1px solid #dcdce4', background: index === collection ? '#4945ff' : '#fff', color: index === collection ? '#fff' : '#32324d', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                >
                  {option.label}
                </button>
              ))}
            </Flex>
            <Typography variant="pi" textColor="neutral600">
              {loading ? 'Buscando…' : searchError || (query ? `${results.length} resultados · haz clic para elegir` : 'Sugeridos · escribe para buscar entre más de 200 000 iconos')}
            </Typography>
            <Box style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', gap: 6, maxHeight: 264, overflowY: 'auto' }}>
              {results.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => select(id)}
                  title={id}
                  style={{ height: 44, display: 'grid', placeItems: 'center', borderRadius: 4, border: id === current ? '2px solid #4945ff' : '1px solid #eaeaef', background: id === current ? '#f0f0ff' : '#fff', cursor: 'pointer' }}
                >
                  <IconPreview src={preview(id)} id={id} size={24} />
                </button>
              ))}
            </Box>
          </Flex>
        </Box>
      )}
      <Field.Hint />
      <Field.Error />
    </Field.Root>
  );
});

IconPickerInput.displayName = 'IconPickerInput';

export default IconPickerInput;
