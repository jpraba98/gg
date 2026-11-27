import type { MetadataRoute } from "next";

import { blogPosts } from "@/data/blog";
import { upcomingEvents } from "@/data/events";
import { siteConfig } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = `https://${siteConfig.domain}`;
  const pages = ["", "/about", "/services", "/events", "/tools", "/media", "/blog", "/members", "/signup"];
  return [
    ...pages.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...blogPosts.map((post) => ({ url: `${base}/blog/${post.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    ...upcomingEvents.map((e) => ({ url: `${base}/events/${e.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
