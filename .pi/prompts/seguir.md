---
description: Retomar el trabajo donde quedó la última sesión
argument-hint: "[qué hacer ahora]"
---
Retomemos donde quedamos.

1. Leé la memoria: `mem_context`, después el último session summary del proyecto con `mem_search` y `mem_get_observation` para el contenido completo.
2. Si el summary nombra un documento en `odd/tasks/`, leelo hasta el `## Log` (incluido) y reconcilialo con `git status`, la rama actual y `git log --oneline -5`.
3. Decime en 5 líneas como máximo: en qué rama y commit estamos, qué quedó cerrado y la lista numerada de pendientes.
4. Lo que quiero hacer ahora: ${@:-todavía no lo decidí; recomendame uno de los pendientes con su por qué}.
5. Antes de tocar código, mostrame el plan con el antes y el después y esperá mi "dale".
