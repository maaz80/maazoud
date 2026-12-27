"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { FaPhoneAlt, FaEnvelope, FaMapMarkerAlt, FaInstagram, FaWhatsapp, FaYoutube } from "react-icons/fa";
import { supabase } from "../utils/supabase";
import { CATEGORIES } from "../utils/mockData";

export default function Footer() {
  const [categories, setCategories] = useState(CATEGORIES);

  useEffect(() => {
    const fetchFooterCategories = async () => {
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("id, name, slug");
        if (error) throw error;
        if (data && data.length > 0) {
          setCategories(data);
        } else {
          setCategories(CATEGORIES);
        }
      } catch (err) {
        console.error("Error loading footer categories:", err.message);
        setCategories(CATEGORIES);
      }
    };
    fetchFooterCategories();
  }, []);

  return (
    <footer className="bg-[#1E191B] border-t border-[#342B2E] text-[#FAF8F5] mt-8 sm:mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Column 1: Brand Info */}
          <div className="space-y-4">
            <Image 
              src="/maazoud-logo-no-bg.webp" 
              alt="Maaz Oud Logo" 
              width={56}
              height={56}
              quality={60}
              className="h-14 w-14 object-contain"
            />
            <p className="text-xs text-[#C7BDBF] max-w-xs leading-relaxed">
              Crafting premium and alcohol-free attars for perfume connoisseurs. Experience long-lasting fragrances compiled to perfection.
            </p>
            <div className="flex space-x-3 pt-1">
              <a href="https://www.instagram.com/maazoud.in/" aria-label="Instagram" className="p-2.5 bg-[#2A2326] rounded-full border border-[#3B3235] text-[#DFD7D9] hover:text-[#C89D7C] hover:border-[#C89D7C] transition-all">
                <FaInstagram size={15} />
              </a>
              <a href="https://wa.me/919616584237" aria-label="WhatsApp" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-[#2A2326] rounded-full border border-[#3B3235] text-[#DFD7D9] hover:text-emerald-400 hover:border-emerald-400 transition-all" title="WhatsApp Support">
                <FaWhatsapp size={15} />
              </a>
              <a href="https://www.youtube.com/@maazoud" aria-label="YouTube" className="p-2.5 bg-[#2A2326] rounded-full border border-[#3B3235] text-[#DFD7D9] hover:text-[#C89D7C] hover:border-[#C89D7C] transition-all">
                <FaYoutube size={15} />
              </a>
            </div>
          </div>

          {/* Column 2: Dynamic Shop Collections */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#C89D7C] mb-4">Shop Collections</h3>
            <ul className="space-y-2 text-xs text-[#DFD7D9]">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link href={`/category/${cat.slug}`} className="hover:text-white transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>

            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#C89D7C] mt-6 mb-3">Popular Attars</h3>
            <ul className="space-y-2 text-xs text-[#DFD7D9]">
              <li>
                <Link href="/product/fruit-bliss" className="hover:text-white transition-colors">
                  Fruit Bliss
                </Link>
              </li>
              <li>
                <Link href="/product/oud-roses" className="hover:text-white transition-colors">
                  Oud Roses
                </Link>
              </li>
              <li>
                <Link href="/product/melon-oud" className="hover:text-white transition-colors">
                  Melon Oud
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care SEO Pages */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#C89D7C] mb-4">Customer Services</h3>
            <ul className="space-y-2 text-xs text-[#DFD7D9]">
              <li>
                <Link href="/about-us" className="hover:text-white transition-colors">About Us</Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="hover:text-white transition-colors">Shipping & Returns</Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer Policy</Link>
              </li>
              <li>
                <Link href="/contact-us" className="hover:text-white transition-colors">Contact Us</Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact details */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#C89D7C] mb-4">Contact Info</h3>
            <ul className="space-y-3 text-xs text-[#DFD7D9]">
              <li className="flex items-start gap-2">
                <FaMapMarkerAlt className="text-[#C89D7C] mt-0.5 shrink-0" size={13} />
                <span className="text-[#C7BDBF] leading-relaxed">
                  Sabzi Mandi, Station Road, Jaunpur, Uttar Pradesh - 222001
                </span>
              </li>
              <li className="flex items-center gap-2">
                <FaPhoneAlt className="text-[#C89D7C] shrink-0" size={13} />
                <a href="tel:+919616584237" className="hover:text-white transition-colors font-mono">
                  +91 96165 84237
                </a>
              </li>
              <li className="flex items-center gap-2">
                <FaEnvelope className="text-[#C89D7C] shrink-0" size={13} />
                <a href="mailto:maazoudofficial@gmail.com" className="hover:text-white transition-colors">
                  maazoudofficial@gmail.com
                </a>
              </li>
            </ul>
          </div>

        </div>

        <div className="mt-10 pt-6 border-t border-[#342B2E] text-center">
          <p className="text-[11px] text-[#A89C9F]">
            &copy; {new Date().getFullYear()} Maaz Oud. All rights reserved. Created with absolute purity.
          </p>
        </div>
      </div>
    </footer>
  );
}
