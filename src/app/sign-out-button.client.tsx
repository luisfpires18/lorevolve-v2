'use client';

import { useEffect, useRef, useState } from 'react';
import { postAuth } from '../modules/account';
import { Icon } from '../ui/icon';
import { Button } from '../ui/button';
import { Notice } from '../ui/notice';

// Clear the old screen even if the network is slow. A full load drops the router cache too.
function leaveAccount() {
  document.documentElement.hidden = true;
  window.location.replace('/');
}

export function SignOutButton() {
  // The account menu stays mounted in every signed-in tab and installed window.
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    let events: BroadcastChannel;
    try {
      events = new BroadcastChannel('lorevolve:sign-out');
    } catch {
      // Restricted contexts can still sign out. SessionCheck revalidates on return.
      return;
    }
    events.onmessage = leaveAccount;
    channel.current = events;
    return () => {
      channel.current = null;
      events.close();
    };
  }, []);
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle');
  const pending = state === 'pending';
  return (
    <div className="flex flex-col items-start gap-3">
      {state === 'failed' ? (
        <Notice tone="error">
          You are still signed in: the request did not go through. Try again.
        </Notice>
      ) : null}
      <Button
        variant="menu"
        aria-disabled={pending}
        onClick={() => {
          if (pending) return;
          setState('pending');
          void postAuth('sign-out', {}).then((failure) => {
            if (failure) {
              setState('failed');
              return;
            }
            channel.current?.postMessage('signed-out');
            leaveAccount();
          });
        }}
      >
        <Icon path="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4" />
        {pending ? 'Signing out' : 'Sign out'}
      </Button>
    </div>
  );
}
