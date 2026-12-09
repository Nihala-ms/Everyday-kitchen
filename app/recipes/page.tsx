import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";
import RecipesClient from "./RecipesClient";

export const instant = false;

export const metadata: Metadata = {
  title: "All Kerala & Indian Recipes",
  description:
    "Explore easy Kerala and Indian recipes, including breakfast, lunch, dinner, snacks and desserts. Find delicious homemade recipes for everyday cooking.",
  alternates: {
    canonical: "/recipes",
  },
  openGraph: {
    title: "All Kerala & Indian Recipes | Everyday Kitchen",
    description:
      "Discover delicious homemade Kerala and Indian recipes for everyday cooking.",
    url: "https://everyday-kitchens.vercel.app/recipes",
    type: "website",
  },
};

// The database query is cached on the server.
// This fixes the "new Date()" prerender error with cacheComponents: true.
// It refreshes after about an hour, or when the "recipes" tag is revalidated.
async function getRecipes() {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");

  await connectDB();

  const databaseRecipes = await Recipe.find({
    status: "published",
  })
    .select(
      "title slug description image imageAlt category cuisine prepTime cookTime totalTime servings createdAt"
    )
    .sort({ createdAt: -1 })
    .lean();

  return databaseRecipes
    .filter((recipe) => Boolean(recipe.slug))
    .map((recipe) => ({
      _id: String(recipe._id),
      title: recipe.title || "Untitled Recipe",
      slug: recipe.slug as string,
      description: recipe.description || "",
      image: recipe.image || "",
      imageAlt: recipe.imageAlt || recipe.title || "Homemade recipe",
      category: recipe.category || "Other",
      cuisine: recipe.cuisine || "Indian",
      prepTime: recipe.prepTime || 0,
      cookTime: recipe.cookTime || 0,
      totalTime:
        recipe.totalTime ??
        (recipe.prepTime || 0) + (recipe.cookTime || 0),
      servings: recipe.servings || 1,
      createdAt: recipe.createdAt
        ? new Date(recipe.createdAt).toISOString()
        : undefined,
    }));
}

export default async function RecipesPage() {
  const recipes = await getRecipes();

  return <RecipesClient initialRecipes={recipes} />;
}