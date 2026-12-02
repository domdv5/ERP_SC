# Responsive en toda la app

App usable en celular (~375px), tablet (~768px) y portátil chico (~1280px), y regla para que toda interfaz nueva nazca responsive.
Tres etapas, un PR por etapa. Tablas: scroll horizontal (sin tarjetas).

## Specs

- S1: "necesito que la aplicacion sea responsive y que cada que se implemente algo en terminos de interfaz cumpla con ser responsive"
- S2: Dispositivos: "Celular, Tablet, Portátil chico" (además del computador).
- S3: Alcance: "creeria que toda la app no?" → toda la app, por etapas (operación primero).
- S4: Regla futura: "Regla en CLAUDE.md + revisión (Recomendado)" — regla en frontend/CLAUDE.md y en el prompt de react-code-crafter: revisar en 375/768/1280 antes de entregar, sin anchos fijos, grillas con breakpoints, tablas con scroll.
- S5: Tablas en celular: "Scroll horizontal (Recomendado)".
- S6: Etapa 1: menú lateral plegable bajo 1024px (☰ en la barra superior, panel deslizable que se cierra al navegar; escritorio igual que hoy), padding del contenido menor en celular, StatsGrid 2 columnas en celular / 3 desde sm, TableToolbar y TablePagination con wrap, modales sin anchos que se salgan, regla en frontend/CLAUDE.md y agentes react-code-crafter.
- S7: Etapa 2: formulario de documentos (escaneo + ítems), POS, ubicación de stock, formularios de terceros y productos.
- S8: Etapa 3: CxC, CxP, recibos, egresos, saldos a favor, excedentes, casos de inventario, libro oficial, reportes, usuarios, bodegas.

## Tasks

- T1 (S1, S4, S6): Etapa 1 — layout shell + componentes compartidos + regla. Route: react-code-crafter. Branch: feat/responsive-shell. Commit: aba28ba
- T2 (S7): Etapa 2 — pantallas de operación. Route: react-code-crafter. Commit: 6dcf72a
- T3 (S8): Etapa 3 — resto de pantallas. Route: react-code-crafter. Commit: 4bfc9d7

## Log

- L1: "ahora quiero otro cambio y es que necesito que la aplciacion sea responsive y q ue cada que se implemnte algo en terminao sde interfaz cumpla con ser resposnive"
- L2: Auditoría (2026-12-02): sidebar w-64 fijo sin drawer (Sidebar.tsx:188, AppLayout.tsx:19), main p-6; StatsGrid grid-cols-3 fijo (11 listados); TableToolbar/TablePagination sin wrap; 37/37 tablas con overflow-x-auto; formularios de terceros/productos con grid-cols-2/3/4 sin breakpoint; sin regla responsive en frontend/CLAUDE.md.
- L3: Dueño eligió "Dale, Etapa 1" y "Scroll horizontal (Recomendado)".
- L4: Etapa 1 verificada con Playwright (375/768/1280): sin desborde horizontal en /documents, /products, /documents/new; drawer abre con ☰. Pendiente detectado: la fila de filtros de los listados (selects, armada en cada página) se corta a 375px → Etapas 2/3.
- L5: Etapa 2 verificada con Playwright (375/768/1280) en /documents, /documents/new, /documents/pos/new, /stock-lookup, /customer-payments, /third-parties: sin elementos fuera del borde (chequeo excluyendo scroll horizontal, sin contar <main>). Para Etapa 3: botones de quitar opacity-0 group-hover en tablas de CxC/CxP/recibos/egresos, CustomerPaymentNewPage/SupplierPaymentNewPage/OfficialLedgerProductPage sin wrap, RegisterExcessPanel.tsx:248 grid-cols-2 fijo. Candidato a componente: FilterRow (fila de filtros repetida en ~10 listados).
- L6: Etapa 3 verificada con Playwright: 62 capturas (375/768/1280) de listados, detalles (clic en primera fila), nuevos recibo/egreso, excedentes, compras oficiales, casos de inventario, reportes, usuarios, bodegas: 0 elementos fuera del borde. Detalle de casos de inventario y de CxP a 375 sin captura (la fila no navegó).
- L7: "crea un tunnel y dame la url una vez este listo todo yo reviso desde el celualr" → túneles Cloudflare a instancias aparte (backend :3001 con FRONTEND_URL del túnel, vite :5174 con VITE_API_URL del túnel).
- L8: Dueño probó en celular por túnel: "esta bien ya lo probe". Revisión nativa aprobada; se corrigió R3-003 (StatsGrid ya no corta montos con elipsis, baja de línea).
- L9: Judgment Day (PR #126) APPROVED sin severos. Dueño aprobó ("dale") 4 arreglos: StatsGrid 1 columna en celular y monto sin partir, frontend/CLAUDE.md al día (botones lg:opacity-0, filtros flex-wrap, paginación), select "Página X de Y" en celular (test nuevo), fila código/código legado de ProductForm 1 columna en celular. Verificado con capturas 375/768/1280.
