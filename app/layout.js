import { Poppins } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { CartProvider } from "../context/CartContext";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CartDrawer from "../components/CartDrawer";
import OrdersModal from "../components/OrdersModal";
import LoginModal from "../components/LoginModal";
import ScrollToTop from "../components/ScrollToTop";
import Analytics from "../components/Analytics";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata = {
  metadataBase: new URL("https://www.maazoud.in"),
  applicationName: "Maaz Oud",
  title: {
    default: "Maaz Oud | Best Oud Attar & Premium Perfume Oils in India",
    template: "%s | Maaz Oud"
  },
  description: "Buy premium oud attar online at Maaz Oud. Discover the best long-lasting attar for men & women in India, including high-quality Arabic Oud and best pocket attars below Rs.200. Explore premium, alcohol-free perfume oils, traditional ittar, premium khas, mitti attar, and luxury oud fragrances.",
  keywords: [
    "maaz oud",
    "best oud attar in india",
    "buy premium oud attar online",
    "premium oud perfume oil price",
    "long lasting attar for men",
    "alcohol-free perfume oil india",
    "premium ittar online",
    "ruh khus attar",
    "khas attar",
    "mitti attar",
    "black musk attar",
    "kasturi musk",
    "organic oud perfumes",
    "non-alcoholic fragrances",
    "premium perfume oil",
    "khushbu",
    "oud fragrance online",
    "attar below rs 200",
    "attar under 200",
    "oud below rs 200",
    "best oud under rs 200",
    "best oud",
    "arabic oud"
  ],
  openGraph: {
    title: "Maaz Oud | Best Oud Attar & Premium Perfume Oils in India",
    description: "Buy premium oud attar online at Maaz Oud. Discover the best long-lasting attar for men & women in India, including high-quality Arabic Oud and best pocket attars below Rs.200. Explore premium, alcohol-free perfume oils, traditional ittar, premium khas, mitti attar, and luxury oud fragrances.",
    url: "https://www.maazoud.in",
    siteName: "Maaz Oud",
    images: [
      {
        url: "/maazoud-logo.webp",
        width: 1200,
        height: 630,
        alt: "Maaz Oud Luxury Perfumes"
      }
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maaz Oud | Best Oud Attar & Premium Perfume Oils in India",
    description: "Buy premium oud attar online at Maaz Oud. Discover the best long-lasting attar for men & women in India, including high-quality Arabic Oud and best pocket attars below Rs.200. Explore premium, alcohol-free perfume oils, traditional ittar, premium khas, mitti attar, and luxury oud fragrances.",
    images: ["/maazoud-logo.webp"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest',
  other: {
    'msapplication-TileColor': '#1c1917',
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} h-full antialiased`}
    >
      <head>
        {/* Google Site Name Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "@id": "https://www.maazoud.in/#website",
              "name": "Maaz Oud",
              "alternateName": ["MaazOud", "maazoud.in", "www.maazoud.in"],
              "url": "https://www.maazoud.in/"
            })
          }}
        />
        {/* Organization Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "name": "Maaz Oud",
              "url": "https://www.maazoud.in/",
              "logo": "https://www.maazoud.in/maazoud-logo.webp",
              "description": "Experience the ultimate luxury of premium Cambodian Oud, Indian Agarwood, non-alcoholic botanical attars, and luxury fragrances.",
              "telephone": "+919616584237",
              "address": {
                "@type": "PostalAddress",
                "addressLocality": "Jaunpur",
                "addressRegion": "Uttar Pradesh",
                "addressCountry": "IN"
              }
            })
          }}
        />
        <link rel="preconnect" href="https://fdfvzzqiyyhxowftegpl.supabase.co" crossOrigin="anonymous" />
      </head>
      <body className={`${poppins.className} min-h-full flex flex-col bg-[#FAF8F5] text-[#1E191B] overflow-x-hidden`}>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-K26ZMVH9"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <CartProvider>
          <Analytics />
          <ScrollToTop />
          <Navbar />
          <main className="grow overflow-x-hidden">{children}</main>
          <Footer />
          <CartDrawer />
          <OrdersModal />
          <LoginModal />
        </CartProvider>
      </body>
    </html>
  );
}

