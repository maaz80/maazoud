"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { FaPlay, FaPause, FaVolumeMute, FaVolumeUp, FaCheckCircle } from "react-icons/fa";
import { supabaseLoader } from "../utils/imageHelper";

/**
 * Parses video URL to determine provider (Direct MP4/WebM, Instagram Reel, YouTube Shorts)
 */
export function parseVideoSource(url) {
  if (!url || typeof url !== "string") return null;
  const cleanUrl = url.trim();

  // 1. Instagram Reel / Post
  const instaMatch = cleanUrl.match(/instagram\.com\/(?:reel|reels|p|tv|share\/reel)\/([A-Za-z0-9_-]+)/i);
  if (instaMatch) {
    return {
      type: "instagram",
      id: instaMatch[1],
      embedUrl: `https://www.instagram.com/reel/${instaMatch[1]}/embed/`
    };
  }

  // 2. YouTube Shorts or Video
  const ytShortMatch = cleanUrl.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]+)/i);
  if (ytShortMatch) {
    return {
      type: "youtube",
      id: ytShortMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytShortMatch[1]}?autoplay=1&mute=1&loop=1&playsinline=1&controls=0&rel=0`
    };
  }
  const ytWatchMatch = cleanUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/i);
  if (ytWatchMatch) {
    return {
      type: "youtube",
      id: ytWatchMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytWatchMatch[1]}?autoplay=1&mute=1&playsinline=1&controls=0&rel=0`
    };
  }

  // 3. Direct video file (MP4, WebM, MOV, Supabase Storage, CDN, etc.)
  return {
    type: "direct",
    url: cleanUrl
  };
}

/**
 * Inline Packaging Video Section with native scroll autoplay (IntersectionObserver)
 * Displayed directly below the FAQ section on both Desktop and Mobile.
 */
export default function InlinePackagingVideo({
  videoUrl,
  thumbnailUrl,
  productName = "Product"
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const playIconTimerRef = useRef(null);

  const parsed = parseVideoSource(videoUrl);

  // Native IntersectionObserver: Autoplay when in view, pause when scrolled away
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          if (videoRef.current) {
            videoRef.current.play().then(() => {
              setIsPlaying(true);
            }).catch(() => {
              setIsPlaying(false);
            });
          }
        } else {
          setIsInView(false);
          if (videoRef.current) {
            videoRef.current.pause();
            setIsPlaying(false);
          }
        }
      },
      {
        threshold: 0.35, // Trigger when 35% of the video card is visible
      }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(() => {});
    }

    setShowPlayIcon(true);
    if (playIconTimerRef.current) clearTimeout(playIconTimerRef.current);
    playIconTimerRef.current = setTimeout(() => setShowPlayIcon(false), 700);
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !videoRef.current.duration) return;
    const currentProgress = (videoRef.current.currentTime / videoRef.current.duration) * 100;
    setProgress(currentProgress);
  };

  if (!videoUrl || !parsed) return null;

  return (
    <div
      id="packaging-section"
      className="border-t border-stone-200 pt-8 mt-8 space-y-4 text-left"
    >
      {/* Header */}
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#8c6239] uppercase tracking-widest bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/60 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#8c6239] animate-pulse" />
          Authentic Process
        </div>
        <h3 className="text-lg md:text-xl font-serif font-bold text-stone-900 tracking-tight">
          Packaging &amp; Making Process
        </h3>
        <p className="text-xs text-stone-500 font-light leading-relaxed">
          Watch how every bottle of <span className="font-medium text-stone-800">{productName}</span> is hand-poured, inspected, and packed for safe transit.
        </p>
      </div>

      {/* Video Reel Player (Aligned Left) */}
      <div className="flex justify-start pt-1">
        <div
          ref={containerRef}
          className="group relative w-full max-w-[280px] sm:max-w-[300px] aspect-[9/16] rounded-2xl overflow-hidden bg-stone-950 border border-stone-800/80 shadow-xl transition-all select-none ring-1 ring-black/10"
        >
          {parsed.type === "direct" ? (
            <div 
              className="relative w-full h-full cursor-pointer flex items-center justify-center bg-black"
              onClick={togglePlay}
            >
              <video
                ref={videoRef}
                src={parsed.url}
                poster={thumbnailUrl || undefined}
                className="w-full h-full object-cover"
                playsInline
                webkit-playsinline="true"
                loop
                muted={isMuted}
                preload="metadata"
                onTimeUpdate={handleTimeUpdate}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
              />

              {/* Subtle Luxury Gradient Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

              {/* Top Badge: Packaging Reel */}
              <div className="absolute top-3 left-3 z-20 pointer-events-none">
                <span className="inline-flex items-center gap-1 bg-black/60 backdrop-blur-md text-[#d4af37] text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border border-amber-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Packaging Reel
                </span>
              </div>

              {/* Sound Toggle Button (Top Right) */}
              <button
                type="button"
                onClick={toggleMute}
                className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white text-[10px] font-medium tracking-wide backdrop-blur-md border border-white/20 shadow-md cursor-pointer transition-all"
                aria-label={isMuted ? "Unmute video" : "Mute video"}
              >
                {isMuted ? (
                  <>
                    <FaVolumeMute size={11} className="text-amber-400" />
                    <span>Sound Off</span>
                  </>
                ) : (
                  <>
                    <FaVolumeUp size={11} className="text-emerald-400" />
                    <span>Sound On</span>
                  </>
                )}
              </button>

              {/* Animated Play/Pause Feedback Icon */}
              {showPlayIcon && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                  <div className="w-14 h-14 rounded-full bg-black/75 text-white flex items-center justify-center backdrop-blur-md shadow-2xl">
                    {isPlaying ? <FaPlay size={20} className="ml-0.5 text-white" /> : <FaPause size={20} className="text-white" />}
                  </div>
                </div>
              )}

              {/* Persistent Center Play Button when paused */}
              {!isPlaying && !showPlayIcon && (
                <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                  <div className="w-12 h-12 rounded-full bg-white/90 text-[#8c6239] flex items-center justify-center shadow-xl border border-[#8c6239]/20 transform group-hover:scale-110 transition-transform">
                    <FaPlay size={16} className="ml-0.5 text-[#8c6239]" />
                  </div>
                </div>
              )}

              {/* Bottom Overlay Label */}
              <div className="absolute bottom-3 inset-x-3 z-20 pointer-events-none text-white">
                <div className="text-[11px] font-bold uppercase tracking-wider line-clamp-1 drop-shadow-sm">
                  {productName}
                </div>
                <div className="text-[9px] text-stone-300 flex items-center gap-1 mt-0.5">
                  <span>Authentic Making &amp; Packaging</span>
                  <span>•</span>
                  <span className="text-amber-300 font-medium">Auto-playing</span>
                </div>
              </div>

              {/* Progress Bar at bottom */}
              <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-20 pointer-events-none">
                <div 
                  className="h-full bg-gradient-to-r from-amber-500 to-[#8c6239] transition-all duration-100 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : parsed.type === "instagram" ? (
            <div className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center">
              <iframe
                src={parsed.embedUrl}
                className="w-full h-full border-0"
                allowFullScreen
                scrolling="no"
                allow="autoplay; encrypted-media"
                title={`${productName} Instagram Reel`}
              />
            </div>
          ) : (
            <div className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center">
              <iframe
                src={parsed.embedUrl}
                className="w-full h-full border-0"
                allowFullScreen
                scrolling="no"
                allow="autoplay; encrypted-media"
                title={`${productName} YouTube Video`}
              />
            </div>
          )}
        </div>
      </div>

      {/* Craftsmanship Highlights under the video */}
      <div className="space-y-2.5 pt-2 max-w-[340px]">
        <div className="p-3 rounded-xl bg-stone-50/90 border border-stone-200/70 space-y-1">
          <div className="flex items-center gap-1.5 text-[#8c6239]">
            <FaCheckCircle size={12} />
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-stone-900">
              Artisanal Decanting
            </h4>
          </div>
          <p className="text-[10px] text-stone-600 font-light leading-relaxed">
            100% alcohol-free concentrated oil hand-drawn with laboratory precision.
          </p>
        </div>

        <div className="p-3 rounded-xl bg-stone-50/90 border border-stone-200/70 space-y-1">
          <div className="flex items-center gap-1.5 text-[#8c6239]">
            <FaCheckCircle size={12} />
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-stone-900">
              Leak-Proof Velvet Packaging
            </h4>
          </div>
          <p className="text-[10px] text-stone-600 font-light leading-relaxed">
            Double-sealed caps and protective velvet cushioning for 100% safe transit.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Backward compatibility exports
 */
export function VerticalVideoCard({ videoUrl, thumbnailUrl, productName }) {
  if (!videoUrl) return null;
  return (
    <InlinePackagingVideo
      videoUrl={videoUrl}
      thumbnailUrl={thumbnailUrl}
      productName={productName}
    />
  );
}

export function VerticalVideoPlayer() {
  return null;
}
