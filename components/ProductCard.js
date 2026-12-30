"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "../context/CartContext";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { getImageAlt, getOptimizedImageUrl } from "../utils/imageHelper";
import { isProductFullyOutOfStock, isSizeOutOfStock, isComboProduct, getComboBaseSize } from "../utils/productHelper";
export default function ProductCard({ product }) {
  const { cart, addToCart } = useCart();
  const size = product.size || "3ml";
  const isAdded = cart.some(item => item.cartItemId === `${product.id}-${size}`);

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState([0]);

  const markSlideLoaded = (idx) => {
    setLoadedSlides((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  // Stock evaluation
  const isFullyOutOfStock = isProductFullyOutOfStock(product);
  const isDefaultSizeOutOfStock = isSizeOutOfStock(product, size);

  // Parse gallery images (fallback to single product.image)
  const gallery = (product.images && product.images.length > 0) ? product.images : [product.image];

  const handlePrevImg = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveImgIndex((prev) => {
      const next = prev === 0 ? gallery.length - 1 : prev - 1;
      markSlideLoaded(next);
      return next;
    });
  };

  const handleNextImg = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveImgIndex((prev) => {
      const next = prev === gallery.length - 1 ? 0 : prev + 1;
      markSlideLoaded(next);
      return next;
    });
  };

  return (
    <div className="group relative flex flex-col bg-white border border-[#E8DFD8] hover:border-[#C89D7C] rounded-2xl overflow-visible hover:shadow-[0_14px_34px_-16px_rgba(140,98,57,0.28)] transition-all duration-300 h-full font-sans">

      {product.inspired_by?.trim() && (
        <span
          className="absolute -top-5 -right-12.5 md:-right-17.25 z-30 h-24 w-35 md:w-47.5 rotate-45 pointer-events-none"
          title={`Inspired by ${product.inspired_by.trim()}`}
        >
          <Image
            src="/images/inspired-by-ribbon.png"
            alt=""
            fill
            sizes="190px"
            className="object-contain"
          />
          <span className="absolute inset-0 flex items-center justify-center px-[18%] -mt-1 -rotate-7 text-center text-[7px] md:text-[9px] font-bold uppercase leading-tight tracking-wide text-white flex-col">
            <span className="max-w-full truncate">Inspired by </span>
            <span>{product.inspired_by.trim()}</span>
          </span>
        </span>
      )}

      {/* Product Image & Gallery Slider */}
      <Link href={`/product/${product.slug || product.id}`} className="relative aspect-square w-full overflow-hidden rounded-t-2xl block group/img bg-[#F3ECE7] border-b border-[#E8DFD8]">
        {/* Out of stock badge on top left */}
        {isFullyOutOfStock ? (
          <span className="absolute top-2.5 left-2.5 bg-[#1E191B] text-white text-[9px] sm:text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full shadow-xs z-20">
            OUT OF STOCK
          </span>
        ) : isDefaultSizeOutOfStock ? (
          <span className="absolute top-2.5 left-2.5 bg-amber-800 text-white text-[9px] sm:text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full shadow-xs z-20">
            {size.toUpperCase()} OUT OF STOCK
          </span>
        ) : null}

        {/* Sliding Track */}
        <div 
          className="flex w-full h-full transition-transform duration-500 ease-out" 
          style={{ transform: `translateX(-${activeImgIndex * 100}%)` }}
        >
          {gallery.map((img, idx) => (
            <div key={idx} className="w-full h-full shrink-0 relative">
              {(idx === 0 || loadedSlides.includes(idx)) && (
                <Image
                  src={getOptimizedImageUrl(img)}
                  alt={getImageAlt(img, `${product.name} image ${idx + 1}`)}
                  fill
                  quality={60}
                  sizes="(max-width: 640px) 160px, 320px"
                  className={`object-cover w-full h-full ${isFullyOutOfStock ? "opacity-75 grayscale-[20%]" : ""}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Soft overlay */}
        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none" />

        {/* Card Gallery Nav Buttons */}
        {gallery.length > 1 && (
          <>
            <button
              onClick={handlePrevImg}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/95 border border-stone-200 flex items-center justify-center text-stone-700 hover:bg-[#8c6239] hover:text-white transition-all shadow-sm opacity-0 group-hover/img:opacity-100 cursor-pointer z-10 text-xs font-bold font-mono"
              aria-label="Previous Image"
            >
              <IoIosArrowBack />
            </button>
            <button
              onClick={handleNextImg}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/95 border border-stone-200 flex items-center justify-center text-stone-700 hover:bg-[#8c6239] hover:text-white transition-all shadow-sm opacity-0 group-hover/img:opacity-100 cursor-pointer z-10 text-xs font-bold font-mono"
              aria-label="Next Image"
            >
              <IoIosArrowForward />
            </button>
          </>
        )}

        {/* Tiny Dot Indicators */}
        {gallery.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1 z-10 opacity-0 group-hover/img:opacity-100 transition-opacity">
            {gallery.map((_, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 rounded-full transition-all ${activeImgIndex === idx ? "bg-[#8c6239] w-3" : "bg-white/80"
                  }`}
              />
            ))}
          </div>
        )}

        {/* Video Available Badge */}
        {/* {product.video_url && (
          <span className="absolute bottom-3 left-3 bg-black/75 backdrop-blur-xs text-white text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded shadow-sm z-10 flex items-center gap-1 border border-white/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            Video
          </span>
        )} */}

        {/* Discount Badge */}
        {product.discount > 0 && (
          <span className="absolute bottom-2.5 right-2.5 bg-[#8c6239] text-white text-[9px] sm:text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full shadow-xs z-10">
            -{product.discount}%
          </span>
        )}
      </Link>

      {/* Product Details */}
      <div className="p-3.5 sm:p-4 flex flex-col grow justify-between">
        <div>
          {/* Category + Size row */}
          <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] text-[#7D6E73] uppercase tracking-[0.14em] font-semibold mb-1">
            <span className="truncate">
              {Array.isArray(product.category)
                ? product.category.map(c => c.replace("-", " ")).join(", ")
                : (product.category ? product.category.replace("-", " ") : "Attar")}
            </span>
            <span className="shrink-0 text-[#8c6239]">
              {isComboProduct(product) && getComboBaseSize(product, "")
                ? `${product.size || "Combo"} · ${getComboBaseSize(product, "")}`
                : product.size}
            </span>
          </div>

          {/* Product Name with Line Clamp */}
          <Link href={`/product/${product.slug || product.id}`}>
            <h3 className="text-sm sm:text-base font-semibold text-[#1E191B] group-hover:text-[#8c6239] transition-colors line-clamp-1 leading-snug">
              {product.name}
            </h3>
          </Link>

          {/* Pricing */}
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-base font-bold text-[#1E191B]">
              Rs. {product.price}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-xs text-[#8C7F84] line-through">
                Rs. {product.originalPrice}
              </span>
            )}
          </div>
        </div>

        {/* Quick Add Button or Out of Stock indicator */}
        <div className="mt-3 pt-1">
          {isFullyOutOfStock ? (
            <button
              disabled
              className="w-full py-2.5 text-[11px] font-bold uppercase tracking-widest rounded-full bg-[#EFE8E2] text-[#8C7F84] cursor-not-allowed select-none"
            >
              Out of Stock
            </button>
          ) : isDefaultSizeOutOfStock ? (
            <Link
              href={`/product/${product.slug || product.id}`}
              className="w-full block text-center py-2.5 text-[11px] font-bold uppercase tracking-widest rounded-full bg-[#8c6239] hover:bg-[#6f4c2b] text-white transition-all cursor-pointer"
            >
              View Other Sizes
            </Link>
          ) : (
            <button
              onClick={() => addToCart(product, 1)}
              className={`w-full py-2.5 text-[11px] font-bold uppercase tracking-widest rounded-full transition-all cursor-pointer ${isAdded
                  ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                  : "bg-[#1E191B] hover:bg-[#8c6239] text-white"
                }`}
            >
              {isAdded ? "Added to Cart ✓" : "Add to Cart"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
