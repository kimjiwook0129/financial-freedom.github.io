import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://kimjiwook0129.github.io',
  base: '/financial-freedom.github.io',
  vite: { plugins: [tailwindcss()] },
});
