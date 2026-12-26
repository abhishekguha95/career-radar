'use client';

import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Clock3, FileText, History, Link2, MapPin, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { JobDetail } from '@career-radar/contracts';
import { employmentLabel, formatDate, geography, marketOptions, marketSignal, observationSignal, observedAgo, sourceLabel, sponsorshipSignal } from '../lib/presentation';
import { Badge, EmployerMark, Workplace } from './shared';

const tabs = ['Overview', 'Evidence', 'History'] as const;
const explanations: Record<string, string> = {
  EXPLICIT_INDIA_REMOTE_PERMISSION: 'The source explicitly permits working remotely from India.',
  EXPLICIT_RESIDENCE_EXCLUSION: 'The source states a current-residence restriction that conflicts with working from India.',
  NO_EXPLICIT_INDIA_REMOTE_EVIDENCE: 'The source does not establish whether the role can be performed remotely from India.',
  CONFLICTING_GEOGRAPHY_EVIDENCE: 'The posting contains conflicting permission and residence requirements.',
  CONTEXT_REQUIRES_REVIEW: 'Qualifying language means the statement needs a closer review.',
  CONFLICTING_WORKPLACE_METADATA: 'The description and structured workplace setting disagree.',
  EXPLICIT_SPONSORSHIP_OFFERED: 'The posting explicitly states that the employer sponsors visas.',
  VISA_SUPPORT_INDICATED: 'The posting mentions visa support with relocation, without an explicit sponsorship commitment.',
  EXPLICIT_NO_SPONSORSHIP: 'The posting states that visa sponsorship is not offered for this role.',
  EXISTING_RIGHT_TO_WORK_REQUIRED: 'The posting requires an existing right to work in the hiring country.',
  CONFLICTING_SPONSORSHIP_EVIDENCE: 'The posting contains both sponsorship support and right-to-work or no-sponsorship statements.',
  DESTINATION_SCOPED_SPONSORSHIP: 'Sponsorship is limited to some destinations; check which location applies.',
  RELOCATION_WITHOUT_SPONSORSHIP_STATEMENT: 'Relocation help is mentioned, but relocation alone does not establish visa sponsorship.',
  NO_EXPLICIT_SPONSORSHIP_EVIDENCE: 'The posting does not state whether visa sponsorship is available.',
  LOCATION_TEXT: 'A country or city in the posted locations was recognized.',
  SOURCE_COUNTRY_CODE: 'The source supplied a country code.',
  SOURCE_ADDRESS_COUNTRY: 'The source supplied a structured address country.',
  EUROPE_REGION_ONLY: 'The source names Europe as a region without a specific country.',
  UNRECOGNIZED_LOCATION: 'At least one posted location names no recognized country or city (for example "Remote" or "Worldwide").',
  NO_LOCATION: 'The source provides no location.',
};

export function JobInspector({ job, now, explicit, backTo }: { job: JobDetail; now: string; explicit: boolean; backTo: string }) {
  const [active, setActive] = useState<(typeof tabs)[number]>('Overview');
  const [rawOpen, setRawOpen] = useState(false);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const signal = geography(job);
  const sponsorship = sponsorshipSignal(job);
  const market = marketSignal(job);
  const observation = observationSignal(job);
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
    setActive(tabs[next]!);
    buttons.current[next]?.focus();
  };
  return <aside className="inspector" id="job-details" data-explicit={explicit} aria-label="Posting details">
    <a className="back-results" href={backTo}><ArrowLeft size={16} />Back to results</a>
    <div className="inspector-heading">
      <div className="inspector-top">
        <EmployerMark employer={job.employer} />
        <div><strong>{job.employer}</strong><p>{job.source.provider.toLowerCase()} · {sourceLabel(job.source)}</p></div>
        <a className="button button-green original-link" href={job.canonicalUrl} target="_blank" rel="noopener noreferrer">
          View original posting<ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      <h2>{job.title}</h2>
      <div className="job-meta">
        <span><MapPin size={14} aria-hidden="true" />{job.location ?? 'Location not provided'}</span>
        <Workplace location={job.location} workplace={job.workplace} />
        <span>{employmentLabel(job.employmentType)}</span>
      </div>
      {observation.informative && <Badge tone={observation.tone}>{observation.label}</Badge>}
    </div>
    <div className="inspector-tabs" role="tablist" aria-label="Posting information">{tabs.map((tab, index) => <button key={tab} ref={(element) => { buttons.current[index] = element; }} role="tab" id={`tab-${tab}`} aria-controls={`panel-${tab}`} aria-selected={active === tab} tabIndex={active === tab ? 0 : -1} onKeyDown={(event) => keyDown(event, index)} onClick={() => setActive(tab)}>{tab === 'Overview' ? <FileText size={14} /> : tab === 'Evidence' ? <ShieldCheck size={14} /> : <History size={14} />}{tab}{tab === 'History' && <span>{job.provenance.history.total}</span>}</button>)}</div>
    <section key={active} className="inspector-content" role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} tabIndex={0}>
      {active === 'Overview' && <><div className={`signal-summary signal-${signal.tone}`}><ShieldCheck size={20} /><div><strong>{signal.label}</strong><p>India-remote geography signal</p></div></div><h3>About this role</h3><div className="job-description">{job.description ?? 'The source did not provide a description.'}</div><dl className="detail-dates"><div><dt>First observed</dt><dd>{formatDate(job.firstSeenAt)}</dd></div><div><dt>Content last changed</dt><dd>{job.revision > 1 ? formatDate(job.contentChangedAt) : 'Unchanged since first seen'}</dd></div><div><dt>Last observed</dt><dd title={job.lastSeenAt}>{observedAgo(job.lastSeenAt, now)}</dd></div><div><dt>Posted by employer</dt><dd>{formatDate(job.postedAt)}</dd></div></dl><p className={`observation-note observation-${observation.tone}`}><strong>{observation.label}.</strong> {observation.detail}{job.observation.latestCompleteCollectionAt && <> Latest complete collection {formatDate(job.observation.latestCompleteCollectionAt)}.</>}</p><p className="small-note">Observation dates describe when Career Radar saw this posting. They do not establish when the employer first published it.</p></>}
      {active === 'Evidence' && <><div className={`signal-summary signal-${signal.tone}`}><TriangleAlert size={20} /><div><strong>{signal.label}</strong><p>India-remote geography signal</p></div></div><h3>Why this signal?</h3>{job.eligibility ? job.eligibility.reasonCodes.map((reason) => <p className="reason" key={reason}>{explanations[reason] ?? reason.replaceAll('_', ' ').toLowerCase()}</p>) : <p>This posting has not been assessed yet.</p>}{job.eligibility?.evidence.map((evidence, index) => <blockquote key={`${evidence.field}-${index}`}><p>“{evidence.text}”</p><footer>{evidence.field === 'description' ? 'Posting description' : 'Posted location'} · observed {formatDate(evidence.observedAt)}</footer></blockquote>)}<p className="small-note">{job.eligibility?.disclaimer ?? 'Work authorization, sponsorship and overall application eligibility require verification.'}</p><div className={`signal-summary signal-${sponsorship.tone}`}><ShieldCheck size={20} /><div><strong>{sponsorship.label}</strong><p>Europe sponsorship statement</p></div></div>{job.sponsorship ? job.sponsorship.reasonCodes.map((reason) => <p className="reason" key={reason}>{explanations[reason] ?? reason.replaceAll('_', ' ').toLowerCase()}</p>) : <p>Sponsorship wording has not been assessed yet.</p>}{job.sponsorship?.evidence.map((evidence, index) => <blockquote key={`sponsorship-${index}`}><p>“{evidence.text}”</p><footer>Posting description · observed {formatDate(evidence.observedAt)}</footer></blockquote>)}{job.sponsorship && <p className="small-note">{job.sponsorship.disclaimer}</p>}<div className={`signal-summary signal-${market.tone}`}><MapPin size={20} /><div><strong>{market.label}</strong><p>Location market</p></div></div>{job.market ? job.market.reasonCodes.map((reason) => <p className="reason" key={reason}>{explanations[reason] ?? reason.replaceAll('_', ' ').toLowerCase()}</p>) : <p>Locations have not been assessed yet.</p>}{job.market?.evidence.map((evidence, index) => <blockquote key={`market-${index}`}><p>“{evidence.text}”</p><footer>{{ location: 'Posted location', allLocations: 'Listed location', country: 'Source country code', addressCountry: 'Source address' }[evidence.field]} · {marketOptions[evidence.market]}{evidence.country ? ` (${evidence.country})` : ''}</footer></blockquote>)}{job.market && <p className="small-note">{job.market.disclaimer}</p>}<div className="provenance-box"><strong><Link2 size={14} />Source record</strong><dl><div><dt>Provider</dt><dd>{job.source.provider} · {job.source.region}</dd></div><div><dt>Posting ID</dt><dd>{job.externalId}</dd></div><div><dt>Rule versions</dt><dd>{[job.eligibility?.classifierVersion, job.sponsorship?.classifierVersion, job.market?.classifierVersion].filter(Boolean).join(', ') || 'Not assessed'}</dd></div><div><dt>Mapping</dt><dd>{job.provenance.currentSnapshot.mappingVersion}</dd></div></dl><button className="text-button" onClick={() => setRawOpen(!rawOpen)} aria-expanded={rawOpen}>{rawOpen ? 'Hide' : 'View'} original source payload</button>{rawOpen && <pre className="raw-payload">{JSON.stringify(job.provenance.currentSnapshot.raw, null, 2)}</pre>}</div></>}
      {active === 'History' && <><h3>How this posting changed</h3><p className="small-note">A version is preserved when source content changes. Unchanged observations refresh the date without adding a version.</p><ol className="history-list">{job.provenance.history.data.map((version) => <li key={version.id}><span className="history-marker"><Check size={12} /></span><div><strong>Version {version.revision}{version.revision === job.provenance.currentSnapshot.revision && <span className="current-label">Current</span>}</strong><p>{version.title}</p><time dateTime={version.observedAt}>{formatDate(version.observedAt)}</time><small>{version.mappingVersion}</small></div></li>)}</ol>{job.provenance.history.hasMore && <p className="small-note">Showing the most recent 20 versions. Older history remains stored.</p>}<div className="observation-footnote"><Clock3 size={15} />Latest observation: {formatDate(job.provenance.latestObservation.observedAt)}</div></>}
    </section>
  </aside>;
}
