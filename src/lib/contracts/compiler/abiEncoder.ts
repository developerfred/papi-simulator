import type { ConstructorArgField } from "../types";

const WORD_BYTES = 32;

function stripHexPrefix(hex: string): string {
	return hex.startsWith("0x") || hex.startsWith("0X") ? hex.slice(2) : hex;
}

function padLeft64(hex: string): string {
	return stripHexPrefix(hex).padStart(WORD_BYTES * 2, "0");
}

function padRight64(hex: string): string {
	const clean = stripHexPrefix(hex);
	if (clean.length === 0) return "";
	const rem = clean.length % (WORD_BYTES * 2);
	return rem === 0 ? clean : clean.padEnd(clean.length + (WORD_BYTES * 2 - rem), "0");
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

function hexToBytes(hex: string): Uint8Array {
	const clean = stripHexPrefix(hex);
	if (clean.length % 2 !== 0) {
		throw new Error("Invalid hex string length");
	}
	const out = new Uint8Array(clean.length / 2);
	for (let i = 0; i < out.length; i++) {
		out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
}

function encodeUint256(value: bigint): string {
	if (value < 0n) {
		throw new Error("Unsigned integer cannot be negative");
	}
	const max = (1n << 256n) - 1n;
	if (value > max) {
		throw new Error("Integer overflows uint256");
	}
	return padLeft64(value.toString(16));
}

function encodeInt256(value: bigint): string {
	const min = -(1n << 255n);
	const max = (1n << 255n) - 1n;
	if (value < min || value > max) {
		throw new Error("Integer overflows int256");
	}
	const twos = value < 0n ? (1n << 256n) + value : value;
	return padLeft64(twos.toString(16));
}

function encodeBool(value: boolean | string): string {
	const truthy =
		typeof value === "boolean"
			? value
			: value.trim().toLowerCase() === "true" || value.trim() === "1";
	return padLeft64(truthy ? "1" : "0");
}

function encodeAddress(value: string): string {
	const clean = stripHexPrefix(value.trim());
	if (/^[0-9a-fA-F]{40}$/.test(clean)) {
		return padLeft64(clean.toLowerCase());
	}
	// If an SS58 address is passed to a Substrate/PolkaVM contract form,
	// deterministically encode its UTF-8 bytes as a fallback representation.
	const bytes = new TextEncoder().encode(value.trim());
	return padLeft64(bytesToHex(bytes.slice(0, 20)));
}

function encodeString(value: string): string {
	const bytes = new TextEncoder().encode(value);
	return encodeUint256(BigInt(bytes.length)) + padRight64(bytesToHex(bytes));
}

function encodeBytes(hexValue: string): string {
	const bytes = hexToBytes(hexValue);
	return encodeUint256(BigInt(bytes.length)) + padRight64(bytesToHex(bytes));
}

export interface AbiParamInput {
	type: string;
	value: string;
}

/**
 * Pure-TypeScript Solidity ABI encoder for static and dynamic types.
 * Supports: uint*, int*, bool, address, string, bytes.
 */
export function encodeAbiParameters(params: AbiParamInput[]): string {
	if (params.length === 0) return "0x";

	const headParts: string[] = [];
	const tailParts: string[] = [];
	let dynamicOffset = params.length * WORD_BYTES;

	const isDynamicType = (t: string) => t === "string" || t === "bytes";

	for (const { type, value } of params) {
		const normalizedType = type.trim().toLowerCase();
		if (isDynamicType(normalizedType)) {
			const encoded =
				normalizedType === "string" ? encodeString(value) : encodeBytes(value);
			headParts.push(encodeUint256(BigInt(dynamicOffset)));
			tailParts.push(encoded);
			dynamicOffset += encoded.length / 2;
		} else if (normalizedType === "bool" || normalizedType === "boolean") {
			headParts.push(encodeBool(value));
		} else if (normalizedType === "address") {
			headParts.push(encodeAddress(value));
		} else if (normalizedType.startsWith("int")) {
			headParts.push(encodeInt256(BigInt(value.trim() || "0")));
		} else if (
			normalizedType.startsWith("uint") ||
			normalizedType === "number" ||
			normalizedType === "bigint"
		) {
			headParts.push(encodeUint256(BigInt(value.trim() || "0")));
		} else if (normalizedType.startsWith("bytes")) {
			headParts.push(padRight64(stripHexPrefix(value.trim())).slice(0, 64).padEnd(64, "0"));
		} else {
			// Fallback to string encoding for unrecognized types
			const encoded = encodeString(value);
			headParts.push(encodeUint256(BigInt(dynamicOffset)));
			tailParts.push(encoded);
			dynamicOffset += encoded.length / 2;
		}
	}

	return `0x${headParts.join("")}${tailParts.join("")}`;
}

/**
 * Encodes constructor arguments using the ContractTemplate schema.
 */
export function encodeConstructorArgs(
	schema: ConstructorArgField[],
	values: Record<string, string>,
): string {
	if (schema.length === 0) {
		const entries = Object.values(values).filter((v) => v.trim().length > 0);
		if (entries.length === 0) return "0x";
		return encodeAbiParameters(entries.map((v) => ({ type: "string", value: v })));
	}
	return encodeAbiParameters(
		schema.map((field) => ({
			type: field.type,
			value: values[field.name] ?? field.defaultValue ?? "",
		})),
	);
}

/**
 * Concatenates contract creation bytecode with ABI-encoded constructor args.
 */
export function appendConstructorArgs(
	bytecodeHex: string,
	encodedArgsHex: string,
): string {
	const code = stripHexPrefix(bytecodeHex.trim());
	const args = stripHexPrefix(encodedArgsHex.trim());
	return `0x${code}${args}`;
}
