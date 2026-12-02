interface DateRangeFilterProps {
  from: string
  to: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
}

const labelClass = 'flex items-center gap-1.5 text-xs text-content-muted'
const inputClass = 'input-hard text-sm border-ui-border-medium px-3 py-1.5 text-content'

export function DateRangeFilter({ from, to, onFromChange, onToChange }: DateRangeFilterProps) {
  return (
    <>
      <label className={labelClass}>
        Desde
        <input
          type="date"
          value={from}
          onChange={(e) => onFromChange(e.target.value)}
          max={to || undefined}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Hasta
        <input
          type="date"
          value={to}
          onChange={(e) => onToChange(e.target.value)}
          min={from || undefined}
          className={inputClass}
        />
      </label>
    </>
  )
}
