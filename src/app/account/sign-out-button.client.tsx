'use client';

import { useRouter } from 'next/navigation';
import { postAuth } from '../../modules/account';
import { Button } from '../../ui/button';

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      onClick={() => {
        void postAuth('sign-out', {}).then(() => {
          router.replace('/');
          // Drops every page rendered for the signed-in user.
          router.refresh();
        });
      }}
    >
      Sign out
    </Button>
  );
}
