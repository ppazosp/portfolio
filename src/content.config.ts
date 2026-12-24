import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Frontmatter comes from Obsidian/Quartz, so the date can live under
// `date`, `published` or `created`. We normalise it to `date`.
const schema = z
  .object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date().optional(),
    published: z.coerce.date().optional(),
    created: z.coerce.date().optional(),
    banner: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    // projects only: where the home list links, a one-liner and its logo (public/logos/<name>.png)
    url: z.string().url().optional(),
    tagline: z.string().optional(),
    logo: z.enum(['gitisle', 'agrex']).optional(),
  })
  .transform(({ date, published, created, ...rest }) => ({
    ...rest,
    date: date ?? published ?? created ?? new Date(0),
  }));

// Things on the shelf. `kind` picks the object it becomes: a book, a paper in a
// clear report cover, a web page in a plastic software case, a film on DVD, a
// video on VHS, audio on CD or a laptop. Art comes from public/reads/<id>.(webp|jpg) and
// <id>-spine.webp; whatever is missing is typeset from the title.
const reads = z.object({
  kind: z.enum(['book', 'paper', 'page', 'film', 'video', 'audio', 'laptop']),
  title: z.string(),
  subtitle: z.string().optional(),
  by: z.string(),
  year: z.number().optional(),
  order: z.number(),
  url: z.string().url().optional(),
  essay: z.string().optional(), // id of something I wrote about it
  quote: z.string().optional(), // a line I like from it, shown under my note
  quoteBy: z.string().optional(), // who said it, when it isn't the author
  binding: z.enum(['hardcover', 'paperback']).default('paperback'),
  size: z.tuple([z.number(), z.number(), z.number()]).optional(), // width, height, thickness in mm (books), from the publisher or a shop
  pages: z.number().int().optional(), // books: how many leaves show, and the thickness when `size` is missing
  wear: z.number().min(0).max(1).default(0.7), // how much it has been used: 0 is new, 1 is read to pieces
  finish: z.enum(['matte', 'gloss']).default('matte'), // the laminate on a cover
  color: z.string(),
  ink: z.string().default('#ffffff'),
  draft: z.boolean().default(false), // drafts show in `pnpm dev` only
});

export const collections = {
  reads: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/reads' }), schema: reads }),
  writing: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/writing' }), schema }),
  projects: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/projects' }), schema }),
};
