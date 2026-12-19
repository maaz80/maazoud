export const getImageAlt = (url, fallback = "Maaz Oud Fragrance") => {
  if (!url) return fallback;
  try {
    const parts = url.split("/");
    const lastPart = parts[parts.length - 1];
    
    // Handle query params if any (e.g. ?width=300)
    const cleanLastPart = lastPart.split("?")[0];
    
    const dotIndex = cleanLastPart.lastIndexOf(".");
    const filename = dotIndex !== -1 ? cleanLastPart.substring(0, dotIndex) : cleanLastPart;
    
    // Decode percent encoded characters and replace hyphens/underscores with spaces
    const cleanName = decodeURIComponent(filename)
      .replace(/[-_]+/g, " ")
      .trim();

    return cleanName || fallback;
  } catch (e) {
    return fallback;
  }
};

export const getOptimizedImageUrl = (url, width) => {
  if (!url || typeof url !== 'string') return url;

  // Normalize any Supabase render transform URL back to the canonical public object URL
  // so Next.js /_next/image caches a single upstream fetch at the edge (minimumCacheTTL).
  if (url.includes("supabase.co/storage/v1/render/image/public/")) {
    return url.replace("/storage/v1/render/image/public/", "/storage/v1/object/public/").split("?")[0];
  }

  if (url.includes("supabase.co/storage/v1/object/public/")) {
    return url;
  }

  // For local images, if width is 200 or less, we can return the mobile version
  if (url.startsWith("/images/") && (url.endsWith(".webp") || url.endsWith(".jpg") || url.endsWith(".png") || url.endsWith(".jpeg"))) {
    if (width && width <= 200 && !url.includes("_mobile")) {
      const dotIndex = url.lastIndexOf(".");
      const base = url.substring(0, dotIndex);
      const ext = url.substring(dotIndex);
      return `${base}_mobile${ext}`;
    }
  }

  return url;
};

export const getImageSrcSet = (url) => {
  if (!url || typeof url !== 'string') return undefined;

  if (url.includes("supabase.co/storage/v1/")) {
    return undefined;
  }

  // Local images under /images/ (Map to 160w and 320w for mobile-version, and 640w for standard version)
  if (url.startsWith("/images/") && (url.endsWith(".webp") || url.endsWith(".jpg") || url.endsWith(".png") || url.endsWith(".jpeg"))) {
    if (url.includes("_mobile")) {
      return undefined;
    }
    const dotIndex = url.lastIndexOf(".");
    const base = url.substring(0, dotIndex);
    const ext = url.substring(dotIndex);
    return `${base}_mobile${ext} 160w, ${base}_mobile${ext} 320w, ${url} 640w`;
  }

  return undefined;
};

export const getBannerSrcSet = (url) => {
  if (!url || typeof url !== 'string') return undefined;

  if (url.includes("supabase.co/storage/v1/")) {
    return undefined;
  }

  // Local banners under /images/
  if (url.startsWith("/images/") && (url.endsWith(".webp") || url.endsWith(".jpg") || url.endsWith(".png") || url.endsWith(".jpeg"))) {
    if (url.includes("_mobile")) {
      return undefined;
    }
    const dotIndex = url.lastIndexOf(".");
    const base = url.substring(0, dotIndex);
    const ext = url.substring(dotIndex);
    return `${base}_mobile${ext} 600w, ${url} 900w, ${url} 1200w`;
  }

  return undefined;
};

/**
 * Legacy passthrough kept for import compatibility; components should omit the
 * custom loader prop so Next.js /_next/image caches images at the Vercel edge.
 */
export const supabaseLoader = ({ src }) => src;

