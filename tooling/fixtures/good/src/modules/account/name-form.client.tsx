'use client';

export function NameForm({ action }: { action: (data: FormData) => Promise<void> }) {
  return (
    <form action={action}>
      <input name="name" />
    </form>
  );
}
