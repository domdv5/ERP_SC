import { useEffect, useState } from 'react'
import { useDebounce } from 'use-debounce'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Package, BarChart2, CheckCircle2, Plus, Pencil, Trash2, RotateCcw } from 'lucide-react'
import {
  getProducts,
  getBrands,
  createProduct,
  updateProduct,
  deleteProduct,
  reactivateProduct,
} from '../api'
import { usePermission } from '@/hooks/usePermission'
import { ProductForm } from '../form/ProductForm'
import type { ProductFormValues } from '../form/product-form.schema'
import { DeleteProductDialog } from '../components/DeleteProductDialog'
import {
  StatsGrid,
  TableToolbar,
  TableSkeleton,
  EmptyState,
  ErrorState,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  SegmentedToggle,
  FilterRow,
} from '@/components/shared'
import type { CreateProductPayload, ProductListItem } from '../types'
import { getStockQuantity } from '../products.rules'
import { formatCOP } from '@/lib/format'
import { invalidateProducts } from '@/lib/invalidation'

export default function ProductsPage() {
  const queryClient = useQueryClient()

  const canCreate = usePermission('product.create')
  const canUpdate = usePermission('product.update')
  const canDelete = usePermission('product.delete')

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE)
  const [showInactive, setShowInactive] = useState(false)
  const [brandId, setBrandId] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductListItem | null>(null)
  const [deleting, setDeleting] = useState<ProductListItem | null>(null)

  const [debouncedSearch] = useDebounce(search, 400)

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, showInactive, brandId])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['products', debouncedSearch, page, limit, showInactive, brandId],
    queryFn: () =>
      getProducts({
        search: debouncedSearch || undefined,
        page,
        limit,
        active: showInactive ? false : undefined,
        brandId: brandId || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    // Las ventas en otra pestaña mueven el stock: al volver a esta se recarga aunque la caché no haya vencido
    refetchOnWindowFocus: 'always',
  })

  // Misma clave que ProductForm para compartir la caché de marcas.
  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: getBrands,
    staleTime: 5 * 60 * 1000,
  })

  const totalPages = data?.meta.totalPages ?? 1
  const items = data?.items ?? []
  const total = data?.meta.total ?? 0
  const activeCount = data?.meta.activeCount ?? 0
  const inStockCount = data?.meta.inStockCount ?? 0

  const invalidate = () => invalidateProducts(queryClient)

  const { mutate: create, isPending: isCreating } = useMutation({
    mutationFn: (payload: CreateProductPayload) => createProduct(payload),
    onSuccess: () => {
      invalidate()
      setFormOpen(false)
      toast.success('Producto creado correctamente')
    },
    onError: () => toast.error('Error al crear el producto'),
  })

  const { mutate: update, isPending: isUpdating } = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CreateProductPayload> }) =>
      updateProduct(id, payload),
    onSuccess: () => {
      invalidate()
      setEditing(null)
      toast.success('Producto actualizado correctamente')
    },
    onError: () => toast.error('Error al actualizar el producto'),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
      toast.success('Producto eliminado correctamente')
    },
    onError: () => toast.error('Error al eliminar el producto'),
  })

  const { mutate: reactivate, isPending: isReactivating } = useMutation({
    mutationFn: (id: string) => reactivateProduct(id),
    onSuccess: () => {
      invalidate()
      toast.success('Producto reactivado correctamente')
    },
    onError: () => toast.error('Error al reactivar el producto'),
  })

  const statCards = [
    {
      label: 'Total',
      value: total,
      icon: Package,
      bg: 'bg-brand-primary/10',
      fg: 'text-brand-primary dark:text-content',
    },
    {
      label: 'Activos',
      value: activeCount,
      icon: CheckCircle2,
      bg: 'bg-brand-secondary/10',
      fg: 'text-brand-secondary',
    },
    {
      label: 'Con stock',
      value: inStockCount,
      icon: BarChart2,
      bg: 'bg-blue-500/10',
      fg: 'text-blue-500',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-content">Productos</h1>
          <p className="text-content-muted text-sm mt-0.5 font-accent">Catálogo de artículos</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setFormOpen(true)}
            className="btn-primary flex items-center gap-2 px-4 py-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo producto
          </button>
        )}
      </div>

      {/* Toggle Activos / Inactivos */}
      <SegmentedToggle
        checked={showInactive}
        onChange={setShowInactive}
        uncheckedLabel="Activos"
        checkedLabel="Inactivos"
      />

      <StatsGrid cards={statCards} isLoading={isLoading} />

      {/* Tabla */}
      <div className="card-hard overflow-hidden">
        <div className="border-b-2 border-ui-border-medium">
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            placeholder="Buscar por código actual o código legado..."
            isLoading={isLoading}
            itemCount={items.length}
            total={total}
            onRefresh={refetch}
          />
          <FilterRow>
            <select
              value={brandId}
              onChange={(event) => setBrandId(event.target.value)}
              className="input-hard text-sm px-3 py-1.5 max-w-full"
            >
              <option value="">Todas las marcas</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </FilterRow>
        </div>

        {isError && <ErrorState message="Error al cargar los productos" onRetry={refetch} />}

        {isLoading && <TableSkeleton widths={['w-32', 'w-48', 'w-20', 'w-16']} />}

        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            icon={Package}
            title={
              debouncedSearch
                ? `Sin resultados para "${debouncedSearch}"`
                : brandId
                  ? 'Sin resultados para esta marca'
                  : 'No hay productos registrados'
            }
            description={
              debouncedSearch || brandId
                ? 'Prueba con otro término o filtro'
                : 'Crea el primero con el botón "Nuevo producto"'
            }
          />
        )}

        {!isLoading && !isError && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-ui-border-medium">
                  {[
                    { label: 'Código', align: 'text-left' },
                    { label: 'Descripción', align: 'text-left' },
                    { label: 'Marca', align: 'text-left' },
                    { label: 'Género', align: 'text-left' },
                    { label: 'Categoría', align: 'text-left' },
                    { label: 'Precio Venta', align: 'text-right' },
                    { label: 'Almacén', align: 'text-right' },
                    { label: 'Bodega', align: 'text-right' },
                    { label: 'PREVENTA', align: 'text-right' },
                    { label: 'EN REMISIÓN', align: 'text-right' },
                    { label: 'Disponible', align: 'text-right' },
                    { label: 'Últ. Costo', align: 'text-right' },
                    { label: 'Costo Prom.', align: 'text-right' },
                    { label: 'Acciones', align: 'text-left' },
                  ].map((column) => (
                    <th
                      key={column.label}
                      className={`${column.align} text-xs font-semibold text-content-faint uppercase tracking-wider px-5 py-3`}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-divide">
                {items.map((product: ProductListItem) => (
                  <tr
                    key={product.id}
                    onClick={canUpdate ? () => setEditing(product) : undefined}
                    className={`hover:bg-surface-raised transition-colors group${canUpdate ? ' cursor-pointer' : ''}`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 selected-ink">
                          <Package className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-medium text-content">
                            {product.code}
                          </p>
                          {product.legacyCode && (
                            <p className="text-xs text-content-faint">{product.legacyCode}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 max-w-[240px]">
                      <p className="text-content truncate">{product.description}</p>
                    </td>
                    <td className="px-5 py-3.5 text-content-muted text-xs">{product.brand.name}</td>
                    <td className="px-5 py-3.5 text-content-muted text-xs">
                      {product.gender.name}
                    </td>
                    <td className="px-5 py-3.5 text-content-muted text-xs">
                      {product.category.name}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-secondary font-medium text-xs">
                      {formatCOP(product.salePrice)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {getStockQuantity(product, 'Almacén').toLocaleString('es-CO')}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {getStockQuantity(product, 'Bodega').toLocaleString('es-CO')}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {product.reservedQuantity.toLocaleString('es-CO')}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {product.remisionQuantity.toLocaleString('es-CO')}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-medium">
                      <span
                        className={
                          product.availableStock < 0 ? 'text-red-500' : 'text-content-muted'
                        }
                      >
                        {product.availableStock.toLocaleString('es-CO')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {formatCOP(Number(product.lastCost))}
                    </td>
                    <td className="px-5 py-3.5 text-right text-content-muted text-xs">
                      {formatCOP(Number(product.avgCost))}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        {canUpdate && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              setEditing(product)
                            }}
                            className="p-1.5 rounded-lg text-content-faint hover:text-brand-secondary hover:bg-brand-secondary/10 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && !showInactive && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              setDeleting(product)
                            }}
                            className="p-1.5 rounded-lg text-content-faint hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && showInactive && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              reactivate(product.id)
                            }}
                            disabled={isReactivating}
                            className="p-1.5 rounded-lg text-content-faint hover:text-brand-secondary hover:bg-brand-secondary/10 transition-colors disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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

      {/* Modales */}
      <ProductForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={(data: ProductFormValues) => create(data as CreateProductPayload)}
        isPending={isCreating}
      />
      <ProductForm
        open={!!editing}
        onClose={() => setEditing(null)}
        onSubmit={(data: ProductFormValues) =>
          update({ id: editing!.id, payload: data as Partial<CreateProductPayload> })
        }
        isPending={isUpdating}
        defaultValues={editing ?? undefined}
      />
      <DeleteProductDialog
        product={deleting}
        onConfirm={() => remove(deleting!.id)}
        onCancel={() => setDeleting(null)}
        isPending={isDeleting}
      />
    </div>
  )
}
