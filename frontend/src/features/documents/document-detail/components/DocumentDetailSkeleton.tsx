export function DocumentDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-surface-hover animate-pulse" />
        <div className="w-48 h-7 rounded-lg bg-surface-hover animate-pulse" />
      </div>
      <div className="bg-surface rounded-2xl border border-ui-border p-6 space-y-4">
        {[...Array(4)].map((_, index) => (
          <div
            key={index}
            className="h-6 rounded-lg bg-surface-hover animate-pulse"
            style={{ width: `${60 + index * 10}%` }}
          />
        ))}
      </div>
      <div className="bg-surface rounded-2xl border border-ui-border p-6 space-y-3">
        {[...Array(5)].map((_, index) => (
          <div key={index} className="h-10 rounded-lg bg-surface-hover animate-pulse" />
        ))}
      </div>
    </div>
  )
}
