import { ApiPromise, WsProvider } from "@polkadot/api";
import { web3Enable, web3FromAddress } from "@polkadot/extension-dapp";
import type {
	ContractChainConfig,
	DeployParams,
	DeployResult,
	RuntimeCapabilityCheck,
} from "./types";

const HISTORY_STORAGE_KEY = "papi-simulator-contract-deploys";
const MAX_HISTORY_ITEMS = 50;

function randomHex(byteLength: number): string {
	const bytes = new Uint8Array(byteLength);
	if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
		crypto.getRandomValues(bytes);
	} else {
		for (let i = 0; i < byteLength; i++) {
			bytes[i] = Math.floor(Math.random() * 256);
		}
	}
	return (
		"0x" +
		Array.from(bytes)
			.map((b) => b.toString(16).padStart(2, "0"))
			.join("")
	);
}

/**
 * Inspects a live Polkadot API instance to detect which smart contract
 * pallet(s) exist on the connected chain runtime.
 */
export function detectContractRuntime(api: ApiPromise): RuntimeCapabilityCheck {
	const hasRevive = Boolean(api.tx.revive);
	const hasContracts = Boolean(api.tx.contracts);
	const hasEvm = Boolean(api.tx.evm || api.tx.ethereum);
	const detectedPallets: string[] = [];

	if (hasRevive) detectedPallets.push("revive");
	if (hasContracts) detectedPallets.push("contracts");
	if (api.tx.evm) detectedPallets.push("evm");
	if (api.tx.ethereum) detectedPallets.push("ethereum");

	if (hasRevive) {
		return {
			runtime: "revive",
			detectedPallets,
			hasRevive,
			hasContracts,
			hasEvm,
			isLiveDetected: true,
			notes: "Detected pallet-revive (PolkaVM / RISC-V) on the live runtime.",
		};
	}

	if (hasContracts) {
		return {
			runtime: "wasm",
			detectedPallets,
			hasRevive,
			hasContracts,
			hasEvm,
			isLiveDetected: true,
			notes: "Detected pallet-contracts (WASM / ink!) on the live runtime.",
		};
	}

	if (hasEvm) {
		return {
			runtime: "evm",
			detectedPallets,
			hasRevive,
			hasContracts,
			hasEvm,
			isLiveDetected: true,
			notes: "Detected EVM / Frontier pallets on the live runtime.",
		};
	}

	return {
		runtime: "none",
		detectedPallets: [],
		hasRevive: false,
		hasContracts: false,
		hasEvm: false,
		isLiveDetected: true,
		notes: "No smart contract pallet found on this runtime.",
	};
}

function encodeConstructorData(constructorArgs: Record<string, string>): string {
	const values = Object.values(constructorArgs).filter((v) => v.trim().length > 0);
	if (values.length === 0) return "0x";
	const raw = values.join(":");
	const bytes = new TextEncoder().encode(raw);
	return (
		"0x" +
		Array.from(bytes)
			.map((b) => b.toString(16).padStart(2, "0"))
			.join("")
	);
}

function buildExplorerTxUrl(chain: ContractChainConfig, txHash?: string): string | undefined {
	if (!chain.explorer || !txHash) return undefined;
	if (chain.explorer.includes("moonscan")) {
		return `${chain.explorer}/tx/${txHash}`;
	}
	return `${chain.explorer}/extrinsic/${txHash}`;
}

export async function simulateContractDeploy(
	params: DeployParams,
	onLog?: (line: string) => void,
): Promise<DeployResult> {
	const logs: string[] = [];
	const pushLog = (line: string) => {
		logs.push(line);
		onLog?.(line);
	};

	const startTs = Date.now();
	const id = `sim-${startTs}-${Math.random().toString(36).slice(2, 8)}`;

	if (!params.chain.supportsContracts || params.chain.runtime === "none") {
		const error = `${params.chain.name} does not expose a smart contract runtime (${params.chain.notes || "no contract pallet"}).`;
		pushLog(`❌ ${error}`);
		return {
			id,
			chainId: params.chain.id,
			chainName: params.chain.name,
			runtime: params.chain.runtime,
			mode: "simulate",
			status: "error",
			error,
			timestamp: startTs,
			logs,
		};
	}

	pushLog(`🔎 Validating artifact (${params.artifact.fileName}, ${params.artifact.sizeBytes} bytes)...`);
	pushLog(`🌐 Target: ${params.chain.name} [${params.chain.runtime.toUpperCase()}]`);
	pushLog(`📡 Endpoint: ${params.chain.endpoint}`);

	await new Promise((r) => setTimeout(r, 350));

	const codeHash = params.artifact.codeHash || randomHex(32);
	const txHash = randomHex(32);
	const blockHash = randomHex(32);
	const contractAddress =
		params.chain.runtime === "evm"
			? randomHex(20)
			: `5${randomHex(23).slice(2, 49)}`;

	if (params.chain.runtime === "revive") {
		pushLog("⚙️ Dry-run: pallet-revive instantiateWithCode (PolkaVM)");
		pushLog(`   weightLimit: refTime=${params.gasLimitRefTime}, proofSize=${params.gasLimitProofSize}`);
		pushLog(`   storageDepositLimit: ${params.storageDepositLimit}`);
	} else if (params.chain.runtime === "wasm") {
		pushLog("⚙️ Dry-run: pallet-contracts instantiateWithCode (WASM / ink!)");
		pushLog(`   gasLimit: refTime=${params.gasLimitRefTime}, proofSize=${params.gasLimitProofSize}`);
		pushLog(`   salt: ${params.salt || "0x"}`);
	} else {
		pushLog(`⚙️ Dry-run: EVM deployment transaction (chainId=${params.chain.evmChainId ?? "auto"})`);
	}

	await new Promise((r) => setTimeout(r, 350));

	pushLog(`✅ Simulation complete! Estimated address: ${contractAddress}`);
	pushLog(`   codeHash: ${codeHash}`);
	pushLog("ℹ️ Switch mode to 'Live Deploy' with a funded wallet to broadcast on-chain.");

	return {
		id,
		chainId: params.chain.id,
		chainName: params.chain.name,
		runtime: params.chain.runtime,
		mode: "simulate",
		status: "simulated",
		contractAddress,
		codeHash,
		txHash,
		blockHash,
		estimatedFee: params.chain.runtime === "evm" ? "0.0042 " + params.chain.tokenSymbol : "0.015 " + params.chain.tokenSymbol,
		gasUsed: params.gasLimitRefTime,
		explorerUrl: buildExplorerTxUrl(params.chain, txHash),
		timestamp: Date.now(),
		logs,
	};
}

export async function executeLiveContractDeploy(
	params: DeployParams,
	onLog?: (line: string) => void,
): Promise<DeployResult> {
	const logs: string[] = [];
	const pushLog = (line: string) => {
		logs.push(line);
		onLog?.(line);
	};
	const id = `live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

	if (!params.chain.supportsContracts || params.chain.runtime === "none") {
		const error = `${params.chain.name} does not support smart contract deployment.`;
		pushLog(`❌ ${error}`);
		return {
			id,
			chainId: params.chain.id,
			chainName: params.chain.name,
			runtime: params.chain.runtime,
			mode: "live",
			status: "error",
			error,
			timestamp: Date.now(),
			logs,
		};
	}

	if (!params.artifact.codeHex || !params.artifact.isValid) {
		const error = "A valid compiled artifact (.contract, .wasm, .polkavm) or hex bytecode is required for live deploy.";
		pushLog(`❌ ${error}`);
		return {
			id,
			chainId: params.chain.id,
			chainName: params.chain.name,
			runtime: params.chain.runtime,
			mode: "live",
			status: "error",
			error,
			timestamp: Date.now(),
			logs,
		};
	}

	// EVM flow via injected Ethereum provider
	if (params.chain.runtime === "evm") {
		try {
			const eth = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
			if (!eth) {
				throw new Error("No EVM wallet found (install MetaMask, Talisman, or SubWallet with EVM enabled).");
			}
			pushLog("🦊 Requesting EVM wallet accounts...");
			const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
			if (!accounts || accounts.length === 0) {
				throw new Error("No EVM accounts returned by wallet.");
			}
			if (params.chain.evmChainId) {
				const hexChainId = `0x${params.chain.evmChainId.toString(16)}`;
				pushLog(`🔄 Switching wallet to chainId ${params.chain.evmChainId} (${hexChainId})...`);
				try {
					await eth.request({
						method: "wallet_switchEthereumChain",
						params: [{ chainId: hexChainId }],
					});
				} catch {
					pushLog("⚠️ Could not auto-switch chain. Confirm your wallet is on the selected network.");
				}
			}
			pushLog("✍️ Sending contract creation transaction to wallet...");
			const txHash = (await eth.request({
				method: "eth_sendTransaction",
				params: [
					{
						from: accounts[0],
						data: params.artifact.codeHex,
						value: params.value && params.value !== "0" ? `0x${BigInt(params.value).toString(16)}` : "0x0",
					},
				],
			})) as string;
			pushLog(`✅ Transaction broadcasted: ${txHash}`);
			return {
				id,
				chainId: params.chain.id,
				chainName: params.chain.name,
				runtime: "evm",
				mode: "live",
				status: "broadcasting",
				txHash,
				explorerUrl: buildExplorerTxUrl(params.chain, txHash),
				timestamp: Date.now(),
				logs,
			};
		} catch (err) {
			const error = err instanceof Error ? err.message : String(err);
			pushLog(`❌ EVM deploy failed: ${error}`);
			return {
				id,
				chainId: params.chain.id,
				chainName: params.chain.name,
				runtime: "evm",
				mode: "live",
				status: "error",
				error,
				timestamp: Date.now(),
				logs,
			};
		}
	}

	// Substrate / Polkadot flow (pallet-revive or pallet-contracts)
	let api: ApiPromise | null = null;
	let provider: WsProvider | null = null;

	try {
		if (!params.senderAddress) {
			throw new Error("Connect a Polkadot wallet before running a live deploy.");
		}
		pushLog("🔌 Connecting to Polkadot wallet extension...");
		await web3Enable("PAPI Simulator Contract Studio");
		const injector = await web3FromAddress(params.senderAddress);

		pushLog(`📡 Connecting to ${params.chain.endpoint}...`);
		provider = new WsProvider(params.chain.endpoint);
		api = await ApiPromise.create({ provider, noInitWarn: true });

		const caps = detectContractRuntime(api);
		pushLog(`🔎 Runtime pallets detected: ${caps.detectedPallets.join(", ") || "none"}`);

		const palletName = caps.hasRevive ? "revive" : caps.hasContracts ? "contracts" : null;
		if (!palletName) {
			throw new Error(`${params.chain.name} live runtime does not expose pallet-revive or pallet-contracts.`);
		}

		const gasLimit = api.registry.createType("WeightV2", {
			refTime: BigInt(params.gasLimitRefTime || "100000000000"),
			proofSize: BigInt(params.gasLimitProofSize || "500000"),
		});
		const storageDepositLimit =
			params.storageDepositLimit && params.storageDepositLimit !== "0"
				? BigInt(params.storageDepositLimit)
				: null;
		const data = encodeConstructorData(params.constructorArgs);
		const salt = params.salt?.startsWith("0x") ? params.salt : randomHex(16);

		const tx = api.tx[palletName].instantiateWithCode(
			BigInt(params.value || "0"),
			gasLimit,
			storageDepositLimit,
			params.artifact.codeHex,
			data,
			salt,
		);

		pushLog(`✍️ Signing ${palletName}.instantiateWithCode extrinsic...`);

		return await new Promise<DeployResult>((resolve) => {
			tx.signAndSend(
				params.senderAddress as string,
				{ signer: injector.signer },
				(result) => {
					if (result.status.isInBlock) {
						pushLog(`📦 Included in block: ${result.status.asInBlock.toHex()}`);
					}
					if (result.status.isFinalized) {
						const blockHash = result.status.asFinalized.toHex();
						const txHash = result.txHash.toHex();
						pushLog(`✅ Finalized in block: ${blockHash}`);
						resolve({
							id,
							chainId: params.chain.id,
							chainName: params.chain.name,
							runtime: palletName === "revive" ? "revive" : "wasm",
							mode: "live",
							status: "finalized",
							txHash,
							blockHash,
							explorerUrl: buildExplorerTxUrl(params.chain, txHash),
							timestamp: Date.now(),
							logs,
						});
					}
					if (result.dispatchError) {
						const error = result.dispatchError.toString();
						pushLog(`❌ Dispatch error: ${error}`);
						resolve({
							id,
							chainId: params.chain.id,
							chainName: params.chain.name,
							runtime: palletName === "revive" ? "revive" : "wasm",
							mode: "live",
							status: "error",
							error,
							timestamp: Date.now(),
							logs,
						});
					}
				},
			).catch((err) => {
				const error = err instanceof Error ? err.message : String(err);
				pushLog(`❌ Sign/send failed: ${error}`);
				resolve({
					id,
					chainId: params.chain.id,
					chainName: params.chain.name,
					runtime: palletName === "revive" ? "revive" : "wasm",
					mode: "live",
					status: "error",
					error,
					timestamp: Date.now(),
					logs,
				});
			});
		});
	} catch (err) {
		const error = err instanceof Error ? err.message : String(err);
		pushLog(`❌ Live deploy failed: ${error}`);
		return {
			id,
			chainId: params.chain.id,
			chainName: params.chain.name,
			runtime: params.chain.runtime,
			mode: "live",
			status: "error",
			error,
			timestamp: Date.now(),
			logs,
		};
	} finally {
		if (api) await api.disconnect().catch(() => undefined);
		if (provider) await provider.disconnect().catch(() => undefined);
	}
}

export async function deployToMultipleChains(
	chains: ContractChainConfig[],
	baseParams: Omit<DeployParams, "chain">,
	onChainResult?: (result: DeployResult) => void,
	onLog?: (chainId: string, line: string) => void,
): Promise<DeployResult[]> {
	const results: DeployResult[] = [];
	for (const chain of chains) {
		const params: DeployParams = { ...baseParams, chain };
		const logger = (line: string) => onLog?.(chain.id, line);
		const result =
			params.mode === "live"
				? await executeLiveContractDeploy(params, logger)
				: await simulateContractDeploy(params, logger);
		results.push(result);
		onChainResult?.(result);
	}
	return results;
}

export function loadDeployHistory(): DeployResult[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function saveDeployResult(result: DeployResult): DeployResult[] {
	const current = loadDeployHistory();
	const updated = [result, ...current].slice(0, MAX_HISTORY_ITEMS);
	if (typeof window !== "undefined") {
		try {
			window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
		} catch {
			// Ignore quota errors
		}
	}
	return updated;
}

export function clearDeployHistory(): void {
	if (typeof window !== "undefined") {
		window.localStorage.removeItem(HISTORY_STORAGE_KEY);
	}
}
