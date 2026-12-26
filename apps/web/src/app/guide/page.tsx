import Link from 'next/link';

export default function Guide() {
  return <article className="card doc help">
    <h1>Help</h1>
    <p>What each label tells you, and what it leaves for you to check before you apply.</p>
    <section>
    <h2>Where you can work</h2>
    <p>“India remote supported” means the posting explicitly supports performing the role remotely from India. Work authorization, sponsorship, and overall application eligibility still need verification.</p>
    <p>“Needs verification” is a useful result. “Remote,” regional wording, or relocation support alone cannot establish whether you can work from India. Job lists show this label only when the posting states something. The Evidence tab always shows it.</p>
    </section>
    <section>
    <h2>What the dates mean</h2>
    <p>“Last observed” is when Career Radar saw a posting. The employer’s publication date is shown separately when available.</p>
    <p>Changed content is preserved as another version. An unchanged observation updates freshness without creating another content version, so lists show when a posting was first seen or last changed, not when it was last collected again.</p>
    <p>“Not seen in latest collection” means the posting was absent from its source’s latest complete, successful collection. It stays visible and is not marked closed: absence can also mean a temporary unlisting.</p>
    </section>
    <section>
    <h2>Look around with sample data</h2>
    <p>Sample data is fictional and stays separate from live collections. Provider demo feeds are labelled too, so you can tell them apart from an employer’s real hiring feed.</p>
    <p>Run <code>npm run demo</code> in the project folder, then refresh All jobs. Collection is explicit: refreshing a page only reloads stored data.</p>
    <p><Link href="/?dataset=demo" className="link" prefetch={false}>Browse sample postings</Link></p>
    </section>
  </article>;
}
