export const SITE_URL = "https://papi-simulator.aipop.fun";
export const SITE_NAME = "PAPI Simulator";
export const REPO_URL = "https://github.com/developerfred/papi-simulator";
export const SITE_DESCRIPTION =
	"Interactive Polkadot API (polkadot-api) playground, blockchain dashboard, and smart contract studio. Build, compile Solidity in-browser with WASM, and deploy across Polkadot Asset Hub (pallet-revive / PolkaVM), WASM (ink!), and EVM parachains.";

export const DEFAULT_KEYWORDS = [
	"Polkadot",
	"polkadot-api",
	"PAPI Simulator",
	"Polkadot playground",
	"Polkadot smart contracts",
	"pallet-revive",
	"PolkaVM",
	"resolc",
	"ink! contracts",
	"pallet-contracts",
	"Polkadot Asset Hub",
	"Paseo testnet",
	"Westend testnet",
	"Kusama",
	"Moonbeam",
	"Astar",
	"Acala",
	"XCM V4",
	"Web3 developer tools",
	"Solidity WASM compiler",
];

export interface FaqItem {
	question: string;
	answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
	{
		question: "What is PAPI Simulator?",
		answer:
			"PAPI Simulator is a browser-based interactive playground, blockchain explorer dashboard, and smart contract studio for the Polkadot ecosystem built on polkadot-api (PAPI) and Next.js.",
	},
	{
		question: "Which Polkadot networks and parachains support smart contracts?",
		answer:
			"Smart contract deployment depends on the chain runtime: Polkadot, Kusama, Paseo, and Westend Asset Hubs support pallet-revive (PolkaVM / RISC-V); Pop Network, Astar, Shiden, and Phala support pallet-contracts (WASM / ink!); and Moonbeam, Moonriver, Acala, Karura, Unique, Quartz, and Hydration support EVM (Frontier). Relay chains and governance/identity/bridge system chains do not execute smart contracts directly.",
	},
	{
		question: "Can I compile smart contracts directly in the browser without installing a CLI?",
		answer:
			"Yes. Contract Studio includes a Web Worker WASM compiler orchestrator with SHA-256 IndexedDB caching that compiles Solidity to EVM bytecode via solc WASM and supports @parity/resolc for PolkaVM (pallet-revive). For ink!/Rust contracts, you can build locally with cargo-contract and upload the .contract bundle.",
	},
	{
		question: "Can I simulate contract deployments before spending real DOT, KSM, or PAS?",
		answer:
			"Yes. Contract Studio provides a Dry-Run / Simulate mode that validates your contract artifact, checks runtime compatibility, logs the exact pallet-revive, pallet-contracts, or EVM deployment steps, and exports deployment records as JSON before you switch to Live On-Chain Deploy.",
	},
	{
		question: "Which wallets are supported for live deployment on Polkadot parachains?",
		answer:
			"Substrate-based chains (pallet-revive and pallet-contracts) use browser wallet extensions via @polkadot/extension-dapp (such as Polkadot.js, Talisman, and SubWallet). EVM parachains use injected Ethereum providers (window.ethereum) such as MetaMask, Talisman EVM, or SubWallet EVM.",
	},
];

export function buildWebsiteSchema() {
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		name: SITE_NAME,
		url: SITE_URL,
		description: SITE_DESCRIPTION,
		inLanguage: "en",
		publisher: {
			"@type": "Organization",
			name: SITE_NAME,
			url: SITE_URL,
			sameAs: [REPO_URL],
		},
		potentialAction: {
			"@type": "SearchAction",
			target: `${SITE_URL}/contracts`,
			"query-input": "required name=search_term_string",
		},
	};
}

export function buildSoftwareApplicationSchema() {
	return {
		"@context": "https://schema.org",
		"@type": "SoftwareApplication",
		name: SITE_NAME,
		applicationCategory: "DeveloperApplication",
		operatingSystem: "Web Browser",
		url: SITE_URL,
		description: SITE_DESCRIPTION,
		offers: {
			"@type": "Offer",
			price: "0",
			priceCurrency: "USD",
		},
		softwareRequirements: "Modern web browser with WebAssembly and Web Worker support",
		featureList: [
			"Interactive polkadot-api (PAPI) code playground",
			"Unified registry of Polkadot, Kusama, Paseo, and Westend networks",
			"Browser WASM Solidity compilation for EVM and PolkaVM (pallet-revive)",
			"Multi-parachain smart contract deployment (dry-run simulation and live wallet signing)",
			"Pure-TypeScript ABI constructor encoder and IndexedDB compile cache",
			"XCM V4 and Blockchain Dashboard explorer tools",
		],
		codeRepository: REPO_URL,
		license: "https://opensource.org/licenses/MIT",
	};
}

export function buildFaqSchema() {
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: FAQ_ITEMS.map((item) => ({
			"@type": "Question",
			name: item.question,
			acceptedAnswer: {
				"@type": "Answer",
				text: item.answer,
			},
		})),
	};
}

export function buildContractStudioHowToSchema() {
	return {
		"@context": "https://schema.org",
		"@type": "HowTo",
		name: "How to compile and deploy a smart contract on Polkadot and parachains",
		description:
			"Use PAPI Simulator Contract Studio to compile Solidity in the browser with WASM or upload an ink! .contract bundle and deploy across compatible Polkadot parachains.",
		step: [
			{
				"@type": "HowToStep",
				position: 1,
				name: "Choose a contract template",
				text: "Select a Solidity (PolkaVM / EVM) or ink! (WASM) template or paste your own source code.",
			},
			{
				"@type": "HowToStep",
				position: 2,
				name: "Compile in browser or upload artifact",
				text: "Click Compile in Browser to build Solidity via WASM Web Worker, or upload a compiled .contract, .wasm, .polkavm, or .json artifact.",
			},
			{
				"@type": "HowToStep",
				position: 3,
				name: "Select compatible parachain targets",
				text: "Filter by runtime (pallet-revive, pallet-contracts, or EVM) and pick one or multiple Polkadot, Kusama, Paseo, or Westend chains.",
			},
			{
				"@type": "HowToStep",
				position: 4,
				name: "Simulate and deploy live",
				text: "Run Dry-Run / Simulate to verify parameters, then connect your wallet and switch to Live On-Chain Deploy to sign and broadcast.",
			},
		],
	};
}
