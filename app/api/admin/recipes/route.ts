
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  try {
    // Check admin authentication
    const denied = await requireAdmin();

    if (denied) {
      return denied;
    }

    // Connect to MongoDB
    await connectDB();

    // Fetch all recipes
    const recipes = await Recipe.find({})
      .sort({ createdAt: -1 })
      .lean();

    // Calculate dashboard statistics
    const totalRecipes = recipes.length;

    const publishedRecipes = recipes.filter(
      (recipe) => recipe.status === "published"
    ).length;

    const draftRecipes = recipes.filter(
      (recipe) => recipe.status === "draft"
    ).length;

    return NextResponse.json({
      success: true,
      stats: {
        totalRecipes,
        publishedRecipes,
        draftRecipes,
      },
      recipes,
    });

  } catch (error) {
    console.error("Admin recipes fetch error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch recipes",
      },
      { status: 500 }
    );
  }
}
