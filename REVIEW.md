# Instrucciones de revisión

Fallar en este repo significa **stock o plata mal sin que se note**: un saldo, un cuadre o una existencia que queda corrupta y nadie la ve en pantalla. Eso siempre es Importante.

- Toda afirmación sobre comportamiento lleva `archivo:línea` como evidencia y una frase de negocio: qué cambia y qué se rompe si está mal.
- Si un bug es parte de un patrón, decirlo, para que se arreglen todos los casos.
- Escritura de stock: revisar que se mantenga `SUM(BinStock.quantity) === Inventory.quantity` por bodega en la misma transacción.
- Dinero: topes, saldos de cartera y pagos parciales; un `Decimal` convertido a `number` antes de sumar es un bug.
- Permisos: un endpoint nuevo sin `@Permissions`, o un permiso renombrado en el seed, deja rutas abiertas o deja afuera a usuarios con token ya emitido.
- Migraciones Prisma: cualquier cambio que borre o reescriba datos guardados es Importante.
- Contratos (`backend/src/contracts/`): un campo cambiado tiene que estar ajustado en backend y frontend en el mismo PR.
- Guardas del repo (`.claude/settings.json`, `.pi/extensions/deny-guard/`, `.githooks/`, `.github/`): cualquier cambio que afloje una regla o una prueba es Importante.
- Una prueba modificada para que pase, en vez de arreglar el código, es Importante.
- Saltear lockfiles, código generado (`dist/`, cliente Prisma) y lo que el CI ya chequea (formato, tipos, build).
- Estilo y nombres son Nit. Reportar como máximo cinco.
