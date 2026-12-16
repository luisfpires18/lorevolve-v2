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

export function SelectRow({
  id,
  selected,
  update,
  children,
}: {
  id: string;
  selected: string[];
  update: (next: string[]) => void;
  children: ReactNode;
}) {
  return (
    <div className="w-11 shrink-0 [&_label]:justify-center">
      <Checkbox
        checked={selected.includes(id)}
        onChange={(checked) => {
          update(checked ? [...selected, id] : selected.filter((item) => item !== id));
        }}
      >
        <span className="sr-only">Select {children}</span>
      </Checkbox>
    </div>
  );
}
