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
    // projects only: one-liner for the home list, icon and stack (simple-icons export names)
    tagline: z.string().optional(),
    icon: z.string().optional(),
    stack: z.array(z.string()).default([]),
  })
  .transform(({ date, published, created, ...rest }) => ({
    ...rest,
    date: date ?? published ?? created ?? new Date(0),
  }));

export const collections = {
  writing: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/writing' }), schema }),
  projects: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/projects' }), schema }),
};
