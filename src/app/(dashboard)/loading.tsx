export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-6">
      <div className="h-9 w-48 rounded-lg bg-muted" />
      <div className="space-y-px overflow-hidden rounded-lg">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 bg-muted" />)}
      </div>
    </div>
  );
}
