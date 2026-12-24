import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { writeServiceWorker } from './scripts/offline.js'
export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'offline-sheet',
      apply: 'build',
      enforce: 'post',
      writeBundle({ dir }) {
        writeServiceWorker(dir)
      },
    },
  ],
  build: { rollupOptions: { input: ['index.html', 'api/index.html'] } },
})
