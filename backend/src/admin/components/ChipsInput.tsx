import { forwardRef, useState } from 'react';
import { Box, Field, Flex, Tag } from '@strapi/design-system';
import { useIntl, type MessageDescriptor } from 'react-intl';

type ChipsInputProps = {
  attribute: { type: string };
  disabled?: boolean;
  error?: MessageDescriptor | string;
  hint?: string;
  intlLabel: MessageDescriptor | string;
  name: string;
  onChange: (event: { target: { name: string; type: string; value: string[] } }) => void;
  required?: boolean;
  value?: unknown;
};

const ChipsInput = forwardRef<HTMLInputElement, ChipsInputProps>((props, ref) => {
  const { attribute, disabled, error, hint, intlLabel, name, onChange, required, value } = props;
  const { formatMessage } = useIntl();
  const [draft, setDraft] = useState('');
  const chips = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  const translate = (message?: MessageDescriptor | string) => {
    if (!message) return undefined;
    if (typeof message === 'string') return message;
    if (message.id) return formatMessage(message);
    return message.defaultMessage;
  };
  const errorMessage = translate(error);
  const label = translate(intlLabel) || 'Caracteristicas rapidas';

  const update = (next: string[]) => {
    onChange({ target: { name, type: attribute.type, value: next } });
  };

  const addChip = () => {
    const chip = draft.trim().replace(/^,|,$/g, '');
    if (chip && !chips.includes(chip)) update([...chips, chip]);
    setDraft('');
  };

  return (
    <Field.Root name={name} error={errorMessage} hint={hint} required={required}>
      <Field.Label>{label}</Field.Label>
      <Box padding={2} background="neutral0" borderColor={errorMessage ? 'danger600' : 'neutral200'} borderStyle="solid" borderWidth="1px" borderRadius="4px">
        <Flex gap={2} wrap="wrap">
          {chips.map((chip, index) => (
            <Tag key={`${chip}-${index}`} disabled={disabled} icon={<span aria-hidden>×</span>} label={`Eliminar ${chip}`} onClick={() => update(chips.filter((_, chipIndex) => chipIndex !== index))}>
              {chip}
            </Tag>
          ))}
          <input
            ref={ref}
            value={draft}
            disabled={disabled}
            placeholder={chips.length ? 'Agregar otra y presionar Enter' : 'Escribe una característica y presiona Enter'}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={addChip}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault();
                addChip();
              }
              if (event.key === 'Backspace' && !draft && chips.length) update(chips.slice(0, -1));
            }}
            style={{ flex: '1 1 240px', minWidth: 180, height: 32, border: 0, outline: 0, background: 'transparent', color: 'inherit', font: 'inherit' }}
          />
        </Flex>
      </Box>
      <Field.Hint />
      <Field.Error />
    </Field.Root>
  );
});

ChipsInput.displayName = 'ChipsInput';

export default ChipsInput;
