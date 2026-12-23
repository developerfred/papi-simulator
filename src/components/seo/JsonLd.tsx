import React from "react";

interface JsonLdProps {
	data: Record<string, unknown>;
}

/**
 * Renders schema.org structured data safely for SEO, AEO, and GEO crawlers.
 */
export function JsonLd({ data }: JsonLdProps) {
	return (
		<script
			type="application/ld+json"
			dangerouslySetInnerHTML={{
				__html: JSON.stringify(data).replace(/</g, "\\u003c"),
			}}
		/>
	);
}
