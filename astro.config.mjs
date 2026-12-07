import { defineConfig } from 'astro/config';
import { remarkWikilinks } from './src/lib/wikilinks.mjs';
import { remarkRelated } from './src/lib/related.mjs';
import { rehypeLinkIcons } from './src/lib/link-icons.mjs';
import { rehypeDiagrams } from './src/lib/diagrams.mjs';

export default defineConfig({
  site: 'https://ppazosp.dev',
  // fetch linked pages as soon as their links are on screen, so clicks are instant
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  markdown: {
    remarkPlugins: [remarkWikilinks, remarkRelated],
    rehypePlugins: [rehypeLinkIcons, rehypeDiagrams],
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },
});
