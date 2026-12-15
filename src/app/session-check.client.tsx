'use client';

import { useEffect } from 'react';
import { sessionUserId } from '../modules/account';

// Rendered by each page a session change can lead to. `actor` is who the server saw for this
// page; the header says who the layout was rendered for, and the layout is not rendered again on
// a client navigation. When they differ the whole page is loaded again.
export function SessionCheck({ actor }: { actor: string }) {
  useEffect(() => {
    const shown = document.querySelector('header')?.dataset.actor ?? '';
    if (shown !== actor) window.location.reload();
  }, [actor]);
  useEffect(() => {
    // Back in view: the session may have ended or changed in another tab.
    const visible = () => {
      if (!actor || document.visibilityState !== 'visible') return;
      void sessionUserId().then((now) => {
        if (now !== null && now !== actor) window.location.reload();
      });
    };
    // Restored from the back/forward cache: nothing on screen came from the server just now.
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', restored);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pageshow', restored);
    };
  }, [actor]);
  return null;
}
