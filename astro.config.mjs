import { mkdir, writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

const buildCache = new URL('.astro/', import.meta.url);

export default defineConfig({
  integrations: [{
    name: 'record-portfolio-build',
    hooks: {
      'astro:build:done': async () => {
        await mkdir(buildCache, { recursive: true });
        await writeFile(new URL('portfolio-last-build', buildCache), '');
      },
    },
  }],
  devToolbar: { enabled: false },
  vite: {
    optimizeDeps: { include: ['agentation', 'react', 'react-dom/client'] },
  },
});
