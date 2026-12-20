import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      "@widgets": fileURLToPath(new URL("./src/widgets", import.meta.url))
    }
  }
})
