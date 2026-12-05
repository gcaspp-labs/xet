import { writeFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const backendURL = process.env.BACKEND_URL ?? 'http://localhost:8090'

// Id do build: fica no bundle e em /version.json, e o app compara os dois para saber
// se saiu uma versão nova (#623).
const buildId = Date.now().toString(36)

// O bundle leva o id pelo `define`; o arquivo é escrito no fim do build.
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
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    // Permite abrir o servidor de desenvolvimento pelo nome MagicDNS do Tailscale.
    allowedHosts: ['.ts.net'],
    // O node_modules deste worktree é symlink para o do frontend principal, fora da
    // pasta: sem liberar o destino, as fontes e os logos do design system dão 403.
    fs: {
      allow: [import.meta.dirname, path.resolve(import.meta.dirname, '../../..')],
    },
    proxy: {
      // ws repassa o WebSocket do painel; o Host original é mantido para a
      // verificação de origem do backend.
      '/api': { target: backendURL, ws: true, changeOrigin: false },
      '/health': backendURL,
    },
  },
})
