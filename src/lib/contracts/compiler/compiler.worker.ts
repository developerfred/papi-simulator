/// <reference lib="webworker" />

import type { CompileRequest, CompileResult, CompilerDiagnostic } from "./types";

interface SolcOutput {
	errors?: Array<{
		severity: string;
		message: string;
		formattedMessage?: string;
		sourceLocation?: { start?: number; end?: number };
	}>;
	contracts?: Record<
		string,
		Record<
			string,
			{
				abi?: Record<string, unknown>[];
				evm?: { bytecode?: { object?: string } };
			}
		>
	>;
}

const SOLC_CDN_URL =
	"https://binaries.soliditylang.org/bin/soljson-v0.8.28+commit.7893614a.js";

function extractContractName(sourceCode: string, fallback = "Contract"): string {
	const match = sourceCode.match(/\bcontract\s+([A-Za-z_][A-Za-z0-9_]*)/);
	return match?.[1] || fallback;
}

function buildStandardJsonInput(request: CompileRequest): string {
	const fileName = request.fileName || "Contract.sol";
	return JSON.stringify({
		language: "Solidity",
		sources: {
			[fileName]: {
				content: request.sourceCode,
			},
		},
		settings: {
			optimizer: {
				enabled: request.optimize ?? true,
				runs: request.runs ?? 200,
			},
			...(request.evmVersion ? { evmVersion: request.evmVersion } : {}),
			outputSelection: {
				"*": {
					"*": ["abi", "evm.bytecode"],
				},
			},
		},
	});
}

function mapDiagnostics(errors?: SolcOutput["errors"]): CompilerDiagnostic[] {
	if (!errors) return [];
	return errors.map((e) => ({
		severity:
			e.severity === "error"
				? "error"
				: e.severity === "warning"
					? "warning"
					: "info",
		message: e.message,
		formattedMessage: e.formattedMessage,
	}));
}

async function compileWithSolcWasm(request: CompileRequest): Promise<CompileResult> {
	const start = performance.now();
	const fileName = request.fileName || "Contract.sol";
	const contractName =
		request.contractName || extractContractName(request.sourceCode);

	try {
		// Load soljson WASM lazily inside the worker (zero initial bundle cost)
		const globalScope = self as unknown as {
			Module?: { cwrap?: (name: string, ret: string, args: string[]) => (input: string) => string };
			importScripts?: (...urls: string[]) => void;
		};

		if (!globalScope.Module?.cwrap) {
			if (typeof globalScope.importScripts === "function") {
				globalScope.importScripts(SOLC_CDN_URL);
			} else {
				const resp = await fetch(SOLC_CDN_URL);
				if (!resp.ok) {
					throw new Error(`Failed to fetch solc WASM (${resp.status})`);
				}
				const code = await resp.text();
				// Evaluate inside worker global scope
				new Function(code)();
			}
		}

		const cwrap = globalScope.Module?.cwrap;
		if (!cwrap) {
			throw new Error("solc WASM compiler failed to initialize in worker.");
		}

		const compileFn = cwrap("solidity_compile", "string", ["string"]);
		const inputJson = buildStandardJsonInput(request);
		const outputJson = compileFn(inputJson);
		const output = JSON.parse(outputJson) as SolcOutput;
		const diagnostics = mapDiagnostics(output.errors);
		const hasErrors = diagnostics.some((d) => d.severity === "error");

		const fileContracts = output.contracts?.[fileName] || {};
		const resolvedName =
			fileContracts[contractName] !== undefined
				? contractName
				: Object.keys(fileContracts)[0] || contractName;
		const compiled = fileContracts[resolvedName];
		const rawBytecode = compiled?.evm?.bytecode?.object;
		const bytecodeHex = rawBytecode
			? rawBytecode.startsWith("0x")
				? rawBytecode
				: `0x${rawBytecode}`
			: undefined;

		return {
			success: !hasErrors && Boolean(bytecodeHex),
			target: "evm",
			contractName: resolvedName,
			bytecodeHex,
			abi: compiled?.abi,
			compilerVersion: "solc-0.8.28+wasm",
			diagnostics,
			durationMs: Math.round(performance.now() - start),
			cacheHit: false,
		};
	} catch (err) {
		return {
			success: false,
			target: "evm",
			contractName,
			compilerVersion: "solc-0.8.28+wasm",
			diagnostics: [
				{
					severity: "error",
					message:
						err instanceof Error
							? err.message
							: "Unexpected error compiling Solidity in browser.",
				},
			],
			durationMs: Math.round(performance.now() - start),
			cacheHit: false,
		};
	}
}

async function compileWithResolcWasm(request: CompileRequest): Promise<CompileResult> {
	const start = performance.now();
	const contractName =
		request.contractName || extractContractName(request.sourceCode);
	const fileName = request.fileName || "Contract.sol";

	try {
		// Dynamically load @parity/resolc if installed/bundled, otherwise guide cleanly
		const resolcModuleName = "@parity/resolc";
		const resolc = (await import(/* webpackIgnore: true */ resolcModuleName)) as {
			compile: (sources: Record<string, { content: string }>) => Promise<{
				contracts?: Record<
					string,
					Record<string, { abi?: Record<string, unknown>[]; evm?: { bytecode?: { object?: string } } }>
				>;
				errors?: SolcOutput["errors"];
			}>;
		};

		const output = await resolc.compile({
			[fileName]: { content: request.sourceCode },
		});
		const diagnostics = mapDiagnostics(output.errors);
		const hasErrors = diagnostics.some((d) => d.severity === "error");
		const fileContracts = output.contracts?.[fileName] || {};
		const resolvedName =
			fileContracts[contractName] !== undefined
				? contractName
				: Object.keys(fileContracts)[0] || contractName;
		const compiled = fileContracts[resolvedName];
		const rawBytecode = compiled?.evm?.bytecode?.object;
		const bytecodeHex = rawBytecode
			? rawBytecode.startsWith("0x")
				? rawBytecode
				: `0x${rawBytecode}`
			: undefined;

		return {
			success: !hasErrors && Boolean(bytecodeHex),
			target: "polkavm",
			contractName: resolvedName,
			bytecodeHex,
			abi: compiled?.abi,
			compilerVersion: "resolc-wasm",
			diagnostics,
			durationMs: Math.round(performance.now() - start),
			cacheHit: false,
		};
	} catch {
		return {
			success: false,
			target: "polkavm",
			contractName,
			compilerVersion: "resolc-wasm",
			diagnostics: [
				{
					severity: "error",
					message:
						"PolkaVM WASM compiler (@parity/resolc) is not installed in this build. Install `@parity/resolc` or upload a compiled `.polkavm` artifact.",
				},
			],
			durationMs: Math.round(performance.now() - start),
			cacheHit: false,
		};
	}
}

self.addEventListener("message", async (event: MessageEvent<CompileRequest>) => {
	const request = event.data;
	const result =
		request.target === "polkavm"
			? await compileWithResolcWasm(request)
			: await compileWithSolcWasm(request);
	self.postMessage(result);
});
