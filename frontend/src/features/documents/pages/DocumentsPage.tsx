import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { FileText, CheckCircle2, Clock, Plus } from 'lucide-react'
import { getDocuments } from '../api'
import { useAuthStore } from '@/stores/auth.store'
import {
  StatsGrid,
  TableToolbar,
  TableSkeleton,
  EmptyState,
  ErrorState,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  FilterRow,
} from '@/components/shared'
import { cn, daysSince, formatDaysSince } from '@/lib/utils'
import { formatCOP, formatDateOnly } from '@/lib/format'
import { visibleDocumentTypes } from '@/lib/document-permissions'
import {
  DOCUMENTS_STATUS_OPTIONS,
  ALL_TYPES,
  DOCUMENTS_TABLE_COLUMNS,
  INVOICE_STATE_OPTIONS,
  PV_CONVERSION_BADGE,
} from '../documents.constants'
import { getDocumentLabel, operationFormTypes } from '../documents.rules'
import { DOC_TYPE_BADGE, DOC_STATUS_BADGE, INVOICE_STATE_BADGE } from '@/lib/document-badges'
import { HistoryLine } from '../components/HistoryLine'
import type { DocumentType, DocumentStatus, ElectronicInvoiceState } from '../types'

export default function DocumentsPage() {
  const navigate = useNavigate()
  const userPermissions = useAuthStore((state) => state.user?.permissions ?? [])
  const canCreateOperation = operationFormTypes(userPermissions).length > 0

  // Tipos que este usuario puede crear o anular; se usan para acotar el listado.
  const allowedTypes = visibleDocumentTypes(userPermissions)

  // En el filtro de tipo solo se muestran los que el usuario puede crear o anular (más la opción "Todos").
  const visibleTypeOptions =
    allowedTypes.length > 0
      ? ALL_TYPES.filter(
          (option) => option.value === '' || allowedTypes.includes(option.value as DocumentType),
        )
      : ALL_TYPES

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<DocumentType | ''>('')
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | ''>('')
  const [selectedInvoiceState, setSelectedInvoiceState] = useState<ElectronicInvoiceState | ''>('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE)

  const [debouncedSearch] = useDebounce(search, 400)

  const canFilterInvoices =
    allowedTypes.includes('POSO') && (typeFilter === '' || typeFilter === 'POSO')
  const invoiceStateFilter = canFilterInvoices ? selectedInvoiceState : ''

  // Volver a la página 1 cuando cambian los filtros.
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, typeFilter, statusFilter, invoiceStateFilter])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'documents',
      debouncedSearch,
      typeFilter,
      statusFilter,
      invoiceStateFilter,
      page,
      limit,
    ],
    queryFn: () =>
      getDocuments({
        search: debouncedSearch || undefined,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        invoiceState: invoiceStateFilter || undefined,
        page,
        limit,
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  })

  const items = data?.items ?? []
  const meta = data?.meta
  const total = meta?.total ?? 0
  const totalPages = meta?.totalPages ?? 1
  const confirmedCount = meta?.confirmedCount ?? 0
  const draftCount = meta?.draftCount ?? 0

  const statCards = [
    {
      label: 'Total',
      value: total,
      icon: FileText,
      bg: 'bg-brand-primary/10',
      fg: 'text-brand-primary dark:text-content',
    },
    {
      label: 'Confirmados',
      value: confirmedCount,
      icon: CheckCircle2,
      bg: 'bg-brand-secondary/10',
      fg: 'text-brand-secondary',
    },
    {
      label: 'Borradores',
      value: draftCount,
      icon: Clock,
      bg: 'bg-amber-500/10',
      fg: 'text-amber-500',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-content">Operaciones</h1>
          <p className="text-content-muted text-sm mt-0.5 font-accent">
            Compras, ajustes y traslados de inventario
          </p>
        </div>
        <div className="flex items-center gap-3">
          {canCreateOperation && (
            <button
              onClick={() => navigate('/documents/new')}
              className="btn-primary flex items-center gap-2 px-4 py-2 text-sm"
            >
              <Plus className="w-4 h-4" />
              Nueva operación
            </button>
          )}
        </div>
      </div>

      <StatsGrid cards={statCards} isLoading={isLoading} />

      {/* Table card */}
      <div className="card-hard overflow-hidden">
        {/* Toolbar row */}
        <div className="border-b border-ui-border">
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            placeholder="Buscar por número..."
            isLoading={isLoading}
            itemCount={items.length}
            total={total}
            onRefresh={refetch}
          />
          {/* Extra filter row */}
          <FilterRow>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as DocumentType | '')}
              className="input-hard max-w-full text-sm border-ui-border-medium px-3 py-1.5 text-content transition-all"
            >
              {visibleTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as DocumentStatus | '')}
              className="input-hard max-w-full text-sm border-ui-border-medium px-3 py-1.5 text-content transition-all"
            >
              {DOCUMENTS_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {canFilterInvoices && (
              <select
                value={selectedInvoiceState}
                onChange={(event) =>
                  setSelectedInvoiceState(event.target.value as ElectronicInvoiceState | '')
                }
                className="input-hard max-w-full text-sm border-ui-border-medium px-3 py-1.5 text-content transition-all"
              >
                {INVOICE_STATE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </FilterRow>
        </div>

        {isError && <ErrorState message="Error al cargar las operaciones" onRetry={refetch} />}

        {isLoading && <TableSkeleton rows={6} widths={['w-28', 'w-36', 'w-24', 'w-20']} />}

        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            icon={FileText}
            title={
              debouncedSearch
                ? `Sin resultados para "${debouncedSearch}"`
                : 'No hay operaciones registradas'
            }
            description={
              debouncedSearch
                ? 'Prueba con otro número de operación'
                : canCreateOperation
                  ? 'Crea la primera con el botón "Nueva operación"'
                  : 'Aún no se ha registrado ninguna'
            }
          />
        )}

        {!isLoading && !isError && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ui-border">
                  {DOCUMENTS_TABLE_COLUMNS.map((header) => (
                    <th
                      key={header}
                      className="text-left text-xs font-semibold text-content-faint uppercase tracking-wider px-5 py-3"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-divide">
                {items.map((doc) => {
                  const typeInfo = DOC_TYPE_BADGE[doc.type]
                  const statusInfo = DOC_STATUS_BADGE[doc.status]
                  const invoiceBadge =
                    doc.electronicInvoice && INVOICE_STATE_BADGE[doc.electronicInvoice.state]
                  // El bloque de conversión solo llega en preventas y remisiones, y puede venir vacío.
                  const isReservationType = doc.type === 'PV' || doc.type === 'REM'
                  const pvConversion = isReservationType ? doc.pv?.conversion : undefined
                  const conversionChip =
                    pvConversion && pvConversion.status !== 'none'
                      ? PV_CONVERSION_BADGE[pvConversion.status]
                      : null
                  // Antigüedad solo mientras la reserva sigue abierta (confirmada y sin derivada activa).
                  const ageLabel =
                    isReservationType &&
                    doc.status === 'confirmed' &&
                    doc.pv?.conversion.status === 'none'
                      ? formatDaysSince(daysSince(doc.createdAt))
                      : null
                  return (
                    <tr
                      key={doc.id}
                      onClick={() => navigate(`/documents/${doc.id}`)}
                      className="hover:bg-surface-raised transition-colors group cursor-pointer"
                    >
                      {/* Number */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 gradient-dark">
                            <FileText className="w-4 h-4 text-white/70" />
                          </div>
                          <span className="font-mono text-xs font-medium text-content">
                            {getDocumentLabel(doc)}
                          </span>
                        </div>
                      </td>

                      {/* Date */}
                      <td className="px-5 py-3.5 text-content-muted text-xs whitespace-nowrap">
                        {formatDateOnly(doc.date)}
                      </td>

                      {/* Type */}
                      <td className="px-5 py-3.5">
                        <span className={cn('pill-stamp whitespace-nowrap', typeInfo.className)}>
                          {typeInfo.label}
                        </span>
                      </td>

                      {/* Third party */}
                      <td className="px-5 py-3.5 text-content-secondary text-xs max-w-[180px]">
                        <span className="truncate block">{doc.thirdParty?.name ?? '—'}</span>
                      </td>

                      {/* Brand */}
                      <td className="px-5 py-3.5 text-content-muted text-xs max-w-[140px]">
                        <span className="truncate block">{doc.brand?.name ?? '—'}</span>
                      </td>

                      {/* Warehouse */}
                      <td className="px-5 py-3.5 text-content-muted text-xs max-w-[140px]">
                        <span className="truncate block">
                          {doc.type === 'T'
                            ? `${doc.warehouse?.name ?? '—'} → ${doc.destWarehouse?.name ?? '—'}`
                            : (doc.warehouse?.name ?? doc.destWarehouse?.name ?? '—')}
                        </span>
                      </td>

                      {/* Total */}
                      <td className="px-5 py-3.5 text-content-secondary font-medium text-xs whitespace-nowrap">
                        {doc.type === 'SAJ' || doc.type === 'T'
                          ? '—'
                          : formatCOP(Number(doc.total))}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <span className={cn('pill-stamp', statusInfo.className)}>
                            {statusInfo.label}
                          </span>
                          {invoiceBadge && (
                            <span
                              className={cn('pill-stamp whitespace-nowrap', invoiceBadge.className)}
                            >
                              DIAN: {invoiceBadge.label}
                            </span>
                          )}
                          {conversionChip && (
                            <span className={cn('pill-stamp', conversionChip.className)}>
                              {conversionChip.label}
                            </span>
                          )}
                          {ageLabel && (
                            <span className="text-xs text-content-faint">{ageLabel}</span>
                          )}
                        </div>
                      </td>

                      {/* History */}
                      <td className="px-5 py-3.5 text-xs">
                        <HistoryLine
                          label="Creó"
                          user={doc.user}
                          at={doc.createdAt}
                          labelClassName="text-sky-700 dark:text-sky-400"
                        />
                        <HistoryLine
                          label="Editó"
                          user={doc.updatedBy}
                          at={doc.editedAt}
                          labelClassName="text-amber-700 dark:text-amber-400"
                        />
                        <HistoryLine
                          label="Confirmó"
                          user={doc.confirmedBy}
                          at={doc.confirmedAt}
                          labelClassName="text-emerald-700 dark:text-emerald-400"
                        />
                        <HistoryLine
                          label="Anuló"
                          user={doc.voidedBy}
                          at={doc.voidedAt}
                          labelClassName="text-red-600 dark:text-red-400"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isError && (
          <TablePagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(value) => {
              setLimit(value)
              setPage(1)
            }}
          />
        )}
      </div>
    </div>
  )
}
