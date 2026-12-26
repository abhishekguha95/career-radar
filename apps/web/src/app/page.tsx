import Link from 'next/link';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ApiReadError, readJob, readJobs, readSources } from '../lib/api.server';
import { datasetOptions, geography, jobsHref, lastChange, marketSignal, observationSignal, observedAgo, parseFilters, sourceDataset, sourceLabel, sponsorshipSignal, workplaceLabel } from '../lib/presentation';
import type { PageParams } from '../lib/presentation';
import { Badge, EmptyJobs, FilterProblem, Offline } from '../components/shared';
import { EmployerMark } from '../components/employer-mark';
import { SearchFilters } from '../components/filters';
import { JobInspector } from '../components/job-inspector';

export const dynamic = 'force-dynamic';

const scopes = { real: 'Employer feeds only', demo: 'Samples and provider demos', all: 'All sources, including demos and discovery' } as const;

export default async function Jobs({ searchParams }: { searchParams: Promise<PageParams> }) {
  const now = new Date().toISOString();
  let parsed: ReturnType<typeof parseFilters>;
  try { parsed = parseFilters(await searchParams, new Date(now)); } catch { return <FilterProblem />; }
  const { query, filters, selectedId, sourcesQuery } = parsed;
  try {
    const [result, sources] = await Promise.all([readJobs(query), readSources(sourcesQuery)]);
    const sourceFilter = sources.data.find(source => source.id === filters.source);
    const missingSource = Boolean(filters.source && !sourceFilter);
    const { total, totalPages, hasNext } = result.pagination;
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
    const step = (page: number, enabled: boolean, label: string, icon: React.ReactNode) => enabled
      ? <Link href={jobsHref(filters, { page })} aria-label={label} className="button icon" prefetch={false}>{icon}</Link>
      : <button type="button" className="button icon" aria-label={label} disabled>{icon}</button>;
    return <div className={detail || detailUnavailable ? 'split' : undefined}>
      <section id="results" className="card fill" aria-label="Jobs">
        <div className="card-head">
          <h1>{filters.market === 'INDIA' ? 'Jobs in India' : 'All jobs'}</h1>
          <section className="totals" aria-label={`Totals for ${datasetOptions[filters.dataset].toLowerCase()}`}>
            <strong>{totalStored.toLocaleString('en')}</strong> stored jobs from <strong>{sources.data.length.toLocaleString('en')}</strong> {sources.data.length === 1 ? 'source' : 'sources'}, <strong>{remoteStored.toLocaleString('en')}</strong> listed as remote. {scopes[filters.dataset]}.
          </section>
        </div>
        <SearchFilters filters={filters} sourceScope={sourceFilter && sourceDataset(sourceFilter.purpose)} />
        <div className="results-head">
          <h2>{total.toLocaleString('en')} {total === 1 ? 'job' : 'jobs'}</h2>
          {sourceFilter && <span className="source-chip">From <strong>{sourceFilter.employer}</strong><Link href={jobsHref(filters, { source: '', page: 1 })} aria-label="Remove source filter" prefetch={false}><X size={14} aria-hidden="true" /></Link></span>}
          <span className="soft">Most recently observed first</span>
        </div>
        <div className="table-scroll">
          {missingSource ? <div className="notice" role="alert">
            <h2>This source isn’t available in this dataset</h2>
            <p>Remove the source to search this dataset with your other filters.</p>
            <Link className="button" href={jobsHref(filters, { source: '', page: 1 })} prefetch={false}>Remove source filter</Link>
          </div> : pastEnd ? <div className="notice">
            <h2>Page {filters.page} is beyond these results</h2>
            <p>Your search has {total.toLocaleString('en')} {total === 1 ? 'result' : 'results'} across {totalPages} {totalPages === 1 ? 'page' : 'pages'}.</p>
            <Link className="button" href={jobsHref(filters, { page: totalPages })} prefetch={false}>Go to page {totalPages}</Link>
          </div> : !result.data.length ? <EmptyJobs hasStoredJobs={totalStored > 0} filters={filters} />
          : <table className="table jobs-table">
            <colgroup><col style={{ width: '45%' }} /><col style={{ width: '18%' }} /><col style={{ width: '24%' }} /><col style={{ width: '13%' }} /></colgroup>
            <thead><tr><th scope="col">Job</th><th scope="col">Company</th><th scope="col">Place</th><th scope="col" className="end">Last change</th></tr></thead>
            <tbody>{result.data.map(job => {
              const signal = geography(job);
              const sponsorship = sponsorshipSignal(job);
              const observation = observationSignal(job);
              const change = lastChange(job, now);
              const signals = [observation.informative && observation, job.eligibility && job.eligibility.result !== 'UNKNOWN' && signal, sponsorship.informative && sponsorship].filter(item => !!item);
              const place = [job.workplace !== 'UNKNOWN' && job.location?.trim().toLowerCase() !== workplaceLabel(job.workplace).toLowerCase() && workplaceLabel(job.workplace),
                (!filters.market || (job.market?.markets.length ?? 0) > 1) && marketSignal(job).label].filter(Boolean).join(', ');
              return <tr key={job.id} id={`result-${job.id}`}>
                <th scope="row"><Link className="row-link" prefetch={false} href={`${jobsHref(filters, { job: job.id })}#job-details`}
                  aria-label={`View ${job.title} at ${job.employer}`} aria-current={detail?.id === job.id ? 'true' : undefined}>
                  <EmployerMark employer={job.employer} /><span>{job.title}</span></Link>
                  {signals.length > 0 && <span className="row-badges">{signals.map(item => <Badge key={item.label} tone={item.tone}>{item.label}</Badge>)}</span>}</th>
                <td><span className="clip" title={job.employer}>{job.employer}</span>{job.source.purpose !== 'EMPLOYER' && <span className="note">{sourceLabel(job.source)}</span>}</td>
                <td><span className="clip" title={job.location ?? undefined}>{job.location ?? 'Not provided'}</span>{place && <span className="note">{place}</span>}</td>
                <td className="end" title={`Last observed ${observedAgo(job.lastSeenAt, now)}`}>{change.when}<span className="note">{change.what}</span></td>
              </tr>;
            })}</tbody>
          </table>}
        </div>
        {total > 0 && !pastEnd && !missingSource && <div className="card-foot pagination" aria-label="Pagination" role="group">
          <span>Page {filters.page} of {totalPages}</span>
          {step(filters.page - 1, filters.page > 1, 'Previous page', <ChevronLeft size={16} aria-hidden="true" />)}
          {step(filters.page + 1, hasNext, 'Next page', <ChevronRight size={16} aria-hidden="true" />)}
          <span>Remote jobs may be limited to some countries. <Link className="link" href="/guide" prefetch={false}>How to read the labels</Link></span>
        </div>}
      </section>
      {detail ? <JobInspector key={detail.id} job={detail} now={now} explicit={Boolean(selectedId)} backTo={result.data.some(job => job.id === selected) ? `#result-${selected}` : '#results'} />
        : detailUnavailable && <aside className="card fill notice" id="job-details" role="alert"><h2>This job couldn’t be loaded</h2><p>It may no longer be stored here. Choose another job or refresh the list.</p></aside>}
    </div>;
  } catch (error) { return <Offline requestId={error instanceof ApiReadError ? error.requestId : null} />; }
}
