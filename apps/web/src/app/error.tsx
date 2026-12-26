'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <section className="card fill notice" role="alert"><h1>This page couldn’t be shown</h1><p>Your stored jobs haven’t changed. Try loading the page again.</p><button type="button" className="button go" onClick={() => reset()}>Try again</button></section>;
}
