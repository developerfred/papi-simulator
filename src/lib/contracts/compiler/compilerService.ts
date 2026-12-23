import type { ContractChainConfig, ContractRuntime, ParsedContractArtifact } from "../types";
import { buildCacheKey, getCachedCompileResult, setCachedCompileResult } from "./cache";
import type {
	CompileRequest,
	CompileResult,
	CompilerTarget,
	MultiTargetCompileResult,
} from "./types";

const DEFAULT_TIMEOUT_MS = 45000;

function toArtifact(result: CompileResult): ParsedContractArtifact | undefined {
	if (!result.success || !result.bytecodeHex) return undefined;
	const hex = result.bytecodeHex.startsWith("0x")
		? result.bytecodeHex.slice(2)
		: result.bytecodeHex;

	return {
		format: result.target === "polkavm" ? "polkavm" : "evm-bytecode",
		fileName: `${result.contractName}.${result.target === "polkavm" ? "polkavm" : "evm.json"}`,
		sizeBytes: Math.floor(hex.length / 2),
		codeHex: result.bytecodeHex,
		abi: result.abi ? { abi: result.abi } : undefined,
		contractName: result.contractName,
		language: "Solidity",
		compiler: result.compilerVersion,
		warnings: result.diagnostics
			.filter((d) => d.severity === "warning")
			.map((d) => d.message),
		isValid: true,
	};
}

function runInWorker(
	request: CompileRequest,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<CompileResult> {
	return new Promise((resolve) => {
		let settled = false;
		const worker = new Worker(new URL("./compiler.worker.ts", import.meta.url), {
			type: "module",
		});

		const timer = setTimeout(() => {
			if (settled) return;
			settled = true;
			worker.terminate();
			resolve({
				success: false,
				target: request.target,
				contractName: request.contractName || "Contract",
				compilerVersion: request.target === "polkavm" ? "resolc-wasm" : "solc-0.8.28+wasm",
				diagnostics: [
					{
						severity: "error",
						message: `Compilation timed out after ${Math.round(timeoutMs / 1000)}s.`,
					},
				],
				durationMs: timeoutMs,
				cacheHit: false,
			});
		}, timeoutMs);

		worker.onmessage = (event: MessageEvent<CompileResult>) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			worker.terminate();
			const result = event.data;
			resolve({
				...result,
				artifact: toArtifact(result),
			});
		};

		worker.onerror = (err) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			worker.terminate();
			resolve({
				success: false,
				target: request.target,
				contractName: request.contractName || "Contract",
				compilerVersion: request.target === "polkavm" ? "resolc-wasm" : "solc-0.8.28+wasm",
				diagnostics: [
					{
						severity: "error",
						message: err.message || "Compiler Web Worker failed to start.",
					},
				],
				durationMs: 0,
				cacheHit: false,
			});
		};

		worker.postMessage(request);
	});
}

/**
 * Compiles Solidity source code in the browser (WASM Web Worker) with
 * SHA-256 IndexedDB caching.
 */
export async function compileContractInBrowser(
	request: CompileRequest,
): Promise<CompileResult> {
	if (typeof window === "undefined") {
		return {
			success: false,
			target: request.target,
			contractName: request.contractName || "Contract",
			compilerVersion: "browser-only",
			diagnostics: [
				{
					severity: "error",
					message: "Browser WASM compiler can only run on the client side.",
				},
			],
			durationMs: 0,
			cacheHit: false,
		};
	}

	const cacheKey = await buildCacheKey({
		sourceCode: request.sourceCode,
		target: request.target,
		optimize: request.optimize ?? true,
		runs: request.runs ?? 200,
		evmVersion: request.evmVersion,
	});

	const cached = await getCachedCompileResult(cacheKey);
	if (cached) {
		return { ...cached, artifact: toArtifact(cached) };
	}

	const result = await runInWorker(request);
	if (result.success) {
		await setCachedCompileResult(cacheKey, result);
	}
	return result;
}

/**
 * Smart multi-target compiler: inspects selected parachains and compiles
 * once per required Solidity target (`evm` and/or `polkavm`).
 */
export async function compileForChains(
	sourceCode: string,
	chains: ContractChainConfig[],
	options?: Omit<CompileRequest, "sourceCode" | "target">,
): Promise<MultiTargetCompileResult> {
	const neededTargets = new Set<CompilerTarget>();
	const unsupportedRuntimes: ContractRuntime[] = [];

	for (const chain of chains) {
		if (chain.runtime === "evm") {
			neededTargets.add("evm");
		} else if (chain.runtime === "revive") {
			neededTargets.add("polkavm");
		} else if (!unsupportedRuntimes.includes(chain.runtime)) {
			unsupportedRuntimes.push(chain.runtime);
		}
	}

	const result: MultiTargetCompileResult = { unsupportedRuntimes };
	for (const target of neededTargets) {
		result[target] = await compileContractInBrowser({
			sourceCode,
			target,
			...options,
		});
	}
	return result;
}
