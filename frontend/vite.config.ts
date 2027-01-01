import { writeFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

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

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(buildId),
  },
  plugins: [react(), tailwindcss(), versionFile(buildId)],
  build: {
    modulePreload: {
      resolveDependencies: (_filename, deps, context) => (context.hostType === 'html' ? deps : []),
    },
  },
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
