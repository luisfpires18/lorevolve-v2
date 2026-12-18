import { ButtonLink } from '../ui/button';

// What a visitor can do, by what the server offers. The closed and unavailable sentences are the
// ones the sign-up and sign-in pages use.
function offer(signUpOpen: boolean, signInOpen: boolean) {
  if (!signInOpen) return 'Sign-in is not available on this site yet.';
  if (!signUpOpen) return 'Registration is closed. Existing accounts can still sign in.';
  return 'Create your account to keep your characters and lore together in one private place.';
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
    <section className="landing flex w-full flex-1 flex-col items-center justify-center text-center motion-safe:animate-enter">
      <h1 className="text-display">
        A workspace for <span className="block text-primary">your fictional worlds</span>
      </h1>
      <p className="mt-6 max-w-[42ch] text-lg text-balance text-muted sm:text-xl">
        {offer(signUpOpen, signInOpen)}
      </p>
      {signInOpen && (
        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
          {register && <ButtonLink href="/sign-up">Create an account</ButtonLink>}
          <ButtonLink href="/sign-in" variant={register ? 'secondary' : 'primary'}>
            Sign in
          </ButtonLink>
        </div>
      )}
    </section>
  );
}
