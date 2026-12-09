"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WishlistButton from "@/components/WishlistButton";

const BASE_URL = "https://everyday-kitchens.vercel.app";

type Ingredient = {
  amount: number | null;
  unit: string;
  name: string;
};

type Instruction = {
  title: string;
  description: string;
};

type RecipeData = {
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
  ingredients: Ingredient[];
  instructions: Instruction[];
  tips: string[];
};

const FRACTIONS: { value: number; symbol: string }[] = [
  { value: 1 / 8, symbol: "⅛" },
  { value: 1 / 4, symbol: "¼" },
  { value: 1 / 3, symbol: "⅓" },
  { value: 3 / 8, symbol: "⅜" },
  { value: 1 / 2, symbol: "½" },
  { value: 5 / 8, symbol: "⅝" },
  { value: 2 / 3, symbol: "⅔" },
  { value: 3 / 4, symbol: "¾" },
  { value: 7 / 8, symbol: "⅞" },
];

// 0.5 -> "½", 1.5 -> "1 ½", 0.25 -> "¼". Falls back to decimals.
function formatAmount(amount: number) {
  if (Number.isInteger(amount)) return String(amount);

  const whole = Math.floor(amount);
  const fraction = amount - whole;

  if (fraction < 0.04) return String(whole);
  if (fraction > 0.96) return String(whole + 1);

  const match = FRACTIONS.find(
    (item) => Math.abs(item.value - fraction) < 0.04
  );

  if (match) {
    return whole > 0 ? `${whole} ${match.symbol}` : match.symbol;
  }

  return Number(amount.toFixed(2)).toString();
}

export default function RecipeDetailClient({
  recipe,
}: {
  recipe: RecipeData;
}) {
  const [servings, setServings] = useState(recipe.servings || 4);
  const [cookingMode, setCookingMode] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [checkedIngredients, setCheckedIngredients] = useState<number[]>([]);

  const recipeUrl = `${BASE_URL}/recipes/${recipe.slug}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${recipe.title} - ${recipeUrl}`
  )}`;

  const pinterestUrl = `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(
    recipeUrl
  )}&media=${encodeURIComponent(recipe.image || "")}&description=${encodeURIComponent(
    recipe.title
  )}`;

  // Keep the phone screen awake while cooking mode is open.
  useEffect(() => {
    if (!cookingMode) return;

    let wakeLock: WakeLockSentinel | null = null;

    async function requestWakeLock() {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await navigator.wakeLock.request("screen");
        }
      } catch {
        // Not supported or denied. Cooking mode still works without it.
      }
    }

    requestWakeLock();

    // The lock is released when the tab is hidden, so ask for it again.
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      wakeLock?.release().catch(() => {});
    };
  }, [cookingMode]);

  const scaledIngredients = recipe.ingredients.map((ingredient) => {
    if (ingredient.amount == null || !recipe.servings) {
      return ingredient;
    }

    return {
      ...ingredient,
      amount: (ingredient.amount / recipe.servings) * servings,
    };
  });

  const toggleIngredient = (index: number) => {
    setCheckedIngredients((previous) =>
      previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index]
    );
  };

  const startCooking = () => {
    setCurrentStep(0);
    setCookingMode(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    // A <div> is used here because the parent page already has a <main>.
    <div className="min-h-screen bg-[#fffaf4] pb-16">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">

        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-sm text-gray-500"
        >
          <Link href="/" className="hover:text-orange-600">
            Home
          </Link>

          <span>/</span>

          <Link href="/recipes" className="hover:text-orange-600">
            Recipes
          </Link>

          <span>/</span>

          <span
            aria-current="page"
            className="font-medium text-gray-800"
          >
            {recipe.title}
          </span>
        </nav>

        {cookingMode ? (
          <section className="mx-auto max-w-3xl rounded-3xl border border-orange-100 bg-white p-6 shadow-sm sm:p-10">

            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-orange-600">
                  Cooking Mode
                </p>

                <h1 className="mt-1 text-2xl font-bold text-gray-900">
                  {recipe.title}
                </h1>
              </div>

              <button
                onClick={() => setCookingMode(false)}
                className="rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Exit
              </button>
            </div>

            <div className="mb-6 h-2 overflow-hidden rounded-full bg-orange-100">
              <div
                className="h-full rounded-full bg-orange-500 transition-all"
                style={{
                  width: `${
                    ((currentStep + 1) / recipe.instructions.length) * 100
                  }%`,
                }}
              />
            </div>

            <p className="mb-3 text-sm font-medium text-gray-500">
              Step {currentStep + 1} of {recipe.instructions.length}
            </p>

            <h2 className="mb-4 text-2xl font-bold text-gray-900">
              {recipe.instructions[currentStep]?.title}
            </h2>

            <p className="min-h-28 whitespace-pre-line text-lg leading-8 text-gray-700">
              {recipe.instructions[currentStep]?.description}
            </p>

            <p className="mt-4 text-xs text-gray-400">
              Your screen stays on while Cooking Mode is open.
            </p>

            <div className="mt-8 flex flex-wrap justify-between gap-3">
              <button
                onClick={() =>
                  setCurrentStep((step) => Math.max(0, step - 1))
                }
                disabled={currentStep === 0}
                className="rounded-full border border-gray-300 px-6 py-3 font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              {currentStep < recipe.instructions.length - 1 ? (
                <button
                  onClick={() =>
                    setCurrentStep((step) => step + 1)
                  }
                  className="rounded-full bg-orange-500 px-7 py-3 font-semibold text-white hover:bg-orange-600"
                >
                  Next Step
                </button>
              ) : (
                <button
                  onClick={() => setCookingMode(false)}
                  className="rounded-full bg-green-600 px-7 py-3 font-semibold text-white hover:bg-green-700"
                >
                  Finish Cooking
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* Recipe Header */}
            <section className="grid gap-8 lg:grid-cols-2 lg:items-center">
              <div className="overflow-hidden rounded-3xl bg-orange-100">
                <img
                  src={recipe.image}
                  alt={recipe.imageAlt || recipe.title}
                  className="h-72 w-full object-cover sm:h-96"
                />
              </div>

              <div>
                <span className="inline-block rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-700">
                  {recipe.category}
                </span>

                <h1 className="mt-4 text-3xl font-extrabold leading-tight text-gray-900 sm:text-4xl">
                  {recipe.title}
                </h1>

                <p className="mt-4 leading-7 text-gray-600">
                  {recipe.description}
                </p>

                <p className="mt-4 text-sm font-medium text-gray-500">
                  {recipe.cuisine} Cuisine
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Info
                    label="Prep Time"
                    value={`${recipe.prepTime} min`}
                  />

                  <Info
                    label="Cook Time"
                    value={`${recipe.cookTime} min`}
                  />

                  <Info
                    label="Total Time"
                    value={`${recipe.totalTime} min`}
                  />

                  <Info
                    label="Servings"
                    value={`${recipe.servings}`}
                  />
                </div>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    onClick={startCooking}
                    disabled={!recipe.instructions.length}
                    className="rounded-full bg-orange-500 px-6 py-3 font-semibold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50"
                  >
                    Start Cooking
                  </button>

                  <a
                    href="#recipe-card"
                    className="rounded-full border border-orange-300 px-6 py-3 font-semibold text-orange-700 hover:bg-orange-50"
                  >
                    Jump to Recipe ↓
                  </a>

                  <button
                    onClick={() => window.print()}
                    className="rounded-full border border-orange-300 px-6 py-3 font-semibold text-orange-700 hover:bg-orange-50"
                  >
                    Print Recipe
                  </button>
                </div>

                {/* Share buttons (icons) */}
                <div className="mt-5 flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-500">
                    Share:
                  </span>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Share on WhatsApp"
                    title="Share on WhatsApp"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition hover:scale-105 hover:bg-[#1ebe5b]"
                  >
                    <WhatsAppIcon />
                  </a>

                  <a
                    href={pinterestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Save on Pinterest"
                    title="Save on Pinterest"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E60023] text-white shadow-sm transition hover:scale-105 hover:bg-[#c8001e]"
                  >
                    <PinterestIcon />
                  </a>
                </div>
              </div>
            </section>

            {/* Ingredients and Instructions */}
            <section
              id="recipe-card"
              className="mt-12 grid scroll-mt-24 gap-8 lg:grid-cols-[0.85fr_1.15fr]"
            >

              {/* Ingredients */}
              <div className="rounded-3xl border border-orange-100 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-bold text-gray-900">
                    Ingredients
                  </h2>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        setServings((value) => Math.max(1, value - 1))
                      }
                      aria-label="Decrease servings"
                      className="h-9 w-9 rounded-full border border-gray-300 text-lg font-bold hover:bg-gray-50"
                    >
                      −
                    </button>

                    <span className="min-w-20 text-center text-sm font-semibold text-gray-700">
                      {servings} servings
                    </span>

                    <button
                      onClick={() =>
                        setServings((value) => Math.min(30, value + 1))
                      }
                      aria-label="Increase servings"
                      className="h-9 w-9 rounded-full border border-gray-300 text-lg font-bold hover:bg-gray-50"
                    >
                      +
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-sm text-gray-500">
                  Change servings to calculate ingredient quantities.
                </p>

                <ul className="mt-6 space-y-4">
                  {scaledIngredients.map((ingredient, index) => (
                    <li key={index}>
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checkedIngredients.includes(index)}
                          onChange={() => toggleIngredient(index)}
                          className="mt-1 h-4 w-4 accent-orange-500"
                        />

                        <span
                          className={`leading-6 text-gray-700 ${
                            checkedIngredients.includes(index)
                              ? "text-gray-400 line-through"
                              : ""
                          }`}
                        >
                          <strong className="font-semibold text-gray-900">
                            {ingredient.amount != null
                              ? `${formatAmount(ingredient.amount)} ${
                                  ingredient.unit || ""
                                } `
                              : ""}
                          </strong>

                          {ingredient.name}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>

                {recipe.ingredients.length === 0 && (
                  <p className="mt-5 text-gray-500">
                    Ingredients have not been added yet.
                  </p>
                )}
              </div>

              {/* Instructions */}
              <div className="rounded-3xl border border-orange-100 bg-white p-6 shadow-sm">
                <h2 className="text-2xl font-bold text-gray-900">
                  Instructions
                </h2>

                <div className="mt-6 space-y-6">
                  {recipe.instructions.map((step, index) => (
                    <div
                      key={index}
                      id={`step-${index + 1}`}
                      className="flex gap-4"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 font-bold text-orange-700">
                        {index + 1}
                      </span>

                      <div>
                        <h3 className="font-bold text-gray-900">
                          {step.title}
                        </h3>

                        <p className="mt-2 whitespace-pre-line leading-7 text-gray-600">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {recipe.instructions.length === 0 && (
                  <p className="mt-5 text-gray-500">
                    Instructions have not been added yet.
                  </p>
                )}
              </div>
            </section>

            {/* Kitchen Tips */}
            {recipe.tips?.length > 0 && (
              <section className="mt-8 rounded-3xl border border-yellow-200 bg-yellow-50 p-6">
                <h2 className="text-xl font-bold text-gray-900">
                  Kitchen Tips
                </h2>

                <ul className="mt-4 list-inside list-disc space-y-2 text-gray-700">
                  {recipe.tips.map((tip, index) => (
                    <li key={index}>{tip}</li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      {/* Floating wishlist (love) button.
          It stays on screen while the visitor reads, so they can save the recipe any time.
          Hidden when printing (buttons are hidden in the print styles below). */}
      <WishlistButton
        recipeId={recipe._id}
        recipeTitle={recipe.title}
        className="fixed bottom-6 right-6 z-40"
      />

      <style jsx global>{`
        @media print {
          header,
          footer,
          nav,
          button,
          a {
            display: none !important;
          }

          body,
          main {
            background: white !important;
          }

          main {
            padding: 0 !important;
          }

          img {
            max-height: 280px !important;
            object-fit: contain !important;
          }

          section {
            break-inside: avoid;
            box-shadow: none !important;
          }
        }
      `}</style>
    </div>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>

      <p className="mt-1 font-bold text-gray-900">
        {value}
      </p>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function PinterestIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z" />
    </svg>
  );
}