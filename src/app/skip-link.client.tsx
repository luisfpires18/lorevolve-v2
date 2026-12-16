'use client';

// The Lore router owns the fragment. Skip the rail without replacing the open record.
export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        const content = document.getElementById('universe-content');
        if (!content) return;
        event.preventDefault();
        content.focus();
      }}
      className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-2 focus-visible:z-10 focus-visible:rounded-control focus-visible:bg-background focus-visible:px-4 focus-visible:py-2.5"
    >
      Skip to content
    </a>
  );
}
