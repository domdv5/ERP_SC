import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname)
const FEATURES = path.join(SRC, 'features')
const ROUTER = path.join(SRC, 'router')

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = path.join(directory, entry)
    if (statSync(fullPath).isDirectory()) return listSourceFiles(fullPath)
    return /\.tsx?$/.test(entry) ? [fullPath] : []
  })
}

function findImportPaths(source: string): string[] {
  const pattern =
    /(?:from\s+|import\s*\(\s*|vi\.(?:mock|doMock|importActual)\s*(?:<[^>]*>)?\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm
  return Array.from(source.matchAll(pattern), (match) => match[1])
}

function resolveImport(importerFile: string, importPath: string): string | null {
  if (importPath.startsWith('@/')) return path.join(SRC, importPath.slice(2))
  if (importPath.startsWith('.')) return path.resolve(path.dirname(importerFile), importPath)
  return null
}

function findFeatureName(filePath: string): string | null {
  const relative = path.relative(FEATURES, filePath)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  return relative.split(path.sep)[0] || null
}

// Regla: de otro módulo solo se usa su index.ts; el router además puede cargar sus páginas (lazy).
export function findBoundaryViolations(files: { file: string; source: string }[]): string[] {
  const violations: string[] = []
  for (const { file, source } of files) {
    const importerFeature = findFeatureName(file)
    for (const importPath of findImportPaths(source)) {
      const target = resolveImport(file, importPath)
      if (!target) continue
      const targetFeature = findFeatureName(target)
      if (!targetFeature || targetFeature === importerFeature) continue
      const insidePath = path.relative(path.join(FEATURES, targetFeature), target)
      const isIndex = ['', 'index', 'index.ts', 'index.tsx'].includes(insidePath)
      const isRouterPage =
        file.startsWith(ROUTER + path.sep) && insidePath.split(path.sep)[0] === 'pages'
      if (!isIndex && !isRouterPage) {
        violations.push(`${path.relative(SRC, file)} -> ${importPath}`)
      }
    }
  }
  return violations
}

describe('límites entre módulos (features/)', () => {
  it('ningún archivo entra al interior de un módulo ajeno', () => {
    const files = listSourceFiles(SRC)
      .filter(
        (file) =>
          path.resolve(file).toLowerCase() !== path.resolve(import.meta.filename).toLowerCase(),
      )
      .map((file) => ({
        file,
        source: readFileSync(file, 'utf8'),
      }))
    expect(findBoundaryViolations(files)).toEqual([])
  })

  it('detecta imports a archivos internos de otro módulo, por alias o ruta relativa', () => {
    const file = path.join(FEATURES, 'customer-payments', 'pages', 'ListPage.tsx')
    const source = [
      "import { A } from '@/features/documents/constants'",
      "import { B } from '../../documents/api'",
      "import { C } from '@/features/documents'",
      "import { D } from '../hooks/useForm'",
      "import { E } from '@/lib/format'",
      "vi.mock('@/features/documents/api', () => ({}))",
    ].join('\n')
    expect(findBoundaryViolations([{ file, source }])).toEqual([
      `${path.join('features', 'customer-payments', 'pages', 'ListPage.tsx')} -> @/features/documents/constants`,
      `${path.join('features', 'customer-payments', 'pages', 'ListPage.tsx')} -> ../../documents/api`,
      `${path.join('features', 'customer-payments', 'pages', 'ListPage.tsx')} -> @/features/documents/api`,
    ])
  })

  it('código fuera de features/ también debe pasar por el index; el router puede cargar páginas', () => {
    const libFile = path.join(SRC, 'lib', 'invalidation.ts')
    const routerFile = path.join(ROUTER, 'index.tsx')
    expect(
      findBoundaryViolations([
        { file: libFile, source: "import { x } from '@/features/documents/api'" },
        {
          file: routerFile,
          source: "lazy(() => import('@/features/documents/pages/DocumentsPage'))",
        },
        { file: routerFile, source: "import { y } from '@/features/documents/api'" },
      ]),
    ).toEqual([
      `${path.join('lib', 'invalidation.ts')} -> @/features/documents/api`,
      `${path.join('router', 'index.tsx')} -> @/features/documents/api`,
    ])
  })
})
