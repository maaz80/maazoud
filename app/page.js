import React, { Suspense } from "react";
import HomeClient from "./HomeClient";
import { supabase } from "../utils/supabase";
import { sortProductsBySequence, isPerfumeProduct, getAvailableSizes, getSizePrice } from "../utils/productHelper";

export const revalidate = 300; // Revalidate catalog every 5 minutes to reduce DB egress

export const metadata = {
  title: "Maaz Oud | Best Oud Attar & Premium Perfume Oils in India",
  description: "Buy premium oud attar online at Maaz Oud. Discover the best long-lasting attar for men & women in India, including high-quality Arabic Oud and best pocket attars below Rs.200. Explore premium, alcohol-free perfume oils, traditional ittar, premium khas, mitti attar, and luxury oud fragrances.",
  alternates: {
    canonical: "/",
  },
};

async function getInitialData() {
  try {
    let productsRes = await supabase
      .from("products")
      .select("*")
      .order("sequence_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (productsRes.error && productsRes.error.message && productsRes.error.message.includes("sequence_order")) {
      productsRes = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
    }

    const [bannersRes, categoriesRes, testimonialsRes, blogsRes] = await Promise.all([
      supabase.from("banners").select("*").order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("name"),
      supabase.from("testimonials").select("*").order("created_at", { ascending: false }).limit(5),
      supabase.from("blogs").select("id, title, image, slug, created_at").order("created_at", { ascending: false }).limit(3)
    ]);

    let products = [];
    if (productsRes.data) {
      const mapped = productsRes.data.map(p => {
        const availSizes = getAvailableSizes(p);
        const defaultSize = availSizes[0] || (isPerfumeProduct(p) ? '50ml' : '3ml');
        const offerPrice = getSizePrice(p, defaultSize);
        const origPrice = p[`price${defaultSize}orig`] || (p.price3mlorig && !isPerfumeProduct(p) ? p.price3mlorig : offerPrice);

        return {
          ...p,
          id: p.id,
          slug: p.id,
          price: offerPrice,
          originalPrice: origPrice,
          discount: origPrice > offerPrice 
            ? Math.round(((origPrice - offerPrice) / origPrice) * 100)
            : 0,
          size: defaultSize,
          category: p.category || "top-selling"
        };
      });

      products = sortProductsBySequence(mapped, { interleaveUnsequenced: true });
    }

    return {
      banners: bannersRes.data || [],
      categories: categoriesRes.data || [],
      products: products,
      testimonials: testimonialsRes?.data || [],
      blogs: blogsRes?.data || []
    };
  } catch (e) {
    console.error("Error fetching initial data on server:", e);
    return { banners: [], categories: [], products: [], testimonials: [], blogs: [] };
  }
}

export default async function Home() {
  const data = await getInitialData();

  // Structured data representing the global shop product / brand ratings
  const brandProductSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Maaz Oud Luxury Perfumes",
    "image": "https://www.maazoud.in/maazoud-logo.webp",
    "description": "Premium collection of exquisite Cambodian Oud, Indian Agarwood, and non-alcoholic botanical attars.",
    "sku": "brand-maazoud-perfumes",
    "brand": {
      "@type": "Brand",
      "name": "Maaz Oud"
    },
    "offers": {
      "@type": "AggregateOffer",
      "priceCurrency": "INR",
      "lowPrice": "199",
      "highPrice": "399",
      "offerCount": "7",
      "availability": "https://schema.org/InStock",
      "url": "https://www.maazoud.in/"
    },
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": "4.9",
      "ratingCount": "184",
      "bestRating": "5",
      "worstRating": "1"
    },
    "review": [
      {
        "@type": "Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": "5",
          "bestRating": "5"
        },
        "author": {
          "@type": "Person",
          "name": "Mohammad Shadab"
        },
        "headline": "Exceptional Quality",
        "reviewBody": "Highly impressed by the depth and longevity of the attars. The packaging was also very elegant."
      },
      {
        "@type": "Review",
        "reviewRating": {
          "@type": "Rating",
          "ratingValue": "5",
          "bestRating": "5"
        },
        "author": {
          "@type": "Person",
          "name": "Vikram Singh"
        },
        "headline": "Truly Premium & Long-Lasting",
        "reviewBody": "Mitti Attar and Ruh Khus are outstanding. Alcohol-free and exquisite scent."
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(brandProductSchema) }}
      />
      <HomeClient 
        initialBanners={data.banners} 
        initialCategories={data.categories} 
        initialProducts={data.products} 
        initialTestimonials={data.testimonials}
        initialBlogs={data.blogs}
      />
    </>
  );
}
