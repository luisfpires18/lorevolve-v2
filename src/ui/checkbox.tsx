import type { ReactNode } from 'react';

interface Props {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}
export function Checkbox({ checked, onChange, children }: Props) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-medium hover:text-primary">
      <input
        type="checkbox"
        className="size-5 shrink-0"
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      {children}
    </label>
  );
}
