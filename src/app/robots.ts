import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/config";

export default function robots(): MetadataRoute.Robots {
	return {
		rules: [
			{
				userAgent: "*",
				allow: "/",
				disallow: ["/api/"],
			},
			{
				// Explicit permissions for major AI / Answer Engine crawlers (AEO & GEO)
				userAgent: [
					"GPTBot",
					"OAI-SearchBot",
					"ChatGPT-User",
					"ClaudeBot",
					"Claude-Web",
					"PerplexityBot",
					"Google-Extended",
					"Applebot-Extended",
					"CCBot",
				],
				allow: ["/", "/contracts", "/dashboard", "/brand-kit", "/llms.txt", "/llms-full.txt"],
				disallow: ["/api/"],
			},
		],
		sitemap: `${SITE_URL}/sitemap.xml`,
		host: SITE_URL,
	};
}
