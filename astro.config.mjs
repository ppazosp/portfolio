import { defineConfig } from 'astro/config';
import { remarkWikilinks } from './src/lib/wikilinks.mjs';

export default defineConfig({
  site: 'https://ppazosp.dev',
  markdown: {
    remarkPlugins: [remarkWikilinks],
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
