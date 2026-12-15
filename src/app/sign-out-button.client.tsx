'use client';

import { useState } from 'react';
import { postAuth } from '../modules/account';
import { Button } from '../ui/button';
import { Notice } from '../ui/notice';

export function SignOutButton() {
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
        variant="secondary"
        aria-disabled={pending}
        onClick={() => {
          if (pending) return;
          setState('pending');
          void postAuth('sign-out', {}).then((failure) => {
            if (failure) {
              setState('failed');
              return;
            }
            // A full load, not a client navigation: it drops every page and the header rendered
            // for the signed-in user.
            window.location.replace('/');
          });
        }}
      >
        {pending ? 'Signing out' : 'Sign out'}
      </Button>
    </div>
  );
}
