export function TotalCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="card-hard p-4">
      <p className="font-mono text-[11px] uppercase tracking-wider text-content-muted">{label}</p>
      <p className="mt-1.5 font-display font-black text-3xl leading-none text-content tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-content-muted">{hint}</p>
    </div>
  )
}
