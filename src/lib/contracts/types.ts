export type ContractRuntime = "revive" | "wasm" | "evm" | "none";

export type ContractLanguage = "solidity" | "ink" | "rust-polkavm";

export type ChainFamily = "polkadot" | "kusama" | "paseo" | "westend";

export type ChainKind = "relay" | "system" | "parachain" | "testnet";

export interface ContractChainConfig {
	id: string;
	name: string;
	relay: ChainFamily;
	kind: ChainKind;
	parachainId?: number;
	endpoint: string;
	explorer?: string;
	faucet?: string;
	isTest: boolean;
	tokenSymbol: string;
	tokenDecimals: number;
	ss58Format: number;
	runtime: ContractRuntime;
	evmChainId?: number;
	ethRpcUrl?: string;
	supportsContracts: boolean;
	supportedLanguages: ContractLanguage[];
	descriptorKey?: string;
	notes?: string;
}

export interface ContractTemplate {
	id: string;
	name: string;
	description: string;
	runtime: Exclude<ContractRuntime, "none">;
	language: ContractLanguage;
	version: string;
	difficulty: "beginner" | "intermediate" | "advanced";
	tags: string[];
	sourceCode: string;
	buildCommand: string;
	constructorArgsSchema: ConstructorArgField[];
	defaultArtifactName: string;
	sampleAbiJson: string;
}

export interface ConstructorArgField {
	name: string;
	type: "string" | "number" | "bigint" | "address" | "boolean";
	label: string;
	placeholder: string;
	defaultValue: string;
	required: boolean;
}

export interface ParsedContractArtifact {
	format: "ink-contract" | "wasm" | "polkavm" | "evm-bytecode" | "unknown";
	fileName: string;
	sizeBytes: number;
	codeHex?: string;
	codeHash?: string;
	abi?: Record<string, unknown>;
	contractName?: string;
	language?: string;
	compiler?: string;
	warnings: string[];
	isValid: boolean;
}

export interface DeployParams {
	chain: ContractChainConfig;
	artifact: ParsedContractArtifact;
	constructorArgs: Record<string, string>;
	value: string;
	salt: string;
	gasLimitRefTime: string;
	gasLimitProofSize: string;
	storageDepositLimit: string;
	mode: "simulate" | "live";
	senderAddress?: string;
}

export type DeployStatus =
	| "idle"
	| "validating"
	| "connecting"
	| "estimating"
	| "signing"
	| "broadcasting"
	| "finalized"
	| "simulated"
	| "error";

export interface DeployResult {
	id: string;
	chainId: string;
	chainName: string;
	runtime: ContractRuntime;
	mode: "simulate" | "live";
	status: DeployStatus;
	contractAddress?: string;
	codeHash?: string;
	txHash?: string;
	blockHash?: string;
	blockNumber?: number;
	estimatedFee?: string;
	gasUsed?: string;
	explorerUrl?: string;
	error?: string;
	timestamp: number;
	logs: string[];
}

export interface RuntimeCapabilityCheck {
	runtime: ContractRuntime;
	detectedPallets: string[];
	hasRevive: boolean;
	hasContracts: boolean;
	hasEvm: boolean;
	isLiveDetected: boolean;
	notes: string;
}
