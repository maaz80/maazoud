import { supabase } from "../../utils/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function escapeXml(unsafe) {
  if (!unsafe) return "";
  return unsafe
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const baseUrl = "https://www.maazoud.in";
  let items = `
    <item>
      <link>${baseUrl}/</link>
      <title>Maaz Oud | Luxury Premium Attars &amp; Organic Oud Perfumes</title>
      <ror:updatePeriod>day</ror:updatePeriod>
      <ror:sortOrder>1</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/about-us</link>
      <title>About Our Heritage | Traditional Attar Distillation</title>
      <ror:updatePeriod>week</ror:updatePeriod>
      <ror:sortOrder>2</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/contact-us</link>
      <title>Contact Us | Customer Support &amp; Gifting Queries</title>
      <ror:updatePeriod>week</ror:updatePeriod>
      <ror:sortOrder>2</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/shipping-policy</link>
      <title>Shipping &amp; Returns Policy | Hassle-Free Delivery</title>
      <ror:updatePeriod>month</ror:updatePeriod>
      <ror:sortOrder>3</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/disclaimer</link>
      <title>Disclaimer &amp; Skin Sensitivity Info</title>
      <ror:updatePeriod>month</ror:updatePeriod>
      <ror:sortOrder>3</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/privacy-policy</link>
      <title>Privacy Policy &amp; Secure Shopping</title>
      <ror:updatePeriod>month</ror:updatePeriod>
      <ror:sortOrder>3</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
    <item>
      <link>${baseUrl}/blog</link>
      <title>Maaz Oud Journal | Perfume Guides &amp; Attar Heritage</title>
      <ror:updatePeriod>day</ror:updatePeriod>
      <ror:sortOrder>2</ror:sortOrder>
      <ror:resourceOf>sitemap</ror:resourceOf>
    </item>
  `;

  try {
    const { data: categories } = await supabase
      .from("categories")
      .select("name, slug");
    if (categories) {
      categories.forEach((c) => {
        if (!c.slug) return;
        items += `
          <item>
            <link>${baseUrl}/category/${escapeXml(c.slug)}</link>
            <title>${escapeXml(c.name || c.slug)} Attars Collection</title>
            <ror:updatePeriod>week</ror:updatePeriod>
            <ror:sortOrder>3</ror:sortOrder>
            <ror:resourceOf>sitemap</ror:resourceOf>
          </item>
        `;
      });
    }

    const { data: products } = await supabase
      .from("products")
      .select("name, id")
      .order("created_at", { ascending: false });
    if (products) {
      products.forEach((p) => {
        if (!p.id) return;
        items += `
          <item>
            <link>${baseUrl}/product/${escapeXml(p.id)}</link>
            <title>${escapeXml(p.name || p.id)} Attar | Premium Fragrance</title>
            <ror:updatePeriod>day</ror:updatePeriod>
            <ror:sortOrder>2</ror:sortOrder>
            <ror:resourceOf>sitemap</ror:resourceOf>
          </item>
        `;
      });
    }

    const { data: blogs } = await supabase
      .from("blogs")
      .select("title, slug");
    if (blogs) {
      blogs.forEach((b) => {
        if (!b.slug) return;
        items += `
          <item>
            <link>${baseUrl}/blog/${escapeXml(b.slug)}</link>
            <title>${escapeXml(b.title || b.slug)} | Maaz Oud Journal</title>
            <ror:updatePeriod>week</ror:updatePeriod>
            <ror:sortOrder>3</ror:sortOrder>
            <ror:resourceOf>sitemap</ror:resourceOf>
          </item>
        `;
      });
    }
  } catch (e) {
    console.error("ROR generation error:", e);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:ror="http://www.rorweb.com/0.1/">
  <channel>
    <title>ROR Sitemap for Maaz Oud</title>
    <link>${baseUrl}</link>
    ${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
