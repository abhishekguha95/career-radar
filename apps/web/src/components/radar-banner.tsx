import { datasetOptions } from '../lib/presentation';
import type { DatasetOption } from '../lib/presentation';

export function RadarBanner({ dataset, stored, sources, remote }: {
  dataset: DatasetOption; stored: number; sources: number; remote: number;
}) {
  const scope = { real: 'Employer feeds only', demo: 'Samples and provider demos', all: 'All sources, including demos and discovery' };
  return <section className="radar-banner" aria-label={`Totals for ${datasetOptions[dataset].toLowerCase()}`}>
    <div className="radar-art" aria-hidden="true">
      <div className="sweep" />
      <i /><i /><i /><i /><i />
    </div>
    <div className="banner-title"><h1>Opportunity radar</h1><span>{scope[dataset]}</span></div>
    <div className="totals">
      <span><strong>{stored.toLocaleString('en')}</strong> stored postings</span>
      <span><strong>{sources.toLocaleString('en')}</strong> sources</span>
      <span><strong>{remote.toLocaleString('en')}</strong> listed as remote</span>
    </div>
  </section>;
}
