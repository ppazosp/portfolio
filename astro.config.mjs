import { defineConfig } from 'astro/config';
import { remarkWikilinks } from './src/lib/wikilinks.mjs';
import { remarkRelated } from './src/lib/related.mjs';
import { rehypeLinkIcons } from './src/lib/link-icons.mjs';

export default defineConfig({
  site: 'https://ppazosp.dev',
  markdown: {
    remarkPlugins: [remarkWikilinks, remarkRelated],
    rehypePlugins: [rehypeLinkIcons],
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },
});
