import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { protectedPathPrefixes } from './src/lib/protected-paths.ts'

const backendURL = process.env.BACKEND_URL ?? 'http://localhost:8090'

const buildId = Date.now().toString(36)

function versionFile(id: string): Plugin {
  return {
    name: 'xet-version-file',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir ?? 'dist'
      writeFileSync(path.join(outDir, 'version.json'), `${JSON.stringify({ id })}\n`)
    },
  }
}

function lazyPreload(): Plugin {
  let outDir = 'dist'
  let files: string[] = []
  return {
    name: 'xet-lazy-preload',
    apply: 'build',
    writeBundle(options, bundle) {
      outDir = options.dir ?? 'dist'
      const chunks = Object.values(bundle).filter((output) => output.type === 'chunk')
      const lazyApp = chunks.find((chunk) => chunk.fileName.includes('/lazy-app-'))
      if (!lazyApp) return
      const byFileName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]))
      const closure = (chunk: (typeof chunks)[number]) => {
        const names = new Set<string>()
        const visit = (name: string) => {
          if (names.has(name)) return
          names.add(name)
          for (const imported of byFileName.get(name)?.imports ?? []) visit(imported)
        }
        visit(chunk.fileName)
        return names
      }
      const initial = new Set(
        chunks.filter((chunk) => chunk.isEntry).flatMap((chunk) => [...closure(chunk)]),
      )
      files = [...closure(lazyApp)].filter((name) => !initial.has(name))
    },
    closeBundle() {
      if (files.length === 0) return
      const htmlPath = path.join(outDir, 'index.html')
      const html = readFileSync(htmlPath, 'utf8')
      const script = `<script>
      ;(function (files) {
        var path = location.pathname
        var prefixes = ${JSON.stringify(protectedPathPrefixes)}
        if (!prefixes.some(function (prefix) { return path === prefix || path.indexOf(prefix + '/') === 0 })) return
        files.forEach(function (file) {
          var link = document.createElement('link')
          link.rel = 'modulepreload'
          link.crossOrigin = 'anonymous'
          link.href = '/' + file
          document.head.appendChild(link)
        })
      })(${JSON.stringify(files)})
    </script>
    `
      writeFileSync(htmlPath, html.replace('  </head>', `  ${script}</head>`))
    },
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(buildId),
  },
  plugins: [react(), tailwindcss(), versionFile(buildId), lazyPreload()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    allowedHosts: ['.ts.net'],
    proxy: {
      '/api': { target: backendURL, ws: true, changeOrigin: false },
      '/health': backendURL,
    },
  },
})
