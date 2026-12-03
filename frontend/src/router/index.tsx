import { createBrowserRouter, useSearchParams } from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthGuard } from '@/components/layout/AuthGuard'
import { PermissionGuard } from '@/components/layout/PermissionGuard'
import { PageLoader } from '@/components/shared/PageLoader'
import { ErrorPage } from '@/components/shared/ErrorPage'
import { HomeRedirect } from '@/components/layout/HomeRedirect'

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
const ThirdPartiesPage = lazy(() => import('@/features/third-parties/pages/ThirdPartiesPage'))
const ProductsPage = lazy(() => import('@/features/products/pages/ProductsPage'))
const WarehousesPage = lazy(() => import('@/features/warehouses/pages/WarehousesPage'))
const DocumentsPage = lazy(() => import('@/features/documents/pages/DocumentsPage'))
const DocumentFormPage = lazy(() => import('@/features/documents/pages/DocumentFormPage'))
const DocumentDetailPage = lazy(() => import('@/features/documents/pages/DocumentDetailPage'))
const POSCheckoutPage = lazy(() => import('@/features/documents/pages/POSCheckoutPage'))
const UsersPage = lazy(() => import('@/features/users/pages/UsersPage'))
const AccountsReceivableListPage = lazy(
  () => import('@/features/accounts-receivable/pages/AccountsReceivableListPage'),
)
const AccountsReceivableClientStatementPage = lazy(
  () => import('@/features/accounts-receivable/pages/AccountsReceivableClientStatementPage'),
)
const AccountsReceivableDetailPage = lazy(
  () => import('@/features/accounts-receivable/pages/AccountsReceivableDetailPage'),
)
const AccountsPayableListPage = lazy(
  () => import('@/features/accounts-payable/pages/AccountsPayableListPage'),
)
const AccountsPayableDetailPage = lazy(
  () => import('@/features/accounts-payable/pages/AccountsPayableDetailPage'),
)
const AccountsPayableSupplierStatementPage = lazy(
  () => import('@/features/accounts-payable/pages/AccountsPayableSupplierStatementPage'),
)
const CreditsListPage = lazy(() => import('@/features/credits/pages/CreditsListPage'))
const CreditsDetailPage = lazy(() => import('@/features/credits/pages/CreditsDetailPage'))
const ReportsPage = lazy(() => import('@/features/reports/pages/ReportsPage'))
const StockLookupPage = lazy(() => import('@/features/stock-lookup/pages/StockLookupPage'))
const SupplierPaymentsListPage = lazy(
  () => import('@/features/supplier-payments/pages/SupplierPaymentsListPage'),
)
const SupplierPaymentDetailPage = lazy(
  () => import('@/features/supplier-payments/pages/SupplierPaymentDetailPage'),
)
const SupplierPaymentNewPage = lazy(
  () => import('@/features/supplier-payments/pages/SupplierPaymentNewPage'),
)
const CustomerPaymentsListPage = lazy(
  () => import('@/features/customer-payments/pages/CustomerPaymentsListPage'),
)
const CustomerPaymentDetailPage = lazy(
  () => import('@/features/customer-payments/pages/CustomerPaymentDetailPage'),
)
const CustomerPaymentNewPage = lazy(
  () => import('@/features/customer-payments/pages/CustomerPaymentNewPage'),
)
const ExcessesPage = lazy(() => import('@/features/excesses/pages/ExcessesPage'))
const OfficialPurchasesPendingPage = lazy(
  () => import('@/features/official-purchases/pages/OfficialPurchasesPendingPage'),
)
const OfficialLedgerPage = lazy(() => import('@/features/official-ledger/pages/OfficialLedgerPage'))
const OfficialLedgerProductPage = lazy(
  () => import('@/features/official-ledger/pages/OfficialLedgerProductPage'),
)
const InventoryCasesPage = lazy(() => import('@/features/inventory-cases/pages/InventoryCasesPage'))
const InventoryCasesReportPage = lazy(
  () => import('@/features/inventory-cases/pages/InventoryCasesReportPage'),
)
const InventoryCaseDetailPage = lazy(
  () => import('@/features/inventory-cases/pages/InventoryCaseDetailPage'),
)

// Delay de 200ms antes del loader de pantalla completa: un chunk ya cacheado no llega a mostrarlo, evita el parpadeo en cada click.
function DelayedPageLoader() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const timeoutId = setTimeout(() => setShow(true), 200)
    return () => clearTimeout(timeoutId)
  }, [])

  if (!show) return null

  return <PageLoader />
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<DelayedPageLoader />}>{children}</Suspense>
}

// key por tipo: /documents/new es la misma ruta para REM/DVV, sin esto no remonta y queda con el tipo anterior.
function NewDocumentForm() {
  const [searchParams] = useSearchParams()
  return <DocumentFormPage key={searchParams.get('type') ?? 'default'} />
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Lazy>
        <LoginPage />
      </Lazy>
    ),
  },
  {
    path: '/',
    element: (
      <AuthGuard>
        <AppLayout />
      </AuthGuard>
    ),
    children: [
      { index: true, element: <HomeRedirect /> },
      {
        path: 'third-parties',
        element: (
          <Lazy>
            <PermissionGuard permission="thirdparty.read">
              <ThirdPartiesPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'products',
        element: (
          <Lazy>
            <ProductsPage />
          </Lazy>
        ),
      },
      {
        path: 'warehouses',
        element: (
          <Lazy>
            <PermissionGuard permission="warehouse.manage">
              <WarehousesPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'documents',
        element: (
          <Lazy>
            <PermissionGuard permission="document.read">
              <DocumentsPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'stock-lookup',
        element: (
          <Lazy>
            <PermissionGuard permission="inventory.manage">
              <StockLookupPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'documents/new',
        element: (
          <Lazy>
            <PermissionGuard permission="document.read">
              <NewDocumentForm />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'documents/pos/new',
        element: (
          <Lazy>
            <PermissionGuard permission={['document.create.POS', 'document.create.COT']}>
              <POSCheckoutPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'documents/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="document.read">
              <DocumentDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'documents/:id/edit',
        element: (
          <Lazy>
            <PermissionGuard permission="document.read">
              <DocumentFormPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-receivable',
        element: (
          <Lazy>
            <PermissionGuard permission="ar.read">
              <AccountsReceivableListPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-receivable/clients/:clientId',
        element: (
          <Lazy>
            <PermissionGuard permission="ar.read">
              <AccountsReceivableClientStatementPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-receivable/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="ar.read">
              <AccountsReceivableDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-payable',
        element: (
          <Lazy>
            <PermissionGuard permission="ap.read">
              <AccountsPayableListPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-payable/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="ap.read">
              <AccountsPayableDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'accounts-payable/suppliers/:supplierId',
        element: (
          <Lazy>
            <PermissionGuard permission="ap.read">
              <AccountsPayableSupplierStatementPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'saldos-a-favor',
        element: (
          <Lazy>
            <PermissionGuard permission={['ar.read', 'ap.read']}>
              <CreditsListPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'saldos-a-favor/clientes/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="ar.read">
              <CreditsDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'saldos-a-favor/proveedores/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="ap.read">
              <CreditsDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'supplier-payments',
        element: (
          <Lazy>
            <PermissionGuard permission="supplier_payment.read">
              <SupplierPaymentsListPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'supplier-payments/new',
        element: (
          <Lazy>
            <PermissionGuard permission="supplier_payment.create">
              <SupplierPaymentNewPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'supplier-payments/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="supplier_payment.read">
              <SupplierPaymentDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'customer-payments',
        element: (
          <Lazy>
            <PermissionGuard permission="customer_payment.read">
              <CustomerPaymentsListPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'customer-payments/new',
        element: (
          <Lazy>
            <PermissionGuard permission="customer_payment.create">
              <CustomerPaymentNewPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'customer-payments/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="customer_payment.read">
              <CustomerPaymentDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'excesses',
        element: (
          <Lazy>
            <PermissionGuard permission="excedente.create">
              <ExcessesPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'official-purchases',
        element: (
          <Lazy>
            <PermissionGuard permission="document.create.CMO">
              <OfficialPurchasesPendingPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'official-ledger',
        element: (
          <Lazy>
            <PermissionGuard permission="official.read">
              <OfficialLedgerPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'official-ledger/products/:productId',
        element: (
          <Lazy>
            <PermissionGuard permission="official.read">
              <OfficialLedgerProductPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'inventory-cases',
        element: (
          <Lazy>
            <PermissionGuard permission="inventory_case.read">
              <InventoryCasesPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'inventory-cases/report',
        element: (
          <Lazy>
            <PermissionGuard permission="inventory_case.read">
              <InventoryCasesReportPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'inventory-cases/:id',
        element: (
          <Lazy>
            <PermissionGuard permission="inventory_case.read">
              <InventoryCaseDetailPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'reports',
        element: (
          <Lazy>
            <PermissionGuard permission="report.read">
              <ReportsPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      {
        path: 'users',
        element: (
          <Lazy>
            <PermissionGuard permission="user.manage">
              <UsersPage />
            </PermissionGuard>
          </Lazy>
        ),
      },
      { path: '*', element: <ErrorPage variant="not-found" /> },
    ],
  },
])
