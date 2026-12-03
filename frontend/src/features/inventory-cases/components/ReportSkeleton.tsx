export function ReportSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="card-hard h-24 bg-surface-hover" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-hard h-72 bg-surface-hover" />
        <div className="card-hard h-72 bg-surface-hover" />
      </div>
      <div className="card-hard h-64 bg-surface-hover" />
    </div>
  )
}
