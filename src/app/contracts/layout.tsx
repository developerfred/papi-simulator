import type { Metadata } from "next";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_URL, buildContractStudioHowToSchema } from "@/lib/seo/config";

export const metadata: Metadata = {
	title: "Polkadot Contract Studio — Build & Deploy on All Compatible Parachains",
	description:
		"Compile Solidity in-browser with WASM (EVM & PolkaVM / pallet-revive), validate ink! .contract bundles, simulate deployments, and deploy across Polkadot, Kusama, Paseo, and Westend parachains.",
	alternates: {
		canonical: `${SITE_URL}/contracts`,
	},
	openGraph: {
		title: "Polkadot Contract Studio | PAPI Simulator",
		description:
			"Build, compile in-browser with WASM, simulate, and deploy smart contracts across Polkadot Asset Hub, Moonbeam, Astar, Acala, and more.",
		url: `${SITE_URL}/contracts`,
		type: "website",
	},
};

export default function ContractsLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<JsonLd data={buildContractStudioHowToSchema()} />
			{children}
		</>
	);
}
