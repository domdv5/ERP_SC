export function RequiredMark() {
  return (
    <span className="text-red-500" aria-hidden="true">
      {' '}
      *
    </span>
  )
}

export function RequiredFieldsLegend() {
  return (
    <p className="text-xs text-content-faint">
      <span className="text-red-500">*</span> Campo obligatorio
    </p>
  )
}
