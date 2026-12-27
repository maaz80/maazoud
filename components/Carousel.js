"use client";

import React, { useState, useEffect } from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import Link from "next/link";
import Image from "next/image";
import { getImageAlt, getOptimizedImageUrl } from "../utils/imageHelper";
import { useCart } from "../context/CartContext";
import { BANNERS } from "../utils/mockData";

export default function Carousel({ initialBanners = [] }) {
  const { globalBanners, bannersLoading, fetchGlobalBanners, hydrateCatalog } = useCart();
  const [current, setCurrent] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState([0]);

  // Only fetch banners client-side if SSR did not already provide them
  useEffect(() => {
    if (initialBanners && initialBanners.length > 0) {
      hydrateCatalog({ banners: initialBanners });
    } else {
      fetchGlobalBanners();
    }
  }, [initialBanners?.length]);

  const goToSlide = (target) => {
    setCurrent((prev) => {
      const next = typeof target === "function" ? target(prev) : target;
      setLoadedSlides((slides) => (slides.includes(next) ? slides : [...slides, next]));
      return next;
    });
  };

  const banners = globalBanners.length > 0 
    ? globalBanners 
    : (initialBanners.length > 0 ? initialBanners : BANNERS);
  const loading = bannersLoading && globalBanners.length === 0 && initialBanners.length === 0;

  // Auto slide effect
  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      goToSlide((prev) => (prev === banners.length - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [banners]);

  const nextSlide = () => {
    goToSlide((prev) => (prev === banners.length - 1 ? 0 : prev + 1));
  };

  const prevSlide = () => {
    goToSlide((prev) => (prev === 0 ? banners.length - 1 : prev - 1));
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 md:pt-6">
        <div className="w-full h-37.5 md:h-110 bg-[#F3ECE7] flex items-center justify-center animate-pulse rounded-2xl sm:rounded-3xl border border-[#E8DFD8] shadow-xs">
          <span className="text-[10px] uppercase font-bold tracking-widest text-[#8C7F84]">Loading Banners...</span>
        </div>
      </div>
    );
  }

  if (!banners || banners.length === 0) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 md:pt-6">
      <div className="relative w-full h-34.5 md:h-110 bg-[#F3ECE7] overflow-hidden rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-30px_rgba(30,25,27,0.18)] border border-[#E8DFD8] group font-sans">
        
        {/* Slides Wrapper */}
        <div 
          className="flex w-full h-full transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {banners.map((banner, index) => {
            const content = (
              <div className="w-full h-full shrink-0 relative flex items-center cursor-pointer">
                {(index === 0 || index === current || loadedSlides.includes(index)) && (
                  <Image 
                    src={getOptimizedImageUrl(banner.image)} 
                    alt={getImageAlt(banner.image, banner.title || "Banner Image")} 
                    fill
                    quality={75}
                    priority={index === 0}
                    fetchPriority={index === 0 ? "high" : "low"}
                    sizes="(max-width: 1280px) 100vw, 1280px"
                    className="absolute inset-0 w-full h-full object-cover" 
                  />
                )}
              </div>
            );

            return banner.link ? (
              <Link key={banner.id} href={banner.link} className="w-full h-full shrink-0">
                {content}
              </Link>
            ) : (
              <div key={banner.id} className="w-full h-full shrink-0">
                {content}
              </div>
            );
          })}
        </div>

        {/* Navigation Arrows */}
        {banners.length > 1 && (
          <>
            <button 
              onClick={prevSlide}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/70 hover:bg-[#8c6239] hover:text-white rounded-full text-black transition-all shadow-md z-20 opacity-0 group-hover:opacity-100 cursor-pointer"
              aria-label="Previous Slide"
            >
              <FaChevronLeft size={16} />
            </button>
            <button 
              onClick={nextSlide}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/70 hover:bg-[#8c6239] hover:text-white rounded-full text-black transition-all shadow-md z-20 opacity-0 group-hover:opacity-100 cursor-pointer"
              aria-label="Next Slide"
            >
              <FaChevronRight size={16} />
            </button>
          </>
        )}

        {/* Indicators */}
        {banners.length > 1 && (
          <div className="absolute bottom-2 md:bottom-6 left-1/2 -translate-x-1/2 flex space-x-1 z-20">
            {banners.map((_, index) => (
              <button 
                key={index}
                onClick={() => goToSlide(index)}
                className="w-8 h-8 flex items-center justify-center cursor-pointer focus:outline-none"
                aria-label={`Go to slide ${index + 1}`}
              >
                <span 
                  className={`h-2.5 rounded-full transition-all ${
                    current === index 
                      ? "bg-[#8c6239] w-8" 
                      : "bg-white/50 hover:bg-white w-2.5"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
