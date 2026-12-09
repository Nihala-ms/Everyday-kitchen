import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";

import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";
import RecipeReviews from "@/components/RecipeReviews";
import RecipeDetailClient from "./recipe-detail-client";
import RelatedRecipes from "@/components/RelatedRecipes";

export const instant = false;

const BASE_URL = "https://everyday-kitchens.vercel.app";

interface RecipeIngredient {
  amount: number | null;
  unit: string;
  name: string;
}

interface RecipeInstruction {
  title: string;
  description: string;
}

interface RecipeData {
  _id: string;
  title: string;
  slug: string;
  description: string;
  image: string;
  imageAlt: string;
  category: string;
  cuisine: string;
  prepTime: number;
  cookTime: number;
  totalTime: number;
  servings: number;
  ingredients: RecipeIngredient[];
  instructions: RecipeInstruction[];
  tips: string[];
  servingSuggestions?: string[];
  createdAt?: string;
  updatedAt?: string;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
}

// Pre-build every published recipe page at build time.
export async function generateStaticParams() {
  await connectDB();

  const recipes = await Recipe.find({ status: "published" })
    .select("slug")
    .lean();

  return recipes.map((recipe) => ({ slug: recipe.slug as string }));
}

// Cached on the server for 1 hour (refreshed when the "recipes" tag is revalidated).
async function getRecipe(slug: string): Promise<RecipeData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes", `recipe-${slug}`);

  await connectDB();

  const recipe = await Recipe.findOne({
    slug: slug.toLowerCase(),
    status: "published",
  }).lean();

  if (!recipe) {
    return null;
  }

  const serialized = JSON.parse(JSON.stringify(recipe)) as Omit<
    RecipeData,
    "cuisine" | "tips"
  > & {
    cuisine?: string;
    tips?: string[];
  };

  return {
    ...serialized,
    cuisine: serialized.cuisine || "Indian",
    tips: serialized.tips || [],
    ingredients: serialized.ingredients || [],
    instructions: serialized.instructions || [],
  };
}

// Related recipes: same cuisine AND category first, then same cuisine,
// then same category. So a Kerala recipe shows other Kerala recipes first.
async function getRelatedRecipes(
  slug: string,
  category: string,
  cuisine: string
) {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");

  await connectDB();

  const LIMIT = 4;
  const fields = "title slug image imageAlt category totalTime";

  const steps = [
    { cuisine, category },
    { cuisine },
    { category },
  ];

  const results: { slug: string }[] = [];
  const usedSlugs = new Set<string>([slug]);

  for (const filter of steps) {
    if (results.length >= LIMIT) break;

    const found = await Recipe.find({
      status: "published",
      slug: { $nin: Array.from(usedSlugs) },
      ...filter,
    })
      .select(fields)
      .sort({ createdAt: -1 })
      .limit(LIMIT - results.length)
      .lean();

    for (const item of found) {
      results.push(item as unknown as { slug: string });
      usedSlugs.add(item.slug as string);
    }
  }

  return JSON.parse(JSON.stringify(results));
}

// Dynamic SEO metadata for every recipe.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const recipe = await getRecipe(slug);

  if (!recipe) {
    return {
      title: "Recipe Not Found | Everyday Kitchen",
      description: "The recipe you are looking for could not be found.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const canonicalUrl = `${BASE_URL}/recipes/${recipe.slug}`;

  const title = recipe.seo?.title || `${recipe.title} | Everyday Kitchen`;

  const description = recipe.seo?.description || recipe.description;

  const keywords = recipe.seo?.keywords?.length
    ? recipe.seo.keywords
    : [
        recipe.title,
        `${recipe.title} recipe`,
        recipe.category,
        `${recipe.cuisine} recipes`,
      ];

  return {
    title,
    description,
    keywords,

    alternates: {
      canonical: canonicalUrl,
    },

    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },

    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Everyday Kitchens",
      locale: "en_IN",
      type: "article",
      images: recipe.image
        ? [
            {
              url: recipe.image,
              alt: recipe.imageAlt || recipe.title,
            },
          ]
        : [],
    },

    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: recipe.image ? [recipe.image] : [],
    },
  };
}

// Converts minutes to an ISO 8601 duration. Returns undefined when missing.
function toDuration(minutes?: number) {
  return minutes && minutes > 0 ? `PT${minutes}M` : undefined;
}

function RecipeSkeleton() {
  return (
    <main className="min-h-screen bg-[#fffdf8]">
      <div className="mx-auto max-w-6xl animate-pulse px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-8 w-2/3 rounded bg-[#f1ede2]" />
        <div className="mt-6 h-72 rounded-3xl bg-[#f1ede2]" />
        <div className="mt-6 h-4 w-full rounded bg-[#f1ede2]" />
        <div className="mt-3 h-4 w-5/6 rounded bg-[#f1ede2]" />
      </div>
    </main>
  );
}

async function RecipeContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const recipe = await getRecipe(slug);

  if (!recipe) {
    notFound();
  }

  const relatedRecipes = await getRelatedRecipes(
    recipe.slug,
    recipe.category,
    recipe.cuisine
  );

  const canonicalUrl = `${BASE_URL}/recipes/${recipe.slug}`;

  const recipeKeywords = recipe.seo?.keywords?.length
    ? recipe.seo.keywords
    : [
        recipe.title,
        `${recipe.title} recipe`,
        recipe.category,
        `${recipe.cuisine} cuisine`,
      ];

  // Recipe structured data (JSON-LD).
  // Note: aggregateRating is intentionally NOT added unless it comes from real reviews.
  const recipeSchema = {
    "@context": "https://schema.org",
    "@type": "Recipe",

    "@id": `${canonicalUrl}#recipe`,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    inLanguage: "en-IN",

    name: recipe.title,
    description: recipe.description,

    image: recipe.image ? [recipe.image] : [],

    datePublished: recipe.createdAt,
    dateModified: recipe.updatedAt || recipe.createdAt,

    keywords: recipeKeywords.join(", "),

    author: {
      "@type": "Organization",
      name: "Everyday Kitchens",
      url: BASE_URL,
    },

    recipeCategory: recipe.category,
    recipeCuisine: recipe.cuisine,

    prepTime: toDuration(recipe.prepTime),
    cookTime: toDuration(recipe.cookTime),
    totalTime: toDuration(recipe.totalTime),

    recipeYield: recipe.servings ? `${recipe.servings} servings` : undefined,

    recipeIngredient: recipe.ingredients.map((ingredient) => {
      const amount =
        ingredient.amount !== null && ingredient.amount !== undefined
          ? `${ingredient.amount} `
          : "";

      return `${amount}${ingredient.unit || ""} ${ingredient.name}`
        .replace(/\s+/g, " ")
        .trim();
    }),

    recipeInstructions: recipe.instructions.map((instruction, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: instruction.title,
      text: instruction.description,
      url: `${canonicalUrl}#step-${index + 1}`,
    })),
  };

  // Breadcrumb structured data (matches the breadcrumb shown on the page)
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Recipes",
        item: `${BASE_URL}/recipes`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: recipe.title,
        item: canonicalUrl,
      },
    ],
  };

  const breadcrumbJsonLd = JSON.stringify(breadcrumbSchema).replace(
    /</g,
    "\\u003c"
  );

  // Safely serialise JSON-LD (undefined values are dropped by JSON.stringify).
  const jsonLd = JSON.stringify(recipeSchema).replace(/</g, "\\u003c");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd,
        }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: breadcrumbJsonLd,
        }}
      />

      <main className="min-h-screen overflow-x-hidden bg-[#fffdf8] text-[#26352c]">
        {/* Recipe Details and Kitchen Tips */}
        <RecipeDetailClient recipe={recipe} />

        {/* Related Recipes */}
        <div className="mx-auto w-full max-w-6xl px-4 pt-0 sm:px-6 lg:px-8">
          <RelatedRecipes recipes={relatedRecipes} />
        </div>

        {/* Explore More Recipes */}
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-center sm:px-6 lg:px-8">
          <a
            href="/recipes"
            className="inline-block font-semibold text-[#315c43] transition-colors hover:text-[#b47a3e]"
          >
            ← Explore More Recipes
          </a>
        </div>

        {/* Ratings and Reviews */}
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <RecipeReviews slug={recipe.slug} />
        </div>
      </main>
    </>
  );
}

// Recipe details page.
export default function RecipeDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<RecipeSkeleton />}>
      <RecipeContent params={params} />
    </Suspense>
  );
}