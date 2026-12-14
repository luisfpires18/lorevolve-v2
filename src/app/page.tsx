import Link from 'next/link';

// Placeholder until the public landing page (#5).
export default function HomePage() {
  return (
    <>
      <h1>LorEvolve</h1>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/sign-in">Sign in</Link>
        <Link href="/sign-up">Create an account</Link>
      </p>
    </>
  );
}
