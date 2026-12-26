import Link from 'next/link';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3, MapPin, X } from 'lucide-react';
import { ApiReadError, readJob, readJobs, readSources } from '../lib/api.server';
import { changeLabel, employmentLabel, geography, jobsHref, marketSignal, observationSignal, observedAgo, parseFilters, sourceDataset, sourceLabel, sponsorshipSignal } from '../lib/presentation';
import type { PageParams } from '../lib/presentation';
import { Badge, EmptyJobs, FilterProblem, NoSelection, Offline, EmployerMark, Workplace } from '../components/shared';
import { RefreshButton } from '../components/navigation';
import { RadarBanner } from '../components/radar-banner';
import { SearchFilters } from '../components/filters';
import { JobInspector } from '../components/job-inspector';

export const dynamic = 'force-dynamic';

export default async function Opportunities({ searchParams }: { searchParams: Promise<PageParams> }) {
  const now = new Date().toISOString();
  let parsed: ReturnType<typeof parseFilters>;
  try { parsed = parseFilters(await searchParams, new Date(now)); } catch { return <FilterProblem />; }
  const { query, filters, selectedId, sourcesQuery } = parsed;
  try {
    const [result, sources] = await Promise.all([readJobs(query), readSources(sourcesQuery)]);
    const sourceFilter = sources.data.find(source => source.id === filters.source);
    const missingSource = Boolean(filters.source && !sourceFilter);
    const { total, totalPages } = result.pagination;
    const pastEnd = total > 0 && filters.page > totalPages;
    const selected = missingSource || pastEnd ? undefined : selectedId || result.data[0]?.id;
    let detail = null;
    let detailUnavailable = false;
    if (selected) {
      try { detail = (await readJob(selected)).data; }
      catch { detailUnavailable = true; }
    }
    const totalStored = sources.data.reduce((sum, source) => sum + source.jobCount, 0);
    const remoteStored = sources.data.reduce((sum, source) => sum + source.remoteCount, 0);
    return <>
      <RadarBanner dataset={filters.dataset} stored={totalStored} sources={sources.data.length} remote={remoteStored} />
      <SearchFilters filters={filters} sourceScope={sourceFilter && sourceDataset(sourceFilter.purpose)} />
      {sourceFilter && <div className="source-filter-chip">Source: <strong>{sourceFilter.employer}</strong><Link href={jobsHref(filters, { source: '', page: 1 })} aria-label="Remove source filter" prefetch={false}><X size={14} /></Link></div>}
      <div className="results-heading">
        <div>
          <h2>{result.pagination.total.toLocaleString('en')} {result.pagination.total === 1 ? 'opportunity' : 'opportunities'}</h2>
          <span>Most recently observed first</span>
        </div>
        <RefreshButton />
      </div>
      {missingSource ? <section className="empty-panel" role="alert">
        <h2>This source isn’t available in this dataset</h2>
        <p>Remove the source to search this dataset with your other filters.</p>
        <Link className="button button-green" href={jobsHref(filters, { source: '', page: 1 })} prefetch={false}>Remove source filter</Link>
      </section> : pastEnd ? <section className="empty-panel">
        <h2>Page {filters.page} is beyond these results</h2>
        <p>Your search has {total.toLocaleString('en')} {total === 1 ? 'result' : 'results'} across {totalPages} {totalPages === 1 ? 'page' : 'pages'}.</p>
        <Link className="button button-green" href={jobsHref(filters, { page: totalPages })} prefetch={false}>Go to page {totalPages}</Link>
      </section> : <div className="results-layout">
        <section id="results" className="results-column" aria-label="Opportunities">
        {result.data.length ? <div className="job-list">{result.data.map((job) => {
          const signal = geography(job);
          const sponsorship = sponsorshipSignal(job);
          const market = marketSignal(job);
          const observation = observationSignal(job);
          return <Link key={job.id} id={`result-${job.id}`} prefetch={false}
            href={`${jobsHref(filters, { job: job.id })}#job-details`}
            className="job-card" aria-label={`View ${job.title} at ${job.employer}`}
            aria-current={detail?.id === job.id ? 'true' : undefined}>
            <div className="job-card-top">
              <EmployerMark employer={job.employer} />
              <div>
                <h3>{job.title}</h3>
                <p>{job.employer} <span>· {sourceLabel(job.source)}</span></p>
              </div>
              <ChevronRight className="card-arrow" size={18} aria-hidden="true" />
            </div>
            <div className="job-meta">
              <span><MapPin size={14} aria-hidden="true" />{job.location ?? 'Location not provided'}</span>
              <Workplace location={job.location} workplace={job.workplace} />
              {job.employmentType !== 'UNKNOWN' && <span>{employmentLabel(job.employmentType)}</span>}
            </div>
            <div className="job-card-bottom">
              <span className="badge-row">
                {observation.informative && <Badge tone={observation.tone}>{observation.label}</Badge>}
                <Badge tone={market.tone}>{market.label}</Badge>
                {job.eligibility && job.eligibility.result !== 'UNKNOWN' && <Badge tone={signal.tone}>{signal.label}</Badge>}
                {sponsorship.informative && <Badge tone={sponsorship.tone}>{sponsorship.label}</Badge>}
              </span>
              <span className="age" title={`Last observed ${observedAgo(job.lastSeenAt, now)}`}>
                <Clock3 size={13} aria-hidden="true" />{changeLabel(job, now)}
              </span>
            </div>
          </Link>;
        })}</div> : <EmptyJobs hasStoredJobs={totalStored > 0} filters={filters} />}
        <div className="pagination" aria-label="Pagination"><span>{result.pagination.total ? `Page ${filters.page} of ${result.pagination.totalPages}` : 'No results'} · {result.pagination.total} total</span><div>{filters.page > 1 ? <Link href={jobsHref(filters, { page: filters.page - 1 })} aria-label="Previous page" className="page-button" prefetch={false}><ChevronLeft size={16} /></Link> : <button className="page-button" aria-label="Previous page" disabled><ChevronLeft size={16} /></button>}{result.pagination.hasNext ? <Link href={jobsHref(filters, { page: filters.page + 1 })} aria-label="Next page" className="page-button" prefetch={false}><ChevronRight size={16} /></Link> : <button className="page-button" aria-label="Next page" disabled><ChevronRight size={16} /></button>}</div></div>
      </section>{detail ? <JobInspector key={detail.id} job={detail} now={now} explicit={Boolean(selectedId)} backTo={result.data.some(job => job.id === selected) ? `#result-${selected}` : '#results'} /> : detailUnavailable ? <aside className="inspector empty-panel" id="job-details" role="alert"><h3>This posting couldn’t be loaded</h3><p>It may no longer be available in this workspace. Choose another posting or refresh the list.</p></aside> : <NoSelection />}</div>}
      <footer className="page-footer"><Link href="/guide" prefetch={false}>Remote roles may have location restrictions. Learn how signals work<ArrowUpRight size={13} /></Link><Link href="/sources" prefetch={false}>Review source health<ArrowUpRight size={13} /></Link></footer>
    </>;
  } catch (error) { return <Offline requestId={error instanceof ApiReadError ? error.requestId : null} />; }
}
