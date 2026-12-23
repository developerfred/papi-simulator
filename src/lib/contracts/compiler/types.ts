import type { ContractRuntime, ParsedContractArtifact } from "../types";

export type CompilerTarget = "evm" | "polkavm";

export interface CompilerDiagnostic {
	severity: "error" | "warning" | "info";
	message: string;
	formattedMessage?: string;
	line?: number;
	column?: number;
}

export interface CompileRequest {
	sourceCode: string;
	contractName?: string;
	fileName?: string;
	target: CompilerTarget;
	optimize?: boolean;
	runs?: number;
	evmVersion?: string;
}

export interface CompileResult {
	success: boolean;
	target: CompilerTarget;
	contractName: string;
	bytecodeHex?: string;
	abi?: Record<string, unknown>[];
	compilerVersion: string;
	diagnostics: CompilerDiagnostic[];
	durationMs: number;
	cacheHit: boolean;
	artifact?: ParsedContractArtifact;
}

export interface MultiTargetCompileResult {
	evm?: CompileResult;
	polkavm?: CompileResult;
	unsupportedRuntimes: ContractRuntime[];
}
