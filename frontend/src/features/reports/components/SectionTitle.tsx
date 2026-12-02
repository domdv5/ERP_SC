export function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="pt-2">
      <h2 className="text-content text-lg">{title}</h2>
      <p className="text-content-muted text-sm font-accent">{subtitle}</p>
    </div>
  )
}
