# Menú accesible y filtros compartidos

Mejoras opcionales que quedaron del PR #126 (responsive): punto 2 (menú lateral) y punto 4 (componentes compartidos de filtros).
Un commit por punto, un solo PR.

## Specs

- S1 (punto 2): el menú lateral bajo lg se desliza (la transición debe cubrir la propiedad `translate` de Tailwind v4, no `transform`).
- S2 (punto 2): al abrir, el foco pasa al botón "Cerrar menú"; mientras está abierto, Tab/Shift+Tab recorren solo el menú; al cerrar (X, Escape, fondo, navegación) el foco vuelve al botón ☰.
- S3 (punto 2): si la ventana pasa a ≥1024px (lg) con el menú abierto, el menú se cierra solo (no queda `aria-modal` en la columna de escritorio).
- S4 (punto 4): `FilterRow` compartido para la fila de filtros de los listados (`px-5 pb-4 flex flex-wrap items-center gap-3`), usado en todos los listados que tienen esa fila.
- S5 (punto 4): `DateRangeFilter` compartido para el par Desde/Hasta, igual en todas las pantallas que lo usan; "Desde" lleva `max` = Hasta y "Hasta" lleva `min` = Desde (único cambio de comportamiento: hoy algunas pantallas permiten un rango al revés).
- S6 (punto 4): regla en frontend/CLAUDE.md: los listados usan siempre `FilterRow` y `DateRangeFilter`, nunca escritos a mano (como `BackLink`).
- S7: pruebas: menú (foco dentro al abrir, Escape cierra y devuelve foco a ☰, cierre al pasar a lg); DateRangeFilter (cada cambio avisa el valor correcto, topes min/max).

## Tasks

- T1 (S1, S2, S3, S7): menú lateral. Route: react-code-crafter. Commit: 4d372fd + fix de foco
- T2 (S4, S5, S6, S7): FilterRow + DateRangeFilter. Route: react-code-crafter. Commit: —

## Log

- L1: "de lo ultimo hagamos el punto 2 y 4" (lista: 2 = menú sin animación y sin foco del teclado; 4 = fila de filtros y par Desde/Hasta como componentes compartidos).
- L2: plan aprobado: "dale".
- L3: Verificación en navegador real (Playwright 375px): con `transition-[translate,visibility]` el foco no entraba al abrir (visibility arranca oculta en la transición; jsdom no lo detecta). Arreglo: al abrir solo se anima translate. Verificado: desliza -256→0 en 0,2s, foco en "Cerrar menú", Escape devuelve el foco a "Abrir menú".
- L4: T2 verificado con 24 capturas (8 listados × 375/768/1280) sin desborde. Cambio de comportamiento: Recibos y Egresos ahora tienen min/max en el rango de fechas.
