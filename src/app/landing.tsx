import { EmptyWorkspace } from './workspace/empty';
import { ButtonLink } from '../ui/button';

// A still of the real workspace as a new account sees it. Assistive technology gets one image.
function WorkspacePreview() {
  return (
    <div
      role="img"
      aria-label="The workspace of a new account: no universes yet. Universe creation is unavailable."
      className="rounded-control border border-border bg-surface px-5 pt-4 pb-6 select-none [animation-delay:120ms] motion-safe:animate-enter sm:px-8 sm:pt-6 sm:pb-8"
    >
      <p className="mb-4 font-serif text-lg font-semibold">Workspace</p>
      <div aria-hidden="true">
        <EmptyWorkspace />
      </div>
    </div>
  );
}

// What a visitor can do, by what the server offers. The closed and unavailable sentences are the
// ones the sign-up and sign-in pages use.
function offer(signUpOpen: boolean, signInOpen: boolean) {
  if (!signInOpen) return 'Sign-in is not available on this site yet.';
  if (!signUpOpen) return 'Registration is closed. Existing accounts can still sign in.';
  return 'Create your account, choose a profile picture and make your private workspace feel like yours.';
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
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-10 lg:max-w-none lg:flex-row lg:items-center lg:gap-16">
      <div className="lg:w-1/2 motion-safe:animate-enter">
        <h1 className="text-3xl lg:text-display">A workspace for your fictional worlds</h1>
        <p className="mt-4 max-w-prose text-lg text-muted">{offer(signUpOpen, signInOpen)}</p>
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
