export default function Loading() {
  return <div role="status">
    <span className="sr-only">Loading workspace…</span>
    <div className="skeleton skeleton-heading" />
    <div className="skeleton skeleton-search" />
    <div className="results-layout">
      <div>{[0, 1, 2].map(item => <div className="skeleton skeleton-job" key={item} />)}</div>
      <div className="skeleton skeleton-detail" />
    </div>
  </div>;
}
