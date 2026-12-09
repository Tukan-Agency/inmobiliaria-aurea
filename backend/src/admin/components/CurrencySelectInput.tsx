import { forwardRef, useEffect, useState } from 'react';
import { Field } from '@strapi/design-system';
import { useIntl, type MessageDescriptor } from 'react-intl';

/**
 * Selector de moneda: muestra las monedas definidas en Configuración del sitio
 * y guarda su código (GTQ, USD…).
 */

type Currency = { name: string; symbol: string; code: string };

type CurrencySelectInputProps = {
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

export const DEFAULT_CURRENCIES: Currency[] = [
  { name: 'Quetzales', symbol: 'Q', code: 'GTQ' },
  { name: 'Dólares', symbol: '$', code: 'USD' },
];

let cached: Promise<Currency[]> | null = null;

const loadCurrencies = () => {
  cached =
    cached ||
    fetch('/api/site-setting?populate=currencies')
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        const list: Currency[] = (payload?.data?.currencies || [])
          .map((item: any) => ({ name: String(item.name || '').trim(), symbol: String(item.symbol || '').trim(), code: String(item.code || '').trim().toUpperCase() }))
          .filter((item: Currency) => item.code && item.symbol);
        return list.length ? list : DEFAULT_CURRENCIES;
      })
      .catch(() => {
        cached = null;
        return DEFAULT_CURRENCIES;
      });
  return cached;
};

const CurrencySelectInput = forwardRef<HTMLSelectElement, CurrencySelectInputProps>((props, ref) => {
  const { attribute, disabled, error, hint, intlLabel, name, onChange, required, value } = props;
  const { formatMessage } = useIntl();
  const [currencies, setCurrencies] = useState<Currency[]>(DEFAULT_CURRENCIES);
  const current = typeof value === 'string' && value ? value.toUpperCase() : '';

  useEffect(() => {
    let active = true;
    loadCurrencies().then((list) => active && setCurrencies(list));
    return () => {
      active = false;
    };
  }, []);

  const translate = (message?: MessageDescriptor | string) => {
    if (!message) return undefined;
    if (typeof message === 'string') return message;
    if (message.id) return formatMessage(message);
    return typeof message.defaultMessage === 'string' ? message.defaultMessage : undefined;
  };
  const errorMessage = translate(error);
  const label = translate(intlLabel) || 'Moneda';
  // Si la moneda guardada ya no existe en la lista, se sigue mostrando para no perderla
  const options = current && !currencies.some((item) => item.code === current) ? [...currencies, { name: current, symbol: current, code: current }] : currencies;

  return (
    <Field.Root name={name} error={errorMessage} hint={hint} required={required}>
      <Field.Label>{label}</Field.Label>
      <select
        ref={ref}
        value={current || options[0]?.code || ''}
        disabled={disabled}
        onChange={(event) => onChange({ target: { name, type: attribute.type, value: event.target.value } })}
        style={{ width: '100%', height: 40, padding: '0 12px', border: `1px solid ${errorMessage ? '#ee5e52' : '#dcdce4'}`, borderRadius: 4, font: 'inherit', color: 'inherit', background: '#fff' }}
      >
        {options.map((item) => (
          <option key={item.code} value={item.code}>
            {item.symbol} · {item.name} ({item.code})
          </option>
        ))}
      </select>
      <Field.Hint />
      <Field.Error />
    </Field.Root>
  );
});

CurrencySelectInput.displayName = 'CurrencySelectInput';

export default CurrencySelectInput;
