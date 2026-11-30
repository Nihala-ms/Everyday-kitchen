
import Link from "next/link";

type RelatedRecipe = {
  _id?: string;
  title: string;
  slug: string;
  image: string;
  imageAlt?: string;
  category?: string;
  totalTime?: number;
};

type RelatedRecipesProps = {
  recipes: RelatedRecipe[];
};

export default function RelatedRecipes({
  recipes,
}: RelatedRecipesProps) {
  if (!recipes || recipes.length === 0) return null;

  return (
    <section className="mt-14 border-t border-gray-200 pt-10">
      <div className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#b47a3e]">
          Keep Exploring
        </p>

        <h2 className="mt-2 text-2xl font-bold text-[#315c43] md:text-3xl">
          Related Recipes
        </h2>

        <p className="mt-2 text-sm text-gray-600">
          Discover more delicious recipes you might love.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {recipes.slice(0, 4).map((recipe) => (
          <Link
            key={recipe._id || recipe.slug}
            href={`/recipes/${recipe.slug}`}
            className="group overflow-hidden rounded-xl border border-gray-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="aspect-[4/3] overflow-hidden bg-gray-100">
              <img
                src={recipe.image}
                alt={recipe.imageAlt || recipe.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>

            <div className="p-3">
              {recipe.category && (
                <p className="mb-1 text-xs font-medium text-[#b47a3e]">
                  {recipe.category}
                </p>
              )}

              <h3 className="line-clamp-2 text-sm font-semibold text-gray-800 group-hover:text-[#315c43] md:text-base">
                {recipe.title}
              </h3>

              {recipe.totalTime && (
                <p className="mt-2 text-xs text-gray-500">
                  {recipe.totalTime} min
                </p>
              )}

              <span className="mt-3 inline-block text-sm font-semibold text-[#315c43]">
                View Recipe →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
