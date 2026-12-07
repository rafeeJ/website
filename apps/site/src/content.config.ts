import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** Frontmatter dates are written as dd/MM/yyyy. */
const ukDate = z.string().transform((value, ctx) => {
  const [day, month, year] = value.split("/").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!day || !month || !year || Number.isNaN(date.getTime())) {
    ctx.addIssue({ code: "custom", message: `Expected dd/MM/yyyy, got "${value}"` });
    return z.NEVER;
  }
  return date;
});

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    excerpt: z.string().optional(),
    description: z.string().optional(),
    author: z.string().optional(),
    publishedAt: ukDate,
    keywords: z.array(z.string()).default([]),
    featuredVideo: z.string().optional(),
    featuredImage: z.string().optional(),
  }),
});

export const collections = { blog };
