import type { ParsedContractArtifact } from "./types";

function bytesToHex(bytes: Uint8Array): string {
	return (
		"0x" +
		Array.from(bytes)
			.map((b) => b.toString(16).padStart(2, "0"))
			.join("")
	);
}

/**
 * Parse an uploaded contract artifact (.contract, .wasm, .polkavm, .json)
 * or raw hex bytecode pasted by the user.
 */
export async function parseContractArtifactFile(
	file: File,
): Promise<ParsedContractArtifact> {
	const name = file.name.toLowerCase();
	const buffer = new Uint8Array(await file.arrayBuffer());
	const sizeBytes = buffer.byteLength;

	if (sizeBytes === 0) {
		return {
			format: "unknown",
			fileName: file.name,
			sizeBytes: 0,
			warnings: ["The uploaded file is empty."],
			isValid: false,
		};
	}

	if (name.endsWith(".contract") || name.endsWith(".json")) {
		try {
			const text = new TextDecoder().decode(buffer);
			const json = JSON.parse(text) as Record<string, unknown>;
			const source = (json.source || {}) as Record<string, unknown>;
			const contract = (json.contract || {}) as Record<string, unknown>;

			// ink! .contract bundle
			const wasmHex =
				typeof source.wasm === "string"
					? source.wasm.startsWith("0x")
						? source.wasm
						: `0x${source.wasm}`
					: undefined;

			// Foundry / Hardhat / solc JSON artifact
			const bytecodeObj = json.bytecode as Record<string, unknown> | string | undefined;
			const evmBytecode =
				typeof bytecodeObj === "string"
					? bytecodeObj
					: typeof bytecodeObj?.object === "string"
						? bytecodeObj.object
						: undefined;

			const normalizedEvm = evmBytecode
				? evmBytecode.startsWith("0x")
					? evmBytecode
					: `0x${evmBytecode}`
				: undefined;

			const codeHex = wasmHex || normalizedEvm;
			const warnings: string[] = [];
			if (!codeHex) {
				warnings.push(
					"JSON parsed successfully, but no bytecode/wasm field was found. Paste bytecode manually or upload a compiled .contract/.wasm/.polkavm file.",
				);
			}

			return {
				format: wasmHex ? "ink-contract" : normalizedEvm ? "evm-bytecode" : "unknown",
				fileName: file.name,
				sizeBytes,
				codeHex,
				codeHash: typeof source.hash === "string" ? source.hash : undefined,
				abi: json,
				contractName:
					typeof contract.name === "string"
						? contract.name
						: typeof json.contractName === "string"
							? json.contractName
							: file.name.replace(/\.(contract|json)$/i, ""),
				language: typeof source.language === "string" ? source.language : undefined,
				compiler: typeof source.compiler === "string" ? source.compiler : undefined,
				warnings,
				isValid: Boolean(codeHex),
			};
		} catch {
			return {
				format: "unknown",
				fileName: file.name,
				sizeBytes,
				warnings: ["Failed to parse JSON/contract bundle file."],
				isValid: false,
			};
		}
	}

	if (name.endsWith(".wasm")) {
		const isWasmMagic =
			buffer.length >= 4 &&
			buffer[0] === 0x00 &&
			buffer[1] === 0x61 &&
			buffer[2] === 0x73 &&
			buffer[3] === 0x6d;
		return {
			format: "wasm",
			fileName: file.name,
			sizeBytes,
			codeHex: bytesToHex(buffer),
			contractName: file.name.replace(/\.wasm$/i, ""),
			warnings: isWasmMagic
				? []
				: ["File extension is .wasm, but magic bytes (\\0asm) were not detected."],
			isValid: isWasmMagic,
		};
	}

	if (name.endsWith(".polkavm") || name.endsWith(".pvm")) {
		return {
			format: "polkavm",
			fileName: file.name,
			sizeBytes,
			codeHex: bytesToHex(buffer),
			contractName: file.name.replace(/\.(polkavm|pvm)$/i, ""),
			warnings: [],
			isValid: true,
		};
	}

	return {
		format: "unknown",
		fileName: file.name,
		sizeBytes,
		warnings: [
			"Unsupported file extension. Upload .contract, .wasm, .polkavm, .pvm, or .json.",
		],
		isValid: false,
	};
}

export function parseRawBytecode(
	rawHex: string,
	contractName = "CustomContract",
	formatHint: ParsedContractArtifact["format"] = "evm-bytecode",
): ParsedContractArtifact {
	const cleaned = rawHex.trim();
	if (!cleaned) {
		return {
			format: "unknown",
			fileName: `${contractName}.hex`,
			sizeBytes: 0,
			warnings: ["Bytecode is empty."],
			isValid: false,
		};
	}

	const normalized = cleaned.startsWith("0x") ? cleaned : `0x${cleaned}`;
	const isHex = /^0x[0-9a-fA-F]+$/.test(normalized) && normalized.length % 2 === 0;
	const sizeBytes = isHex ? (normalized.length - 2) / 2 : 0;

	return {
		format: isHex ? formatHint : "unknown",
		fileName: `${contractName}.hex`,
		sizeBytes,
		codeHex: isHex ? normalized : undefined,
		contractName,
		warnings: isHex ? [] : ["Bytecode must be an even-length hexadecimal string."],
		isValid: isHex && sizeBytes > 0,
	};
}
