import { defineConfig } from 'vitest/config';

// GitHub Pages project page: https://lolosposaro.github.io/rodada/ (PR previews override VITE_BASE)
export default defineConfig({
  base: process.env.VITE_BASE ?? '/rodada/',
  test: { environment: 'node' },
});
