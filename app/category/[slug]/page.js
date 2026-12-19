import React, { Suspense } from "react";
import CategoryClient from "./CategoryClient";
import { supabase } from "../../../utils/supabase";
import { sortProductsBySequence, isPerfumeProduct, getAvailableSizes, getSizePrice } from "../../../utils/productHelper";

export const revalidate = 300; // Revalidate category pages every 5 minutes to reduce DB egress

export async function generateStaticParams() {
  try {
    const { data: categories } = await supabase.from("categories").select("slug");
    if (!categories) return [];
    return categories.map((c) => ({
      slug: String(c.slug),
    }));
  } catch (e) {
    return [];
  }
}

export async function generateMetadata({ params }) {
  try {
    const resolvedParams = await params;
    const slug = resolvedParams?.slug;
    if (!slug) return {};

    const { data: category } = await supabase
      .from("categories")
      .select("name, description, image")
      .eq("slug", slug)
      .single();

    if (!category) {
      return {
        title: "Fragrance Collection | Maaz Oud",
        robots: { index: false, follow: true }
      };
    }

    const title = `${category.name} | Premium Attars & Fragrances | Maaz Oud`;
    const description = category.description
      ? category.description.replace(/<[^>]*>/g, '').trim().slice(0, 160)
      : `Explore our collection of authentic ${category.name} attars and perfumes at Maaz Oud. Long-lasting, alcohol-free fragrance oils crafted in India.`;
    const canonicalUrl = `https://www.maazoud.in/category/${slug}`;

    return {
      title,
      description,
      alternates: {
        canonical: canonicalUrl,
      },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        siteName: "Maaz Oud",
        images: category.image ? [{ url: category.image }] : undefined,
      },
      robots: {
        index: true,
        follow: true,
      },
    };
  } catch (e) {
    return {
      title: "Collections | Maaz Oud",
      robots: { index: true, follow: true }
    };
  }
}


async function getCategoryData(slug) {
  try {
    const { data: categoryData, error: catErr } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", slug)
      .single();

    if (catErr || !categoryData) {
      return { category: null, products: [], blogs: [] };
    }

    let prodRes = await supabase
      .from("products")
      .select("*")
      .contains("category", [categoryData.id])
      .order("sequence_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (prodRes.error && prodRes.error.message && prodRes.error.message.includes("sequence_order")) {
      prodRes = await supabase
        .from("products")
        .select("*")
        .contains("category", [categoryData.id])
        .order("created_at", { ascending: false });
    }

    const blogsRes = await supabase
      .from("blogs")
      .select("id, title, image, slug, created_at")
      .order("created_at", { ascending: false })
      .limit(3);

    const prodData = prodRes.data;

    let products = [];
    if (prodData) {
      const mapped = prodData.map(p => {
        const availSizes = getAvailableSizes(p);
        const defaultSize = availSizes[0] || (isPerfumeProduct(p) ? '50ml' : '3ml');
        const offer = getSizePrice(p, defaultSize);
        const orig = p[`price${defaultSize}orig`] || (p.price3mlorig && !isPerfumeProduct(p) ? p.price3mlorig : offer);
        const discount = orig > offer ? Math.round(((orig - offer) / orig) * 100) : 0;
        return {
          ...p,
          id: p.id,
          slug: p.id,
          price: offer,
          originalPrice: orig,
          discount: discount,
          size: defaultSize,
          category: p.category || "top-selling"
        };
      });
      products = sortProductsBySequence(mapped);
    }

    return {
      category: categoryData,
      products: products,
      blogs: blogsRes?.data || []
    };
  } catch (e) {
    console.error("Error fetching category data on server:", e);
    return { category: null, products: [], blogs: [] };
  }
}

export default async function CategoryPage({ params }) {
  // Await params as required by Next.js 15+ / 16
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const data = await getCategoryData(slug);

  return (
    <CategoryClient 
      slug={slug} 
      initialCategory={data.category} 
      initialProducts={data.products} 
      initialBlogs={data.blogs}
    />
  );
}
