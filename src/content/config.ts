import { defineCollection, z } from 'astro:content';

const legal = defineCollection({
  type: 'content',
  schema: z.object({}).passthrough(),
});

export const collections = { legal };
