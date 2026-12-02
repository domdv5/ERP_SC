import { Loader2, ShieldCheck } from 'lucide-react'
import type { ExcessPartyType } from '@contracts/excesses'

import { Combobox, SegmentedToggle, ThousandsInput } from '@/components/shared'
import { NO_BRANCH } from '../excesses.constants'
import { useRegisterExcessForm } from './useRegisterExcessForm'

interface RegisterExcessPanelProps {
  // Pestaña activa de la lista: al cambiarla el panel cambia de tipo y limpia el tercero
  activePartyType: ExcessPartyType
}

export function RegisterExcessPanel({ activePartyType }: RegisterExcessPanelProps) {
  const {
    today,
    isCustomer,
    thirdPartyId,
    setThirdPartyId,
    setThirdPartyName,
    thirdPartySearch,
    setThirdPartySearch,
    branchId,
    setBranchId,
    amount,
    setAmount,
    date,
    setDate,
    error,
    setError,
    isLoadingParties,
    partyOptions,
    branches,
    hasBranches,
    branchesState,
    isLoadingBranches,
    isFetchingBranches,
    refetchBranches,
    isPending,
    changePartyType,
    handleSubmit,
    receiptScope,
    partyLabel,
  } = useRegisterExcessForm(activePartyType)

  return (
    <aside
      aria-label="Registrar excedente"
      className="card-hard self-start border-l-[6px] border-l-brand-secondary"
    >
      <div className="px-5 py-3 border-b-2 border-ui-border-medium">
        <h2 className="text-base text-content">Registrar excedente</h2>
        <p className="text-xs text-content-muted">Queda disponible de inmediato</p>
      </div>
      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-content-secondary">
            A favor de <span className="text-red-500">*</span>
          </span>
          <SegmentedToggle
            checked={!isCustomer}
            onChange={(checked) => changePartyType(checked ? 'supplier' : 'customer')}
            uncheckedLabel="Cliente"
            checkedLabel="Proveedor"
            disabled={isPending}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-content-secondary">
            {isCustomer ? 'Cliente' : 'Proveedor'} <span className="text-red-500">*</span>
          </span>
          <Combobox
            value={thirdPartyId}
            onChange={(id, option) => {
              setThirdPartyId(id)
              setThirdPartyName(option.label)
              setBranchId('')
              setError(null)
            }}
            options={partyOptions}
            isLoading={isLoadingParties}
            placeholder={isCustomer ? 'Busca un cliente...' : 'Busca un proveedor...'}
            searchValue={thirdPartySearch}
            onSearchChange={setThirdPartySearch}
            disabled={isPending}
          />
          <p className="text-xs text-content-muted">
            {isCustomer
              ? 'Solo busca terceros marcados como cliente.'
              : 'Solo busca terceros marcados como proveedor.'}
          </p>
        </div>

        {isCustomer && thirdPartyId && isLoadingBranches && (
          <div className="h-10 rounded-md bg-surface-hover animate-pulse" />
        )}
        {branchesState === 'failed' && (
          <p className="text-xs text-red-500 font-accent">
            No se pudieron cargar las sucursales del cliente.{' '}
            <button
              type="button"
              onClick={() => void refetchBranches()}
              disabled={isFetchingBranches}
              className="btn-secondary px-2 py-0.5 text-xs disabled:opacity-60"
            >
              {isFetchingBranches ? 'Reintentando...' : 'Reintentar'}
            </button>
          </p>
        )}
        {hasBranches && (
          <div className="space-y-1.5">
            <label
              htmlFor="excess-branch"
              className="block text-xs font-semibold text-content-secondary"
            >
              Sucursal <span className="text-red-500">*</span>
            </label>
            <select
              id="excess-branch"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              disabled={isPending}
              className="input-hard w-full px-3 py-2 text-sm text-content border-ui-border-medium"
            >
              <option value="">Selecciona una sucursal...</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
              <option value={NO_BRANCH}>Sin sucursal (cuentas de la sede)</option>
            </select>
            <p className="text-xs text-content-muted">
              Este cliente tiene {branches.length}{' '}
              {branches.length === 1 ? 'sucursal' : 'sucursales'}: elige a cuál pertenece la plata.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="excess-amount"
              className="block text-xs font-semibold text-content-secondary"
            >
              Valor <span className="text-red-500">*</span>
            </label>
            <ThousandsInput
              id="excess-amount"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              disabled={isPending}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="excess-date"
              className="block text-xs font-semibold text-content-secondary"
            >
              Fecha <span className="text-red-500">*</span>
            </label>
            <input
              id="excess-date"
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
              disabled={isPending}
              className="input-hard w-full px-3 py-2 text-sm text-content border-ui-border-medium"
            />
          </div>
        </div>

        {partyLabel && (
          <div className="flex items-start gap-2 p-3 border-2 border-ui-border-medium bg-surface-raised rounded-sm text-sm text-content-secondary">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Solo <b className="text-content">{partyLabel}</b> lo podrá usar, completo, en{' '}
              {isCustomer ? `un recibo de caja de ${receiptScope}.` : 'un egreso a su nombre.'}
            </span>
          </div>
        )}

        {error && <p className="text-xs text-red-500 font-accent">{error}</p>}

        <button
          type="submit"
          disabled={isPending}
          className="btn-primary flex items-center justify-center gap-2 px-4 py-2 text-sm disabled:opacity-60"
        >
          {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          Registrar excedente
        </button>
      </form>
    </aside>
  )
}
