import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";

import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";
import WishlistButton from "@/components/WishlistButton";

export const instant = false;

const BASE_URL = "https://everyday-kitchens.vercel.app";

// Each category page has its own URL, title and intro text.
// ✏️ Rewrite the intro text in your own words. Unique, helpful text
// is what helps these pages rank on Google.
const CATEGORIES: Record<
  string,
  {
    name: string;
    title: string;
    heading: string;
    tagline: string;
    emoji: string;
    intro: string[];
  }
> = {
  breakfast: {
    name: "Breakfast",
    title: "Easy Kerala & Indian Breakfast Recipes",
    heading: "Breakfast",
    tagline: "Appam, puttu and slow-morning plates.",
    emoji: "🍳",
    intro: [
      "Start your day with simple, filling breakfast recipes from Kerala and across India. From soft appam and puttu to quick everyday options, every recipe here uses easy ingredients and clear steps.",
      "Most of these breakfasts are ready in under an hour and go well with a simple curry, stew or chutney. Save your favourites to your wishlist so you can plan the week ahead.",
    ],
  },
  lunch: {
    name: "Lunch",
    title: "Easy Kerala & Indian Lunch Recipes",
    heading: "Lunch",
    tagline: "Curries and sides made for a plate of rice.",
    emoji: "🍛",
    intro: [
      "Find homely lunch recipes that go perfectly with rice, from tangy Kerala fish curry to simple vegetable dishes. Each recipe explains the steps clearly so you can cook with confidence.",
      "These dishes use everyday ingredients from your kitchen and taste even better when served with rice, thoran and pickle.",
    ],
  },
  dinner: {
    name: "Dinner",
    title: "Easy Kerala & Indian Dinner Recipes",
    heading: "Dinner",
    tagline: "Roasts, curries and fresh parotta for the evening.",
    emoji: "🥘",
    intro: [
      "Easy dinner ideas for busy evenings, including spicy roasts, curries and soft breads like parotta. Every recipe lists the ingredients, timings and tips for the best result.",
      "Pair these dishes with appam, parotta, chapati or rice for a satisfying homemade dinner.",
    ],
  },
  snacks: {
    name: "Snacks",
    title: "Easy Kerala & Indian Snack Recipes",
    heading: "Snacks",
    tagline: "Crisp, sweet and made for tea time.",
    emoji: "🍘",
    intro: [
      "Crispy, sweet and savoury snacks to enjoy with tea, from traditional Kerala favourites to festive treats. These recipes are simple to follow and perfect for sharing.",
      "Many of these snacks stay fresh for days, which makes them ideal for festivals, gifting and evening cravings.",
    ],
  },
  desserts: {
    name: "Desserts",
    title: "Easy Kerala & Indian Dessert Recipes",
    heading: "Desserts",
    tagline: "Cakes and sweets for festivals and Sundays.",
    emoji: "🍮",
    intro: [
      "Sweet recipes for every celebration, from rich Christmas plum cake to simple homemade treats. Clear steps and baking tips help you get it right the first time.",
      "Whether you are baking for a festival or making something sweet after dinner, you will find an easy recipe here.",
    ],
  },
  drinks: {
    name: "Drinks",
    title: "Easy Kerala & Indian Drink Recipes",
    heading: "Drinks",
    tagline: "Cool and warm drinks from a home kitchen.",
    emoji: "🥤",
    intro: [
      "Refreshing and comforting drinks made at home with simple ingredients, from cooling summer coolers to warm beverages for rainy days.",
      "Each recipe is quick to prepare and easy to adjust to your taste.",
    ],
  },
};

function formatTime(minutes: number) {
  if (!minutes || minutes <= 0) return "";

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0 && remainingMinutes > 0) {
    return `${hours}h ${remainingMinutes} mins`;
  }

  if (hours > 0) return `${hours}h`;

  return `${minutes} mins`;
}

// Pre-build one page for every category.
export function generateStaticParams() {
  return Object.keys(CATEGORIES).map((category) => ({ category }));
}

// Cached on the server for 1 hour (or until the "recipes" tag is revalidated).
async function getCategoryRecipes(categoryName: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");

  await connectDB();

  const recipes = await Recipe.find({
    status: "published",
    category: categoryName,
  })
    .select(
      "title slug description image imageAlt category cuisine totalTime prepTime cookTime servings"
    )
    .sort({ createdAt: -1 })
    .lean();

  return recipes
    .filter((recipe) => Boolean(recipe.slug))
    .map((recipe) => ({
      _id: String(recipe._id),
      title: recipe.title || "Untitled Recipe",
      slug: recipe.slug as string,
      description: recipe.description || "",
      image: recipe.image || "",
      imageAlt: recipe.imageAlt || recipe.title || "Homemade recipe",
      cuisine: recipe.cuisine || "Indian",
      totalTime:
        recipe.totalTime ?? (recipe.prepTime || 0) + (recipe.cookTime || 0),
    }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const config = CATEGORIES[category.toLowerCase()];

  if (!config) {
    return {
      title: "Category Not Found | Everyday Kitchen",
      robots: { index: false, follow: false },
    };
  }

  const recipes = await getCategoryRecipes(config.name);
  const canonicalUrl = `${BASE_URL}/category/${category.toLowerCase()}`;
  const description = `${config.intro[0]}`.slice(0, 155);

  return {
    title: `${config.title} | Everyday Kitchen`,
    description,
    alternates: { canonical: canonicalUrl },
    // Empty categories are thin pages, so keep them out of Google for now.
    robots:
      recipes.length === 0
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title: `${config.title} | Everyday Kitchen`,
      description,
      url: canonicalUrl,
      siteName: "Everyday Kitchens",
      locale: "en_IN",
      type: "website",
    },
  };
}

function CategorySkeleton() {
  return (
    <main className="min-h-screen bg-[#fffdf8]">
      <div className="mx-auto max-w-7xl animate-pulse px-5 py-14 lg:px-10">
        <div className="h-10 w-2/3 rounded bg-[#f1ede2]" />
        <div className="mt-6 h-4 w-full rounded bg-[#f1ede2]" />
        <div className="mt-3 h-4 w-5/6 rounded bg-[#f1ede2]" />
      </div>
    </main>
  );
}

async function CategoryContent({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const slug = category.toLowerCase();
  const config = CATEGORIES[slug];

  if (!config) {
    notFound();
  }

  const recipes = await getCategoryRecipes(config.name);
  const canonicalUrl = `${BASE_URL}/category/${slug}`;

  // The newest recipe with a photo is shown in the large header image.
  const heroRecipe = recipes.find((recipe) => recipe.image) || recipes[0];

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
        name: config.name,
        item: canonicalUrl,
      },
    ],
  };

  const listSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Kerala & Indian ${config.name} recipes`,
    itemListElement: recipes.map((recipe, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${BASE_URL}/recipes/${recipe.slug}`,
      name: recipe.title,
    })),
  };

  const toJsonLd = (data: unknown) =>
    JSON.stringify(data).replace(/</g, "\\u003c");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(listSchema) }}
      />

      <main className="min-h-screen bg-[#fffdf8] text-[#26352c]">
        {/* Header (same as the Recipes page) */}
        <header className="sticky top-0 z-40 border-b border-[#dce5d9] bg-[#e8eee5]/95 shadow-sm backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-10">
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-[#315c43] transition hover:text-[#244630] sm:text-2xl"
            >
              Everyday<span className="text-[#e8a65b]">.</span>Kitchen
            </Link>

            <nav className="flex items-center gap-4 text-sm font-semibold text-[#315c43] sm:gap-8">
              <Link href="/" className="transition hover:text-[#b47a3e]">
                Home
              </Link>
              <Link
                href="/recipes"
                className="transition hover:text-[#b47a3e]"
              >
                Recipes
              </Link>
              <Link
                href="/wishlist"
                className="transition hover:text-[#b47a3e]"
              >
                ♡ Wishlist
              </Link>
            </nav>
          </div>
        </header>

        {/* Hero */}
        <section className="relative overflow-hidden bg-[#f2f0e6]">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#dce5d9]/60 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-[#f2dfc7]/60 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 lg:grid-cols-2 lg:px-10 lg:py-20">
            <div>
              {/* Breadcrumb */}
              <nav
                aria-label="Breadcrumb"
                className="mb-6 flex flex-wrap items-center gap-2 text-sm text-[#788077]"
              >
                <Link href="/" className="hover:text-[#b47a3e]">
                  Home
                </Link>
                <span>/</span>
                <Link href="/recipes" className="hover:text-[#b47a3e]">
                  Recipes
                </Link>
                <span>/</span>
                <span
                  aria-current="page"
                  className="font-medium text-[#26352c]"
                >
                  {config.name}
                </span>
              </nav>

              <span className="mb-5 inline-block rounded-full bg-[#f5ead9] px-4 py-2 text-sm font-semibold text-[#9b672c]">
                {config.emoji} {recipes.length}{" "}
                {recipes.length === 1 ? "recipe" : "recipes"}
              </span>

              <h1 className="max-w-xl font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#26352c] sm:text-5xl lg:text-6xl">
                Kerala &amp; Indian
                <span className="text-[#315c43]">
                  {" "}
                  {config.heading.toLowerCase()}{" "}
                </span>
                recipes
              </h1>

              <p className="mt-4 text-xl font-semibold text-[#9b672c]">
                {config.tagline}
              </p>

              <div className="mt-5 max-w-xl space-y-3 text-base leading-8 text-[#687268]">
                {config.intro.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              {/* Category links (also help Google find every category page) */}
              <div className="mt-8 flex flex-wrap gap-2.5">
                {Object.entries(CATEGORIES).map(([key, item]) => (
                  <Link
                    key={key}
                    href={`/category/${key}`}
                    aria-current={key === slug ? "page" : undefined}
                    className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                      key === slug
                        ? "bg-[#315c43] text-white shadow-sm"
                        : "border border-[#dcded4] bg-white text-[#315c43] hover:bg-[#f3f2e9]"
                    }`}
                  >
                    {item.emoji} {item.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Large image card (same style as the homepage hero) */}
            <div className="relative min-h-[340px] overflow-hidden rounded-[32px] bg-[#dce5d9] shadow-xl md:min-h-[440px]">
              {heroRecipe?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroRecipe.image}
                  alt={heroRecipe.imageAlt}
                  fetchPriority="high"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-8xl">
                  {config.emoji}
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />

              {heroRecipe && (
                <div className="absolute bottom-6 left-6 right-6 rounded-2xl bg-white/95 p-5 shadow-lg sm:right-auto sm:max-w-sm">
                  <p className="text-xs font-semibold tracking-widest text-[#a16d32] uppercase">
                    Newest in {config.name.toLowerCase()}
                  </p>

                  <p className="mt-1 text-xl font-bold text-[#315c43]">
                    <Link
                      href={`/recipes/${heroRecipe.slug}`}
                      className="after:absolute after:inset-0 after:z-10 after:content-[''] hover:underline"
                    >
                      {heroRecipe.title}
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Recipes */}
        <section className="mx-auto max-w-7xl px-5 py-16 lg:px-10">
          <div className="mb-10">
            <p className="font-semibold tracking-widest text-[#b47a3e] uppercase">
              Made for your table
            </p>

            <h2 className="mt-3 font-serif text-3xl font-semibold text-[#26352c] md:text-4xl">
              All {config.name.toLowerCase()} recipes
            </h2>
          </div>

          {recipes.length === 0 ? (
            <div className="rounded-3xl bg-[#f6f4eb] px-5 py-16 text-center">
              <p className="text-4xl">{config.emoji}</p>

              <h3 className="mt-4 text-xl font-bold text-[#315c43]">
                New {config.name.toLowerCase()} recipes are on the way
              </h3>

              <p className="mt-2 text-[#777d73]">
                We are still cooking these up. Browse the rest of the kitchen
                in the meantime.
              </p>

              <Link
                href="/recipes"
                className="mt-5 inline-block rounded-full bg-[#315c43] px-6 py-3 font-semibold text-white transition hover:bg-[#244630]"
              >
                Browse all recipes
              </Link>
            </div>
          ) : (
            <div className="grid items-stretch gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {recipes.map((recipe) => {
                const time = formatTime(recipe.totalTime);

                return (
                  <article
                    key={recipe._id}
                    className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[#eee9df] bg-white transition hover:-translate-y-1 hover:shadow-xl"
                  >
                    {/* The wishlist button is outside the link, so clicking
                        the heart does not open the recipe. */}
                    <div className="relative h-56 shrink-0 overflow-hidden bg-[#f6f4eb]">
                      <Link
                        href={`/recipes/${recipe.slug}`}
                        aria-label={`View ${recipe.title} recipe`}
                        className="block h-full w-full"
                      >
                        {recipe.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={recipe.image}
                            alt={recipe.imageAlt}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-5xl">
                            {config.emoji}
                          </div>
                        )}
                      </Link>

                      <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#315c43]">
                        {recipe.cuisine}
                      </span>

                      <WishlistButton
                        recipeId={recipe._id}
                        recipeTitle={recipe.title}
                        className="absolute right-4 top-4 z-10"
                      />
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="min-h-[56px] text-xl font-bold text-[#26352c] group-hover:text-[#315c43]">
                        <Link href={`/recipes/${recipe.slug}`}>
                          {recipe.title}
                        </Link>
                      </h3>

                      <p className="mt-2 min-h-[72px] text-sm leading-6 text-[#777d73] line-clamp-3">
                        {recipe.description}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-[#eee9df] pt-4 text-sm">
                        <span className="text-[#777d73]">
                          {time ? `◷ ${time}` : "◷ Time not specified"}
                        </span>

                        <span className="text-xs text-[#777d73]">Homemade</span>
                      </div>

                      <Link
                        href={`/recipes/${recipe.slug}`}
                        className="mt-5 block rounded-full bg-[#315c43] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#244630]"
                      >
                        View Recipe →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Other categories */}
        <section className="bg-[#f6f4eb] px-5 py-16 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 text-center">
              <p className="font-semibold tracking-widest text-[#b47a3e] uppercase">
                Keep exploring
              </p>

              <h2 className="mt-3 font-serif text-3xl font-semibold text-[#26352c] md:text-4xl">
                What are you cooking next?
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {Object.entries(CATEGORIES)
                .filter(([key]) => key !== slug)
                .map(([key, item]) => (
                  <Link
                    key={key}
                    href={`/category/${key}`}
                    className="rounded-3xl border border-[#ece9df] bg-white p-6 text-center text-[#315c43] transition hover:-translate-y-1 hover:border-[#315c43] hover:shadow-lg"
                  >
                    <span className="text-4xl">{item.emoji}</span>
                    <h3 className="mt-4 font-bold">{item.name}</h3>
                    <p className="mt-1 text-sm leading-5 text-[#888d82]">
                      {item.tagline}
                    </p>
                  </Link>
                ))}
            </div>
          </div>
        </section>

        {/* Footer (same as the homepage) */}
        <footer className="bg-[#243b2c] px-5 py-10 text-center text-white">
          <Link href="/" className="text-2xl font-bold">
            Everyday<span className="text-[#e8a65b]">.</span>Kitchen
          </Link>

          <p className="mt-3 text-sm text-white/65">
            Simple ingredients. Delicious memories.
          </p>

          <div className="mt-6 flex justify-center gap-6 text-sm text-white/75">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/recipes" className="hover:text-white">
              Recipes
            </Link>
            <Link href="/wishlist" className="hover:text-white">
              Wishlist
            </Link>
            <Link href="/meal-planner" className="hover:text-white">
              Meal Planner
            </Link>
          </div>

          <p className="mt-8 text-xs text-white/50">
            © 2026 Everyday Kitchen. All rights reserved.
          </p>
        </footer>
      </main>
    </>
  );
}

export default function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}