'use client';

import { PRESETS, validHex } from './accent';
import { Button } from './button';
import { Field } from './field';

interface PickerProps {
  value: string;
  onChange: (hex: string) => void;
}

export function AccentPicker({ value, onChange }: PickerProps) {
  const selected = Object.entries(PRESETS).find(([, hex]) => hex === value.toLowerCase());
  return (
    <fieldset className="min-w-0">
      <legend className="font-medium">Accent colour</legend>
      <div className="my-3 flex flex-wrap gap-1">
        {Object.entries(PRESETS).map(([name, hex]) => (
          <Button
            key={name}
            variant="swatch"
            aria-label={name}
            title={name}
            aria-pressed={selected?.[0] === name}
            onClick={() => {
              onChange(hex);
            }}
          >
            <svg width="26" height="26" aria-hidden="true">
              <circle cx="13" cy="13" r="12" fill={hex} />
            </svg>
          </Button>
        ))}
      </div>
      <Field
        name="accent"
        label="Custom HEX"
        value={value}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        hint={selected?.[0] ?? 'The shade adjusts for contrast in each theme.'}
        error={
          validHex(value) ? undefined : 'Enter a # and six hexadecimal digits, such as #dc143c.'
        }
      />
    </fieldset>
  );
}
