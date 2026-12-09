import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import HomeClient from "./HomeClient";

import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";

export const metadata: Metadata = {
  title: "Easy Kerala & Indian Recipes | Everyday Kitchen",
  description:
    "Discover easy Kerala and Indian recipes with simple ingredients, step-by-step instructions and delicious homemade food ideas.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Everyday Kitchen | Easy Kerala & Indian Recipes",
    description:
      "Explore delicious homemade Kerala and Indian recipes for everyday cooking.",
    url: "/",
    type: "website",
    images: [
      {
        url: "https://images.unsplash.com/photo-1547592180-85f173990554?w=1200",
        alt: "Fresh homemade Kerala and Indian food served on a table",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Everyday Kitchen | Easy Kerala & Indian Recipes",
    description: "Discover easy homemade Kerala and Indian recipes.",
    images: [
      "https://images.unsplash.com/photo-1547592180-85f173990554?w=1200",
    ],
  },
};

// Cached on the server. Works with cacheComponents: true.
async function getRecipes() {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");

  await connectDB();

  const recipes = await Recipe.find({ status: "published" })
    .select(
      "title slug category description image imageAlt prepTime cookTime totalTime difficulty"
    )
    .sort({ createdAt: -1 })
    .lean();

  // Plain JSON so it can be passed to the client component
  return JSON.parse(JSON.stringify(recipes));
}

export default async function HomePage() {
  const initialRecipes = await getRecipes();

  return <HomeClient initialRecipes={initialRecipes} />;
}