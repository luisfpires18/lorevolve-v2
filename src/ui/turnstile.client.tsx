'use client';

import { useEffect, useRef } from 'react';

interface TurnstileApi {
  render: (element: HTMLElement, options: { sitekey: string; theme: 'auto' }) => string;
  remove: (id: string) => void;
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<TurnstileApi> | undefined;

function load(): Promise<TurnstileApi> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => {
      resolve((window as unknown as { turnstile: TurnstileApi }).turnstile);
    };
    script.onerror = () => {
      loading = undefined;
      reject(new Error('Turnstile did not load'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Cloudflare Turnstile. Inside a <form> it adds the token as the "cf-turnstile-response" field.
// Change `key` to get a fresh token after a submit: each token is valid once.
export function Turnstile({ siteKey }: { siteKey: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    void load().then(
      (api) => {
        if (!gone && box.current) id = api.render(box.current, { sitekey: siteKey, theme: 'auto' });
      },
      () => undefined,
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
  return <div ref={box} className="min-h-16 max-[359px]:-mx-1.5" />;
}
