import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.bizwapp.com").replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/tools/", "/help-support", "/privacy-policy", "/terms-of-service", "/data-deletion"],
        disallow: ["/dashboard", "/conversations", "/contacts", "/automation", "/templates", "/reports", "/settings", "/api-settings", "/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
