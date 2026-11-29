"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { FaPlay, FaPause, FaVolumeMute, FaVolumeUp, FaTimes } from "react-icons/fa";
import { getImageAlt, supabaseLoader } from "../utils/imageHelper";

/**
 * Parses video URL to determine provider (Direct MP4, Instagram Reel, YouTube Shorts)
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
      embedUrl: `https://www.youtube.com/embed/${ytShortMatch[1]}?autoplay=1&loop=1&playsinline=1&rel=0`
    };
  }
  const ytWatchMatch = cleanUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/i);
  if (ytWatchMatch) {
    return {
      type: "youtube",
      id: ytWatchMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytWatchMatch[1]}?autoplay=1&playsinline=1&rel=0`
    };
  }

  // 3. Direct video file (MP4, WebM, MOV, Supabase CDN, etc.)
  return {
    type: "direct",
    url: cleanUrl
  };
}

/**
 * Vertical Video Modal & Player Component
 */
export default function VerticalVideoPlayer({
  isOpen,
  onClose,
  videoUrl,
  thumbnailUrl,
  productName = "Product Packaging Video",
  category = "Crafting & Packaging"
}) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const videoRef = useRef(null);
  const playIconTimerRef = useRef(null);

  const parsed = parseVideoSource(videoUrl);

  // Close on Escape key press & body lock
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Reset video state when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsPlaying(true);
      setIsMuted(true);
      setProgress(0);
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      if (videoRef.current) {
        videoRef.current.pause();
      }
    }
  }, [isOpen]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }

    setShowPlayIcon(true);
    if (playIconTimerRef.current) clearTimeout(playIconTimerRef.current);
    playIconTimerRef.current = setTimeout(() => setShowPlayIcon(false), 700);
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !videoRef.current.duration) return;
    const currentProgress = (videoRef.current.currentTime / videoRef.current.duration) * 100;
    setProgress(currentProgress);
  };

  if (!isOpen || !parsed) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md transition-opacity duration-300"
      onClick={onClose}
    >
      {/* Centered Vertical 9:16 Player Container */}
      <div
        className="relative w-full max-w-[360px] aspect-[9/16] max-h-[88vh] bg-stone-950 rounded-2xl overflow-hidden shadow-2xl border border-stone-800 flex flex-col justify-between select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar Overlay */}
        <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between p-3.5 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-auto">
          <div className="flex flex-col pr-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">
              {category}
            </span>
            <span className="text-xs font-semibold text-white truncate max-w-[220px]">
              {productName}
            </span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-sm transition-all border border-white/20 cursor-pointer shrink-0"
            aria-label="Close video"
          >
            <FaTimes size={13} />
          </button>
        </div>

        {/* Video Player Area */}
        <div className="relative w-full h-full flex items-center justify-center bg-black">
          {parsed.type === "direct" ? (
            <div 
              className="relative w-full h-full cursor-pointer flex items-center justify-center"
              onClick={togglePlay}
            >
              <video
                ref={videoRef}
                src={parsed.url}
                poster={thumbnailUrl || undefined}
                className="w-full h-full object-cover"
                playsInline
                autoPlay
                muted={isMuted}
                loop
                onTimeUpdate={handleTimeUpdate}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
              />

              {/* Animated Play/Pause Feedback Icon */}
              {showPlayIcon && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-14 h-14 rounded-full bg-black/70 text-white flex items-center justify-center backdrop-blur-sm animate-scale">
                    {isPlaying ? <FaPlay size={22} className="ml-1 text-white" /> : <FaPause size={22} className="text-white" />}
                  </div>
                </div>
              )}

              {/* Sound Toggle Button (Bottom Right) */}
              <button
                type="button"
                onClick={toggleMute}
                className="absolute bottom-4 right-3 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border border-white/20 shadow-lg cursor-pointer transition-all"
              >
                {isMuted ? (
                  <>
                    <FaVolumeMute size={12} className="text-amber-400" />
                    <span>Unmute</span>
                  </>
                ) : (
                  <>
                    <FaVolumeUp size={12} className="text-emerald-400" />
                    <span>Sound On</span>
                  </>
                )}
              </button>

              {/* Tap to Unmute Overlay Prompt (if initially muted) */}
              {isMuted && (
                <div 
                  onClick={toggleMute}
                  className="absolute bottom-4 left-3 z-30 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-stone-300 text-[9px] font-semibold tracking-wide border border-white/10"
                >
                  <span>🔊 Tap for sound</span>
                </div>
              )}

              {/* Slim Progress Bar at bottom */}
              <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-20">
                <div 
                  className="h-full bg-[#8c6239] transition-all duration-100 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : parsed.type === "instagram" ? (
            <div className="w-full h-full overflow-hidden bg-black flex items-center justify-center">
              <iframe
                src={parsed.embedUrl}
                className="w-full h-full border-0 rounded-2xl"
                allowFullScreen
                scrolling="no"
                allow="autoplay; encrypted-media"
                title={`${productName} Instagram Reel`}
              />
            </div>
          ) : parsed.type === "youtube" ? (
            <div className="w-full h-full overflow-hidden bg-black flex items-center justify-center">
              <iframe
                src={parsed.embedUrl}
                className="w-full h-full border-0 rounded-2xl"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                title={`${productName} Video`}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Vertical Video Preview Card (Clickable Thumbnail for product page)
 */
export function VerticalVideoCard({
  videoUrl,
  thumbnailUrl,
  productName,
  onPlayClick
}) {
  if (!videoUrl) return null;

  return (
    <div
      onClick={onPlayClick}
      className="group relative w-full aspect-[9/16] max-w-[260px] mx-auto rounded-xl overflow-hidden bg-stone-900 border border-stone-200 shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer select-none"
    >
      {/* Background Poster Thumbnail */}
      {thumbnailUrl ? (
        <Image
          loader={supabaseLoader}
          src={thumbnailUrl}
          alt={`${productName} packaging video thumbnail`}
          fill
          sizes="260px"
          className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-stone-900 to-stone-950 p-4 text-center">
          <span className="text-3xl mb-2">🎬</span>
          <span className="text-xs font-bold text-white uppercase tracking-wider">Packaging Video</span>
          <span className="text-[10px] text-stone-400 mt-1">Watch crafting process</span>
        </div>
      )}

      {/* Luxury Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/30 group-hover:from-black/75 transition-colors" />

      {/* Floating Center Play Button */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/95 text-[#8c6239] flex items-center justify-center shadow-xl transform group-hover:scale-110 transition-transform duration-300 border-2 border-[#8c6239]/30">
          <FaPlay size={18} className="ml-1 text-[#8c6239]" />
        </div>
      </div>

      {/* Badge Top Left */}
      <div className="absolute top-2.5 left-2.5">
        <span className="inline-flex items-center gap-1 bg-black/70 backdrop-blur-md text-[#d4af37] text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border border-amber-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Watch Packaging
        </span>
      </div>

      {/* Bottom Text Overlay */}
      <div className="absolute bottom-3 inset-x-3 text-white">
        <div className="text-[11px] font-bold uppercase tracking-wider line-clamp-1">
          {productName}
        </div>
        <div className="text-[9px] text-stone-300 flex items-center gap-1 mt-0.5">
          <span>📱 Vertical 9:16 Video</span>
          <span>•</span>
          <span className="text-amber-400 font-semibold">Tap to play</span>
        </div>
      </div>
    </div>
  );
}
