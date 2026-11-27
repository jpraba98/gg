import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/staff", "/auth/", "/reset-password"] },
    sitemap: `https://${siteConfig.domain}/sitemap.xml`,
  };
}
