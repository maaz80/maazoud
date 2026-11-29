import { supabase } from "../../utils/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const baseUrl = "https://www.maazoud.in";
  const urls = [
    `${baseUrl}/`,
    `${baseUrl}/about-us`,
    `${baseUrl}/blog`,
    `${baseUrl}/contact-us`,
    `${baseUrl}/shipping-policy`,
    `${baseUrl}/disclaimer`,
    `${baseUrl}/privacy-policy`
  ];

  try {
    const { data: categories } = await supabase
      .from("categories")
      .select("slug");
    if (categories) {
      categories.forEach((c) => {
        if (c.slug) urls.push(`${baseUrl}/category/${c.slug}`);
      });
    }

    const { data: products } = await supabase
      .from("products")
      .select("id")
      .order("created_at", { ascending: false });
    if (products) {
      products.forEach((p) => {
        if (p.id) urls.push(`${baseUrl}/product/${p.id}`);
      });
    }

    const { data: blogs } = await supabase
      .from("blogs")
      .select("slug");
    if (blogs) {
      blogs.forEach((b) => {
        if (b.slug) urls.push(`${baseUrl}/blog/${b.slug}`);
      });
    }
  } catch (e) {
    console.error("urllist generation error:", e);
  }

  return new Response(urls.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
