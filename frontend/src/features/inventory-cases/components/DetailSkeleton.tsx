export function DetailSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="h-4 w-48 rounded bg-surface-hover" />
      <div className="card-hard h-40 bg-surface-hover" />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="card-hard h-96 bg-surface-hover" />
        <div className="card-hard h-96 bg-surface-hover" />
      </div>
    </div>
  )
}
