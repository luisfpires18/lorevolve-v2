import Image from 'next/image';

// Both the private home and the signed-out illustration show the same empty state.
export function EmptyWorkspace() {
  return (
    <div className="flex flex-col items-center border-y border-border py-8 text-center">
      <Image src="/brand-mark.png" width={128} height={128} unoptimized alt="" />
      <h2 className="mt-4">No universes yet</h2>
      <p className="mt-2 max-w-sm text-muted">
        A universe holds one world’s lore, stories and timeline. Each universe is private to your
        account.
      </p>
    </div>
  );
}
