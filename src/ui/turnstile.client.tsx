'use client';

import { useEffect, useRef, useState } from 'react';
import { Notice } from './notice';

interface TurnstileApi {
  render: (
    element: HTMLElement,
    options: { sitekey: string; theme: 'auto'; size: 'flexible' },
  ) => string;
  remove: (id: string) => void;
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<TurnstileApi> | undefined;

function load(): Promise<TurnstileApi> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    const fail = () => {
      loading = undefined;
      reject(new Error('Turnstile did not load'));
    };
    script.onload = () => {
      const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      if (api) resolve(api);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

// Cloudflare Turnstile. Inside a <form> it adds the token as the "cf-turnstile-response" field.
// Change `key` to get a fresh token after a submit: each token is valid once.
export function Turnstile({ siteKey }: { siteKey: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    void load().then(
      (api) => {
        if (!gone && box.current)
          id = api.render(box.current, { sitekey: siteKey, theme: 'auto', size: 'flexible' });
      },
      () => {
        if (!gone) setFailed(true);
      },
    );
    return () => {
      gone = true;
      const mounted = id;
      if (mounted)
        void load().then((api) => {
          api.remove(mounted);
        });
    };
  }, [siteKey]);
  if (failed) {
    return (
      <Notice tone="error">
        The security check could not load. Allow challenges.cloudflare.com in any content blocker,
        then reload the page.
      </Notice>
    );
  }
  return <div ref={box} className="min-h-[65px] max-[332px]:-mx-1.5" />;
}
