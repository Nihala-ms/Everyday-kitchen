import connectDB from "@/lib/mongodb";
import Recipe from "@/models/Recipe";
import { requireAdmin } from "@/lib/admin-auth";

// Stock photo sites whose images need a paid licence.
const STOCK_HOSTS = [
  "istockphoto.com",
  "shutterstock.com",
  "gettyimages.com",
  "gettyimages.in",
  "alamy.com",
  "stock.adobe.com",
  "adobestock.com",
  "depositphotos.com",
  "123rf.com",
  "dreamstime.com",
];

function getHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "invalid-url";
  }
}

// Open /api/admin/image-audit while logged in as admin.
export async function GET() {
  const denied = await requireAdmin();

  if (denied) {
    return denied;
  }

  await connectDB();

  const recipes = await Recipe.find({})
    .select("title slug status image")
    .sort({ createdAt: -1 })
    .lean();

  const hostCounts: Record<string, number> = {};
  const stockPhotos: {
    title: string;
    slug: string;
    status: string;
    host: string;
    image: string;
  }[] = [];
  const missingImage: { title: string; slug: string; status: string }[] = [];

  for (const recipe of recipes) {
    const image = String(recipe.image || "").trim();

    if (!image) {
      missingImage.push({
        title: recipe.title,
        slug: recipe.slug,
        status: recipe.status,
      });
      continue;
    }

    const host = getHost(image);
    hostCounts[host] = (hostCounts[host] || 0) + 1;

    if (STOCK_HOSTS.some((stock) => host.endsWith(stock))) {
      stockPhotos.push({
        title: recipe.title,
        slug: recipe.slug,
        status: recipe.status,
        host,
        image,
      });
    }
  }

  return Response.json({
    success: true,
    totalRecipes: recipes.length,
    summary: {
      stockPhotoCount: stockPhotos.length,
      missingImageCount: missingImage.length,
    },
    // Image hosts in use. Useful for next.config.ts and for spotting other bad sources.
    hostCounts,
    // These need to be replaced with your own photos or properly licensed ones.
    stockPhotos,
    missingImage,
  });
}