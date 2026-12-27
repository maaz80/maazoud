"use client";

import React, { useState, useEffect, Suspense, useRef, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Carousel from "../components/Carousel";
import CategoryCard from "../components/CategoryCard";
import ProductCard from "../components/ProductCard";
import BlogsSection from "../components/BlogsSection";
import FeaturesSection from "../components/FeaturesSection";
import BrandStory from "../components/BrandStory";
import TestimonialSlider from "../components/TestimonialSlider";
import { CATEGORIES, PRODUCTS } from "../utils/mockData";
import { FaChevronLeft, FaChevronRight, FaTimes, FaSlidersH, FaChevronDown, FaCheck } from "react-icons/fa";
import { useCart } from "../context/CartContext";

// Category Skeleton Loader
const CategorySkeleton = () => (
  <div className="grid grid-cols-5 gap-1.5 sm:gap-3.5 md:gap-5 lg:gap-6 max-w-4xl md:max-w-5xl mx-auto">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="animate-pulse space-y-1.5 md:space-y-2">
        <div className="w-full aspect-square bg-stone-200 rounded sm:rounded-md" />
        <div className="w-3/4 h-2 sm:h-3 bg-stone-200 rounded mx-auto" />
      </div>
    ))}
  </div>
);

// Product Grid Skeleton Loader
const ProductSkeleton = () => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
    {Array.from({ length: 8 }).map((_, i) => (
      <div key={i} className="animate-pulse space-y-4 border border-stone-100 rounded p-3">
        <div className="w-full aspect-4/4 bg-stone-200 rounded-md" />
        <div className="w-3/4 h-4 bg-stone-200 rounded" />
        <div className="w-1/2 h-3 bg-stone-200 rounded" />
        <div className="w-1/3 h-4 bg-stone-200 rounded" />
      </div>
    ))}
  </div>
);

function SearchQueryListener({ onSearchChange }) {
  const searchParams = useSearchParams();
  const searchVal = searchParams.get("search") || "";
  
  useEffect(() => {
    onSearchChange(searchVal);
  }, [searchVal, onSearchChange]);

  return null;
}

function HomeContent({ initialBanners, initialCategories, initialProducts, initialTestimonials, initialBlogs }) {
  const productsRef = useRef(null);
  const sortMenuRef = useRef(null);

  const [filterSearch, setFilterSearch] = useState("");
  const [sortBy, setSortBy] = useState("featured");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  const filterKey = `${filterSearch}|${sortBy}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const currentPage = pageState.key === filterKey ? pageState.page : 1;
  const setCurrentPage = (page) => setPageState({ key: filterKey, page });
  
  const {
    globalCategories,
    globalProducts,
    categoriesLoading,
    productsLoading,
    fetchGlobalCategories,
    fetchGlobalProducts,
    hydrateCatalog
  } = useCart();

  // Hydrate context from SSR data and only fetch client-side if SSR had no rows
  useEffect(() => {
    hydrateCatalog({
      banners: initialBanners,
      categories: initialCategories,
      products: initialProducts
    });
    const missing = [];
    if (!initialCategories || initialCategories.length === 0) missing.push(fetchGlobalCategories());
    if (!initialProducts || initialProducts.length === 0) missing.push(fetchGlobalProducts());
    if (missing.length > 0) Promise.all(missing);
  }, []);

  const categories = globalCategories.length > 0 
    ? globalCategories 
    : (initialCategories && initialCategories.length > 0 ? initialCategories : CATEGORIES);

  const products = globalProducts.length > 0 
    ? globalProducts 
    : (initialProducts && initialProducts.length > 0 ? initialProducts : PRODUCTS);

  const loading = (categoriesLoading || productsLoading) && 
                  (globalCategories.length === 0 || globalProducts.length === 0) &&
                  (!initialCategories || initialCategories.length === 0) &&
                  (!initialProducts || initialProducts.length === 0);

  // Filter & sort products
  const filteredProducts = useMemo(() => {
    const query = filterSearch.toLowerCase();
    const list = products.filter((product) => {
      if (!query) return true;
      const catArr = Array.isArray(product.category)
        ? product.category
        : product.category
          ? [product.category]
          : [];
      return (
        product.name.toLowerCase().includes(query) ||
        (product.description && product.description.toLowerCase().includes(query)) ||
        catArr.some((c) => String(c).toLowerCase().includes(query))
      );
    });

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    return list;
  }, [products, filterSearch, sortBy]);

  // Pagination configurations
  const productsPerPage = 8;
  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  
  const indexOfLastProduct = currentPage * productsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
    if (productsRef.current) {
      productsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const clearSearchFilter = () => {
    setFilterSearch("");
    window.history.pushState({}, "", "/");
  };

  return (
    <div className="bg-[#FAF8F5] font-sans">
      <Suspense fallback={null}>
        <SearchQueryListener onSearchChange={setFilterSearch} />
      </Suspense>
      {/* 1. Hero Carousel */}
      {!filterSearch && <Carousel initialBanners={initialBanners} />}

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-10 space-y-8 md:space-y-14">
        <h1 className="sr-only">Maaz Oud | Best Arabic Oud & Luxury Premium Attars below Rs.200</h1>
        
        {/* 2. Categories Section */}
        {!filterSearch && (
          <section className="space-y-4 md:space-y-7 mt-1 md:mt-0">
            <div className="text-start md:text-center space-y-1">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#8c6239] block">
                Curated Ranges
              </span>
              <h2 className="text-xl md:text-3xl font-semibold text-[#1E191B] tracking-wide">
                Shop by Category
              </h2>
            </div>

            {loading ? (
              <CategorySkeleton />
            ) : (
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3.5 md:gap-5 lg:gap-6 max-w-4xl md:max-w-5xl mx-auto">
                {categories.map((category) => (
                  <CategoryCard key={category.id} category={category} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3. Products Section */}
        <section ref={productsRef} id="products" className="space-y-7 sm:space-y-9 pt-2 md:pt-8 border-t border-[#E8DFD8]">
          
          {/* Header */}
          <div className="flex flex-row items-center justify-between gap-2 sm:gap-4 pb-1">
            <div className="min-w-0">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#8c6239] block truncate">
                {filterSearch ? "Search Results" : "Signature Creations"}
              </span>
              <h2 className="text-lg sm:text-xl md:text-3xl font-semibold text-[#1E191B] mt-0.5 truncate">
                {filterSearch ? `Matching "${filterSearch}"` : "Our Attar Collection"}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#63585C] mt-0.5">
                Showing {filteredProducts.length} premium creations
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {filterSearch && (
                <button
                  onClick={clearSearchFilter}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#F3ECE7] hover:bg-[#E8DFD8] text-[#8c6239] text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer"
                >
                  <FaTimes size={11} />
                  <span className="hidden sm:inline">Clear Search</span>
                  <span className="sm:hidden">Clear</span>
                </button>
              )}

              <div ref={sortMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSortMenuOpen((prev) => !prev)}
                  aria-label="Sort attars"
                  aria-expanded={sortMenuOpen}
                  className="inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white border border-[#E8DFD8] hover:border-[#8c6239] text-[11px] sm:text-xs font-semibold text-[#1E191B] whitespace-nowrap transition-colors cursor-pointer shadow-2xs"
                >
                  <FaSlidersH size={12} className="text-[#8c6239]" />
                  <span>
                    {sortBy === "price_asc"
                      ? "Price: Low to High"
                      : sortBy === "price_desc"
                        ? "Price: High to Low"
                        : "Featured"}
                  </span>
                  <FaChevronDown
                    size={10}
                    className={`text-[#8C7F84] transition-transform duration-200 ${sortMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {sortMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-[#E8DFD8] shadow-xl py-1.5 z-40 overflow-hidden">
                    {[
                      { value: "featured", label: "Featured" },
                      { value: "price_asc", label: "Price: Low to High" },
                      { value: "price_desc", label: "Price: High to Low" },
                    ].map((opt) => {
                      const active = sortBy === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setSortBy(opt.value);
                            setSortMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            active
                              ? "bg-[#F3ECE7] text-[#8c6239] font-bold"
                              : "text-[#4B4145] hover:bg-[#FAF8F5] font-medium"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <FaCheck size={10} className="text-[#8c6239]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Product Grid / Skeleton */}
          {loading ? (
            <ProductSkeleton />
          ) : currentProducts.length === 0 ? (
            <div className="py-16 text-center space-y-4 rounded-2xl bg-white border border-[#E8DFD8]">
              <p className="text-[#63585C] font-light text-sm">
                No products found matching your criteria. Try clearing filters or searching for something else.
              </p>
              <button
                onClick={clearSearchFilter}
                className="px-6 py-2.5 bg-[#1E191B] text-white hover:bg-[#8c6239] text-xs font-bold uppercase tracking-wider rounded-full transition-all cursor-pointer"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-5 sm:pt-6">
                {currentProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2 pt-8 border-t border-[#E8DFD8]">
                  {/* Prev Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="p-2.5 rounded-full bg-white border border-[#E8DFD8] text-[#4B4145] hover:border-[#8c6239] hover:text-[#8c6239] disabled:opacity-30 transition-all cursor-pointer"
                    aria-label="Previous Page"
                  >
                    <FaChevronLeft size={12} />
                  </button>

                  {/* Page Numbers */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`px-4 py-2 text-xs font-bold rounded-full transition-all cursor-pointer ${
                        currentPage === pageNum
                          ? "bg-[#8c6239] text-white"
                          : "bg-white border border-[#E8DFD8] text-[#4B4145] hover:border-[#8c6239]"
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}

                  {/* Next Button */}
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="p-2.5 rounded-full bg-white border border-[#E8DFD8] text-[#4B4145] hover:border-[#8c6239] hover:text-[#8c6239] disabled:opacity-30 transition-all cursor-pointer"
                    aria-label="Next Page"
                  >
                    <FaChevronRight size={12} />
                  </button>
                </div>
              )}
            </>
          )}
        </section>

      </div>

      {/* New Full-Width Aesthetic Sections */}
      <FeaturesSection />
      <BrandStory />
      <TestimonialSlider testimonials={initialTestimonials} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 md:space-y-16 pb-12">
        {/* Blogs Section */}
        <BlogsSection initialBlogs={initialBlogs} />

        {/* Homepage FAQ Section */}
        <section className="space-y-8 pt-12 border-t border-stone-100">
          <div className="text-center space-y-2">
            <h2 className="text-2xl md:text-3xl font-serif font-bold text-stone-900 tracking-wide">
              Frequently Asked Questions
            </h2>
            <div className="w-16 h-0.5 bg-[#8c6239] mx-auto" />
            <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
              Everything you need to know about our premium attars, shipping, and quality assurance.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                q: "What is an Attar and how is it different from normal perfumes?",
                a: "Attars are highly concentrated perfume oils extracted traditionally from flowers, herbs, and wood (like agarwood or sandalwood). Unlike modern spray perfumes, they are 100% free of alcohol and chemical propellants, making them richer, closer to the skin, and extremely skin-friendly."
              },
              {
                q: "Can I find premium Attar and Oud below Rs.200?",
                a: "Yes! At Maaz Oud, we offer an exceptional range of long-lasting, concentrated attars and budget-friendly oud fragrances starting at just Rs.199. Popular options under Rs.200 include Khas (Vetiver), Aqua Oud, Black Musk, and Indian Oud, offering luxury scents without the heavy price tag."
              },
              {
                q: "What is the best Oud under Rs.200 for daily wear?",
                a: "Our Indian Oud (3ml) is highly recommended as the best budget-friendly oud fragrance. It is crafted with rich agarwood notes, providing a warm, woody presence that lasts all day, all for just Rs.199."
              },
              {
                q: "How long do Maaz Oud attars typically last?",
                a: "Since our attars are concentrated perfume oils without any alcohol dilution, they have exceptional longevity. On the skin, they last between 8 to 12 hours, and on clothing, the scent can linger for multiple days."
              },
              {
                q: "What makes Arabic Oud unique compared to other fragrances?",
                a: "Arabic Oud is famous for its rich, exotic, and deep character. It typically features warm resinous agarwood, spicy notes, and sweet amber or floral elements. At Maaz Oud, we offer premium Arabic Oud-inspired fragrances like Indian Oud and Black Musk, which capture this traditional Middle Eastern essence."
              },
              {
                q: "Are these attars safe for sensitive skin?",
                a: "Yes! All Maaz Oud attars are 100% alcohol-free and formulated with premium, skin-safe ingredients. If you have highly sensitive skin or known botanical allergies, we suggest doing a small patch test on your inner wrist first."
              }
            ].map((faq, idx) => (
              <details key={idx} className="group border border-[#E8DFD8] rounded-2xl overflow-hidden bg-white">
                <summary className="flex justify-between items-center p-4 sm:p-5 cursor-pointer font-semibold text-xs md:text-sm text-[#1E191B] hover:bg-[#FAF8F5] list-none select-none [&::-webkit-details-marker]:hidden">
                  <span>{faq.q}</span>
                  <span className="text-[#8c6239] transition-transform duration-200 group-open:rotate-180">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </summary>
                <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-xs md:text-sm text-[#5C5054] font-light leading-relaxed bg-white">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* FAQ Schema JSON-LD */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              "mainEntity": [
                {
                  "@type": "Question",
                  "name": "What is an Attar and how is it different from normal perfumes?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Attars are highly concentrated perfume oils extracted traditionally from flowers, herbs, and wood (like agarwood or sandalwood). Unlike modern spray perfumes, they are 100% free of alcohol and chemical propellants, making them richer, closer to the skin, and extremely skin-friendly."
                  }
                },
                {
                  "@type": "Question",
                  "name": "Can I find premium Attar and Oud below Rs.200?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Yes! At Maaz Oud, we offer an exceptional range of long-lasting, concentrated attars and budget-friendly oud fragrances starting at just Rs.199. Popular options under Rs.200 include Khas (Vetiver), Aqua Oud, Black Musk, and Indian Oud, offering luxury scents without the heavy price tag."
                  }
                },
                {
                  "@type": "Question",
                  "name": "What is the best Oud under Rs.200 for daily wear?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Our Indian Oud (3ml) is highly recommended as the best budget-friendly oud fragrance. It is crafted with rich agarwood notes, providing a warm, woody presence that lasts all day, all for just Rs.199."
                  }
                },
                {
                  "@type": "Question",
                  "name": "How long do Maaz Oud attars typically last?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Since our attars are concentrated perfume oils without any alcohol dilution, they have exceptional longevity. On the skin, they last between 8 to 12 hours, and on clothing, the scent can linger for multiple days."
                  }
                },
                {
                  "@type": "Question",
                  "name": "What makes Arabic Oud unique compared to other fragrances?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Arabic Oud is famous for its rich, exotic, and deep character. It typically features warm resinous agarwood, spicy notes, and sweet amber or floral elements. At Maaz Oud, we offer premium Arabic Oud-inspired fragrances like Indian Oud and Black Musk, which capture this traditional Middle Eastern essence."
                  }
                },
                {
                  "@type": "Question",
                  "name": "Are these attars safe for sensitive skin?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Yes! All Maaz Oud attars are 100% alcohol-free and formulated with premium, skin-safe ingredients. If you have highly sensitive skin or known botanical allergies, we suggest doing a small patch test on your inner wrist first."
                  }
                }
              ]
            })
          }}
        />

      </div>
    </div>
  );
}

export default function HomeClient({ initialBanners, initialCategories, initialProducts, initialTestimonials, initialBlogs }) {
  return (
    <HomeContent 
      initialBanners={initialBanners} 
      initialCategories={initialCategories} 
      initialProducts={initialProducts} 
      initialTestimonials={initialTestimonials}
      initialBlogs={initialBlogs}
    />
  );
}
