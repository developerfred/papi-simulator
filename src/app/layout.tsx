import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { Suspense } from "react";
import LoadingIndicator from "@/components/LoadingIndicator";
import { PolkadotProvider } from "@/components/PolkadotProvider";
import { WasmPreloader } from "@/components/WasmPreloader";
import { WalletProvider } from "../../src/providers/WalletProvider";
import { CryptoSetup } from '@/blockchain/CryptoSetup';
import { Analytics } from "@vercel/analytics/next"
import { JsonLd } from "@/components/seo/JsonLd";
import {
	DEFAULT_KEYWORDS,
	SITE_DESCRIPTION,
	SITE_NAME,
	SITE_URL,
	buildFaqSchema,
	buildSoftwareApplicationSchema,
	buildWebsiteSchema,
} from "@/lib/seo/config";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: {
		default: `${SITE_NAME} — Polkadot API Playground & Contract Studio`,
		template: `%s | ${SITE_NAME}`,
	},
	description: SITE_DESCRIPTION,
	keywords: DEFAULT_KEYWORDS,
	authors: [{ name: "codingsh", url: "https://github.com/developerfred" }],
	creator: "codingsh",
	publisher: SITE_NAME,
	category: "Developer Tools",
	manifest: "/manifest.json",
	alternates: {
		canonical: SITE_URL,
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-video-preview": -1,
			"max-image-preview": "large",
			"max-snippet": -1,
		},
	},
	icons: {
		icon: "/favicon.svg",
		shortcut: "/favicon.svg",
		apple: "/favicon.svg",
	},
	openGraph: {
		title: `${SITE_NAME} — Polkadot API Playground & Contract Studio`,
		description: SITE_DESCRIPTION,
		url: SITE_URL,
		siteName: SITE_NAME,
		locale: "en_US",
		images: [
			{
				url: "/og-image-en.svg",
				width: 1200,
				height: 630,
				alt: "PAPI Simulator — Polkadot API Playground and Smart Contract Studio",
			},
		],
		type: "website",
	},
	twitter: {
		card: "summary_large_image",
		title: `${SITE_NAME} — Polkadot API Playground & Contract Studio`,
		description: SITE_DESCRIPTION,
		images: ["/og-image-en.svg"],
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en">
			<body
				className={`${geistSans.variable} ${geistMono.variable} antialiased`}
			>
				<JsonLd data={buildWebsiteSchema()} />
				<JsonLd data={buildSoftwareApplicationSchema()} />
				<JsonLd data={buildFaqSchema()} />
				<CryptoSetup showDebugInfo={process.env.NODE_ENV === 'development'}>
				<WasmPreloader />
				<PolkadotProvider>
					<WalletProvider>
					<Suspense fallback={<LoadingIndicator />}>
						<ThemeProvider>{children}</ThemeProvider>
					</Suspense>
					</WalletProvider>
				</PolkadotProvider>
				</CryptoSetup>
				<Analytics/>
			</body>
		</html>
	);
}
