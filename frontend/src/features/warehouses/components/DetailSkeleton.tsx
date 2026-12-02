export function DetailSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-surface-hover shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-6 w-48 rounded bg-surface-hover" />
          <div className="h-4 w-64 rounded bg-surface-hover" />
        </div>
      </div>
      <div className="h-20 rounded-2xl bg-surface-hover" />
      <div className="h-56 rounded-2xl bg-surface-hover" />
    </div>
  )
}
