import Link from 'next/link';

export default function NotFound() {
  return <section className="card fill notice"><h1>There’s no page here</h1><p>The address may be mistyped, or the page may have moved.</p><Link className="button go" href="/">See all jobs</Link></section>;
}
