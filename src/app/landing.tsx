import { ButtonLink } from '../ui/button';

// A still of the real workspace as a new account sees it. Assistive technology gets one image.
function WorkspacePreview() {
  return (
    <div
      role="img"
      aria-label="The workspace of a new account: no universes yet."
      className="rounded-control border border-border select-none [animation-delay:120ms] motion-safe:animate-enter"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="font-semibold">LorEvolve</span>
        <span className="text-sm text-muted">Your name</span>
      </div>
      <div className="p-4 sm:p-6">
        <p className="text-xl font-semibold">Workspace</p>
        <div className="mt-4 rounded-control border border-border bg-surface p-4">
          <p className="text-lg font-semibold">No universes yet</p>
          <p className="mt-1 text-sm text-muted">Yours will be listed here.</p>
        </div>
      </div>
    </div>
  );
}

// What a visitor can do, by what the server offers. The closed and unavailable sentences are the
// ones the sign-up and sign-in pages use.
function offer(signUpOpen: boolean, signInOpen: boolean) {
  if (!signInOpen) return 'Sign-in is not available on this site yet.';
  if (!signUpOpen) return 'Registration is closed. Existing accounts can still sign in.';
  return 'Today you can create an account, open your private workspace and manage your account.';
}

interface LandingProps {
  signUpOpen: boolean;
  signInOpen: boolean;
}

// The public landing page: what LorEvolve offers today and the way in. It fills the first screen
// under the header.
export function Landing({ signUpOpen, signInOpen }: LandingProps) {
  const register = signUpOpen && signInOpen;
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10">
      <div className="motion-safe:animate-enter">
        <h1 className="text-2xl sm:text-3xl">A workspace for building fictional worlds</h1>
        <p className="mt-4 max-w-prose text-lg text-muted">
          LorEvolve is at an early stage. {offer(signUpOpen, signInOpen)} A universe holds one
          world: its lore, stories and timeline. Creating one is not available yet.
        </p>
        {signInOpen ? (
          <p className="mt-6 flex flex-col gap-3 sm:flex-row">
            {register ? <ButtonLink href="/sign-up">Create an account</ButtonLink> : null}
            <ButtonLink href="/sign-in" variant={register ? 'secondary' : 'primary'}>
              Sign in
            </ButtonLink>
          </p>
        ) : null}
      </div>
      <WorkspacePreview />
    </section>
  );
}
