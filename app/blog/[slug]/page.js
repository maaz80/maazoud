import React from "react";
import BlogClient from "./BlogClient";
import { supabase } from "../../../utils/supabase";

export const revalidate = 300; // Revalidate blog articles every 5 minutes

export async function generateStaticParams() {
  try {
    const { data: blogs } = await supabase.from("blogs").select("slug");
    if (!blogs) return [];
    return blogs.map((b) => ({
      slug: String(b.slug),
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

    const blog = await getBlogData(slug);
    if (!blog) {
      return {
        title: "Article Not Found | Maaz Oud Blog",
        robots: { index: false, follow: true }
      };
    }

    const title = `${blog.title} | Maaz Oud Journal`;
    const description = blog.meta_description || (blog.content ? blog.content.replace(/<[^>]*>/g, '').trim().slice(0, 160) : `Read ${blog.title} on Maaz Oud Journal.`);
    const canonicalUrl = `https://www.maazoud.in/blog/${slug}`;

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
        type: "article",
        images: blog.image ? [{ url: blog.image }] : undefined,
      },
      robots: {
        index: true,
        follow: true,
      },
    };
  } catch (e) {
    return {
      title: "Journal | Maaz Oud",
      robots: { index: true, follow: true }
    };
  }
}


async function getBlogData(slug) {
  try {
    const { data, error } = await supabase
      .from("blogs")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error) throw error;
    return data || null;
  } catch (err) {
    console.error("Error fetching blog on server:", err);
    return null;
  }
}

export default async function BlogDetailPage({ params }) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

    let prodQuery = supabase
      .from("products")
      .select("*")
      .order("sequence_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(3);

    let [blog, blogsRes, productsRes] = await Promise.all([
      getBlogData(slug),
      supabase
        .from("blogs")
        .select("id, title, image, slug, created_at")
        .order("created_at", { ascending: false })
        .limit(3),
      prodQuery
    ]);

    if (productsRes?.error && productsRes.error.message && productsRes.error.message.includes("sequence_order")) {
      productsRes = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(3);
    }

  let products = [];
  if (productsRes?.data) {
    products = productsRes.data.map(p => ({
      ...p,
      id: p.id,
      slug: p.id,
      price: p.price3mloffer,
      originalPrice: p.price3mlorig || p.price3mloffer,
      discount: p.price3mlorig > p.price3mloffer 
        ? Math.round(((p.price3mlorig - p.price3mloffer) / p.price3mlorig) * 100)
        : 0,
      size: "3ml",
      category: p.category || "top-selling"
    }));
  }

  return (
    <BlogClient 
      slug={slug} 
      initialBlog={blog} 
      initialBlogs={blogsRes?.data || []} 
      initialProducts={products}
    />
  );
}
