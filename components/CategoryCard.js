"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { getImageAlt, getOptimizedImageUrl, supabaseLoader } from "../utils/imageHelper";

export default function CategoryCard({ category }) {
  return (
    <Link
      href={`/category/${category.slug || category.id}`}
      className="group block overflow-hidden text-center cursor-pointer"
    >
      {/* Category Image Container */}
      <div className="relative aspect-square w-full bg-stone-100 overflow-hidden rounded sm:rounded-md md:rounded-lg border border-stone-200 transition-all group-hover:border-[#8c6239] group-hover:shadow-md">
        <Image
          loader={supabaseLoader}
          src={category.image}
          alt={getImageAlt(category.image, category.name)}
          width={300}
          height={300}
          sizes="(max-width: 640px) 75px, (max-width: 1024px) 180px, 220px"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {/* Soft elegant overlay */}
        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>


      {/* Category Name below */}
      <h3 className="mt-1 sm:mt-2 md:mt-3 text-[8px] min-[360px]:text-[8.5px] min-[400px]:text-[9.5px] sm:text-xs md:text-sm font-semibold uppercase tracking-tight sm:tracking-normal md:tracking-wider text-stone-900 group-hover:text-[#8c6239] transition-colors leading-[1.15] sm:leading-tight px-0.5">
        {category.name}
      </h3>
    </Link>
  );
}
