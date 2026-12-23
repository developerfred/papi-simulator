import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/lib/seo/config";

export const metadata: Metadata = {
	title: "Brand Kit",
	description: "Official PAPI Simulator logos, colors, and brand assets for community templates and documentation.",
	alternates: {
		canonical: `${SITE_URL}/brand-kit`,
	},
};

export default function BrandKitLayout({ children }: { children: ReactNode }) {
	return <>{children}</>;
}
