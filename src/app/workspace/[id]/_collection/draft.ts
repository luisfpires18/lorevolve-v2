import { useEffect, useState } from 'react';

export function useDraftConflict(route: string, saving: boolean) {
  const [conflictRoute, setConflictRoute] = useState('');
  const conflict = Boolean(conflictRoute);
  const discarded = conflict && route !== conflictRoute;
  useEffect(() => {
    // Discarding a stale editor also invalidates the workspace and mention targets.
    if (discarded) location.reload();
  }, [discarded]);
  return { conflict, setConflictRoute, discarded, locked: saving || conflict };
}

// A committed save advances the hash router directly. A pending or failed
// save leaves the browser's Back, link and reload guards intact.
export function navigateAfterSave(destination: string) {
  const hash = '#' + destination;
  if (location.hash === hash) return;
  const oldURL = location.href;
  history.pushState(history.state, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
}

function leavingEditor(event: MouseEvent, editor: string) {
  const anchor = event.target instanceof Element && event.target.closest('a');
  if (!anchor || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  return anchor.hash !== '#main' && anchor.href !== editor && anchor.target !== '_blank';
}

// No draft content leaves the tab.
export function useDraftWarning(dirty: boolean, subject: string) {
  useEffect(() => {
    if (!dirty) return;
    const editor = location.href;
    const discard = () => window.confirm('Discard unsaved changes to this ' + subject + '?');
    let leaving = false;
    function leave(event: BeforeUnloadEvent) {
      if (!leaving) event.preventDefault();
    }
    function follow(event: MouseEvent) {
      if (!leavingEditor(event, editor)) return;
      if (discard()) {
        leaving = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }
    function back(event: PopStateEvent) {
      if (leaving || location.href === editor || discard()) return;
      event.stopImmediatePropagation();
      history.pushState(history.state, '', editor);
    }
    window.addEventListener('beforeunload', leave);
    window.addEventListener('popstate', back, true);
    document.addEventListener('click', follow, true);
    return () => {
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('popstate', back, true);
      document.removeEventListener('click', follow, true);
    };
  }, [dirty, subject]);
}
