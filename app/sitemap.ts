import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";

import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";

const SITE_URL = "https://everyday-kitchens.vercel.app";

// Must match the categories in app/category/[category]/page.tsx
const CATEGORY_SLUGS = [
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
  "desserts",
  "drinks",
];

// Cached on the server and refreshed when the "recipes" tag is revalidated.
async function getSitemapRecipes() {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");

  await connectDB();

  const recipes = await Recipe.find({ status: "published" })
    .select("slug category updatedAt")
    .lean();

  const uniqueSlugs = new Set<string>();

  return recipes
    .map((recipe) => ({
      slug: typeof recipe.slug === "string" ? recipe.slug.trim() : "",
      category: String(recipe.category || "").toLowerCase(),
      lastModified: recipe.updatedAt
        ? new Date(recipe.updatedAt).toISOString()
        : undefined,
    }))
    .filter((recipe) => {
      // Skip empty and duplicate slugs
      if (!recipe.slug || uniqueSlugs.has(recipe.slug)) {
        return false;
      }

      uniqueSlugs.add(recipe.slug);
      return true;
    });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const recipes = await getSitemapRecipes();

  // Only list category pages that actually have recipes
  // (empty category pages are set to noindex).
  const categoriesWithRecipes = new Set(recipes.map((recipe) => recipe.category));

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/recipes`,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORY_SLUGS.filter((slug) =>
    categoriesWithRecipes.has(slug)
  ).map((slug) => ({
    url: `${SITE_URL}/category/${slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const recipePages: MetadataRoute.Sitemap = recipes.map((recipe) => ({
    url: `${SITE_URL}/recipes/${encodeURIComponent(recipe.slug)}`,
    ...(recipe.lastModified ? { lastModified: recipe.lastModified } : {}),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  // /wishlist and /meal-planner are intentionally left out of the sitemap.
  return [...staticPages, ...categoryPages, ...recipePages];
}