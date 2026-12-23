import type { CompileResult } from "./types";

const DB_NAME = "papi-simulator-compiler-cache";
const STORE_NAME = "artifacts";
const DB_VERSION = 1;

const memoryCache = new Map<string, CompileResult>();

async function sha256Hex(input: string): Promise<string> {
	const data = new TextEncoder().encode(input);
	if (typeof crypto !== "undefined" && crypto.subtle) {
		const digest = await crypto.subtle.digest("SHA-256", data);
		return Array.from(new Uint8Array(digest))
			.map((b) => b.toString(16).padStart(2, "0"))
			.join("");
	}
	// Simple deterministic fallback hash for non-subtle contexts
	let hash = 2166136261;
	for (let i = 0; i < data.length; i++) {
		hash ^= data[i];
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0).toString(16).padStart(8, "0");
}

function openCacheDb(): Promise<IDBDatabase | null> {
	if (typeof indexedDB === "undefined") {
		return Promise.resolve(null);
	}
	return new Promise((resolve) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				db.createObjectStore(STORE_NAME);
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => resolve(null);
	});
}

export async function buildCacheKey(parts: {
	sourceCode: string;
	target: string;
	optimize?: boolean;
	runs?: number;
	evmVersion?: string;
}): Promise<string> {
	return sha256Hex(JSON.stringify(parts));
}

export async function getCachedCompileResult(
	key: string,
): Promise<CompileResult | null> {
	const memHit = memoryCache.get(key);
	if (memHit) {
		return { ...memHit, cacheHit: true };
	}

	const db = await openCacheDb();
	if (!db) return null;

	return new Promise((resolve) => {
		const tx = db.transaction(STORE_NAME, "readonly");
		const store = tx.objectStore(STORE_NAME);
		const req = store.get(key);
		req.onsuccess = () => {
			const val = req.result as CompileResult | undefined;
			if (val) {
				memoryCache.set(key, val);
				resolve({ ...val, cacheHit: true });
			} else {
				resolve(null);
			}
		};
		req.onerror = () => resolve(null);
	});
}

export async function setCachedCompileResult(
	key: string,
	result: CompileResult,
): Promise<void> {
	memoryCache.set(key, result);
	const db = await openCacheDb();
	if (!db) return;

	return new Promise((resolve) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		const store = tx.objectStore(STORE_NAME);
		store.put(result, key);
		tx.oncomplete = () => resolve();
		tx.onerror = () => resolve();
	});
}

export async function clearCompilerCache(): Promise<void> {
	memoryCache.clear();
	const db = await openCacheDb();
	if (!db) return;

	return new Promise((resolve) => {
		const tx = db.transaction(STORE_NAME, "readwrite");
		tx.objectStore(STORE_NAME).clear();
		tx.oncomplete = () => resolve();
		tx.onerror = () => resolve();
	});
}
