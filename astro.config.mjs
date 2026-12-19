import { defineConfig } from 'astro/config';

export default defineConfig({
  devToolbar: { enabled: false },
  vite: {
    optimizeDeps: { include: ['agentation', 'react', 'react-dom/client'] },
  },
});
