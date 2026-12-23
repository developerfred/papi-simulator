"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
	Rocket,
	Upload,
	Play,
	CheckCircle2,
	AlertTriangle,
	XCircle,
	Trash2,
	Copy,
	Download,
	ExternalLink,
	Layers,
	FileCode2,
	Wallet,
	ArrowLeft,
	ShieldCheck,
	Cpu,
} from "lucide-react";
import toast from "react-hot-toast";
import { useWallet } from "@/hooks/useWallet";
import {
	CONTRACT_CHAINS,
	CONTRACT_TEMPLATES,
	getRuntimeBadgeColor,
	getRuntimeLabel,
	parseContractArtifactFile,
	parseRawBytecode,
	deployToMultipleChains,
	loadDeployHistory,
	saveDeployResult,
	clearDeployHistory,
	compileContractInBrowser,
	type CompileResult,
	type CompilerTarget,
	type ContractChainConfig,
	type ContractRuntime,
	type ContractTemplate,
	type DeployResult,
	type ParsedContractArtifact,
} from "@/lib/contracts";
import { Button, Card } from "@/components/ui";

type RuntimeFilter = "all" | ContractRuntime;

export default function ContractStudio() {
	const wallet = useWallet();

	const [selectedTemplate, setSelectedTemplate] = useState<ContractTemplate>(
		CONTRACT_TEMPLATES[0],
	);
	const [sourceCode, setSourceCode] = useState<string>(CONTRACT_TEMPLATES[0].sourceCode);
	const [constructorArgs, setConstructorArgs] = useState<Record<string, string>>(() => {
		const initial: Record<string, string> = {};
		for (const field of CONTRACT_TEMPLATES[0].constructorArgsSchema) {
			initial[field.name] = field.defaultValue;
		}
		return initial;
	});

	const [runtimeFilter, setRuntimeFilter] = useState<RuntimeFilter>("all");
	const [testnetsOnly, setTestnetsOnly] = useState<boolean>(true);
	const [selectedChainIds, setSelectedChainIds] = useState<string[]>([
		"paseo-asset-hub",
	]);

	const [artifact, setArtifact] = useState<ParsedContractArtifact | null>(null);
	const [rawBytecode, setRawBytecode] = useState<string>("");
	const [deployMode, setDeployMode] = useState<"simulate" | "live">("simulate");

	const [value, setValue] = useState<string>("0");
	const [salt, setSalt] = useState<string>("");
	const [gasLimitRefTime, setGasLimitRefTime] = useState<string>("100000000000");
	const [gasLimitProofSize, setGasLimitProofSize] = useState<string>("500000");
	const [storageDepositLimit, setStorageDepositLimit] = useState<string>("0");

	const [isDeploying, setIsDeploying] = useState<boolean>(false);
	const [isCompiling, setIsCompiling] = useState<boolean>(false);
	const [compileTarget, setCompileTarget] = useState<CompilerTarget>("evm");
	const [compileResult, setCompileResult] = useState<CompileResult | null>(null);
	const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
	const [sessionResults, setSessionResults] = useState<DeployResult[]>([]);
	const [history, setHistory] = useState<DeployResult[]>([]);

	useEffect(() => {
		setHistory(loadDeployHistory());
	}, []);

	const filteredChains = useMemo(() => {
		return CONTRACT_CHAINS.filter((chain) => {
			if (testnetsOnly && !chain.isTest) return false;
			if (runtimeFilter !== "all" && chain.runtime !== runtimeFilter) return false;
			return true;
		});
	}, [runtimeFilter, testnetsOnly]);

	const selectedChains = useMemo(
		() => CONTRACT_CHAINS.filter((chain) => selectedChainIds.includes(chain.id)),
		[selectedChainIds],
	);

	const handleSelectTemplate = useCallback((template: ContractTemplate) => {
		setSelectedTemplate(template);
		setSourceCode(template.sourceCode);
		const nextArgs: Record<string, string> = {};
		for (const field of template.constructorArgsSchema) {
			nextArgs[field.name] = field.defaultValue;
		}
		setConstructorArgs(nextArgs);
		toast.success(`Loaded template: ${template.name}`);
	}, []);

	const toggleChain = useCallback((chain: ContractChainConfig) => {
		if (!chain.supportsContracts) {
			toast.error(`${chain.name} does not support smart contract deployment.`);
			return;
		}
		setSelectedChainIds((prev) =>
			prev.includes(chain.id)
				? prev.filter((id) => id !== chain.id)
				: [...prev, chain.id],
		);
	}, []);

	const selectAllCompatible = useCallback(() => {
		const compatible = filteredChains
			.filter((c) => c.supportsContracts)
			.map((c) => c.id);
		setSelectedChainIds(compatible);
	}, [filteredChains]);

	const handleFileUpload = useCallback(
		async (event: React.ChangeEvent<HTMLInputElement>) => {
			const file = event.target.files?.[0];
			if (!file) return;
			const parsed = await parseContractArtifactFile(file);
			setArtifact(parsed);
			if (parsed.isValid) {
				toast.success(`Artifact loaded: ${parsed.fileName}`);
			} else {
				toast.error(parsed.warnings[0] || "Invalid contract artifact");
			}
		},
		[],
	);

	const handleApplyRawBytecode = useCallback(() => {
		const formatHint =
			selectedTemplate.runtime === "evm"
				? "evm-bytecode"
				: selectedTemplate.runtime === "wasm"
					? "wasm"
					: "polkavm";
		const parsed = parseRawBytecode(
			rawBytecode,
			selectedTemplate.name.replace(/\s+/g, ""),
			formatHint,
		);
		setArtifact(parsed);
		if (parsed.isValid) {
			toast.success(`Bytecode parsed (${parsed.sizeBytes} bytes)`);
		} else {
			toast.error(parsed.warnings[0] || "Invalid hex bytecode");
		}
	}, [rawBytecode, selectedTemplate]);

	const handleDeploy = useCallback(async () => {
		if (selectedChains.length === 0) {
			toast.error("Select at least one contract-capable parachain.");
			return;
		}

		const activeArtifact: ParsedContractArtifact = artifact ?? {
			format:
				selectedTemplate.runtime === "evm"
					? "evm-bytecode"
					: selectedTemplate.runtime === "wasm"
						? "ink-contract"
						: "polkavm",
			fileName: selectedTemplate.defaultArtifactName,
			sizeBytes: new TextEncoder().encode(sourceCode).byteLength,
			warnings: [],
			isValid: deployMode === "simulate",
		};

		if (deployMode === "live" && (!activeArtifact.codeHex || !activeArtifact.isValid)) {
			toast.error(
				"Live deploy requires a compiled artifact (.contract, .wasm, .polkavm) or valid hex bytecode.",
			);
			return;
		}

		setIsDeploying(true);
		setSessionResults([]);
		setConsoleLogs([
			`🚀 Starting ${deployMode === "live" ? "LIVE" : "SIMULATED"} deploy to ${selectedChains.length} chain(s)...`,
		]);

		try {
			const results = await deployToMultipleChains(
				selectedChains,
				{
					artifact: activeArtifact,
					constructorArgs,
					value,
					salt,
					gasLimitRefTime,
					gasLimitProofSize,
					storageDepositLimit,
					mode: deployMode,
					senderAddress: wallet.activeAccount?.address,
				},
				(result) => {
					setSessionResults((prev) => [...prev, result]);
					const updatedHistory = saveDeployResult(result);
					setHistory(updatedHistory);
				},
				(chainId, line) => {
					setConsoleLogs((prev) => [...prev, `[${chainId}] ${line}`]);
				},
			);

			const okCount = results.filter(
				(r) => r.status === "finalized" || r.status === "simulated" || r.status === "broadcasting",
			).length;
			toast.success(`Completed: ${okCount}/${results.length} chain(s) succeeded`);
		} finally {
			setIsDeploying(false);
		}
	}, [
		selectedChains,
		artifact,
		selectedTemplate,
		sourceCode,
		deployMode,
		constructorArgs,
		value,
		salt,
		gasLimitRefTime,
		gasLimitProofSize,
		storageDepositLimit,
		wallet.activeAccount?.address,
	]);

	const handleCopyBuildCommand = useCallback(() => {
		navigator.clipboard.writeText(selectedTemplate.buildCommand);
		toast.success("Build command copied!");
	}, [selectedTemplate.buildCommand]);

	const handleCompileInBrowser = useCallback(async () => {
		if (selectedTemplate.language !== "solidity") {
			toast.error(
				"In-browser WASM compilation currently supports Solidity (EVM & PolkaVM). For ink!/Rust, upload your compiled `.contract` file.",
			);
			return;
		}
		setIsCompiling(true);
		setCompileResult(null);
		setConsoleLogs((prev) => [
			...prev,
			`⚡ Compiling ${selectedTemplate.name} for ${compileTarget.toUpperCase()} in browser WASM worker...`,
		]);
		try {
			const res = await compileContractInBrowser({
				sourceCode,
				target: compileTarget,
				optimize: true,
				runs: 200,
			});
			setCompileResult(res);
			if (res.success && res.artifact) {
				setArtifact(res.artifact);
				setConsoleLogs((prev) => [
					...prev,
					`✅ Compiled ${res.contractName} (${res.compilerVersion}) in ${res.durationMs}ms${res.cacheHit ? " [CACHE HIT]" : ""}`,
				]);
				toast.success(
					res.cacheHit
						? `Compiled from cache (${res.contractName})`
						: `Compiled ${res.contractName} in ${res.durationMs}ms`,
				);
			} else {
				const errMsg = res.diagnostics[0]?.message || "Compilation failed.";
				setConsoleLogs((prev) => [...prev, `❌ ${errMsg}`]);
				toast.error(errMsg);
			}
		} finally {
			setIsCompiling(false);
		}
	}, [selectedTemplate, compileTarget, sourceCode]);

	const handleExportResults = useCallback(() => {
		const payload = JSON.stringify(
			{
				exportedAt: new Date().toISOString(),
				template: selectedTemplate.id,
				mode: deployMode,
				results: sessionResults.length > 0 ? sessionResults : history,
			},
			null,
			2,
		);
		const blob = new Blob([payload], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `polkadot-contract-deploys-${Date.now()}.json`;
		a.click();
		URL.revokeObjectURL(url);
	}, [selectedTemplate.id, deployMode, sessionResults, history]);

	const handleClearHistory = useCallback(() => {
		clearDeployHistory();
		setHistory([]);
		toast.success("Deploy history cleared");
	}, []);

	const compatibleCount = useMemo(
		() => CONTRACT_CHAINS.filter((c) => c.supportsContracts).length,
		[],
	);

	return (
		<div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
			<div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
				{/* Header */}
				<header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-4">
					<div>
						<div className="flex items-center gap-2">
							<Rocket className="w-6 h-6 text-pink-600" />
							<h1 className="text-2xl font-bold">Polkadot Contract Studio</h1>
						</div>
						<p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
							Build, validate, and deploy smart contracts across Polkadot Asset Hub
							(pallet-revive / PolkaVM), WASM (ink!), and EVM parachains.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<Link href="/">
							<Button variant="outline" size="sm" className="flex items-center gap-1.5">
								<ArrowLeft className="w-4 h-4" />
								Playground
							</Button>
						</Link>
						<Link href="/dashboard">
							<Button variant="outline" size="sm" className="flex items-center gap-1.5">
								<Layers className="w-4 h-4" />
								Dashboard
							</Button>
						</Link>
						{wallet.status === "connected" ? (
							<Button
								variant="outline"
								size="sm"
								onClick={wallet.disconnect}
								className="flex items-center gap-1.5 border-green-500/40 text-green-700 dark:text-green-300"
							>
								<Wallet className="w-4 h-4" />
								{wallet.activeAccount?.address.slice(0, 6)}...
								{wallet.activeAccount?.address.slice(-4)}
							</Button>
						) : (
							<Button
								variant="primary"
								size="sm"
								onClick={() => wallet.connect()}
								className="flex items-center gap-1.5"
							>
								<Wallet className="w-4 h-4" />
								Connect Wallet
							</Button>
						)}
					</div>
				</header>

				{/* Quick summary banner */}
				<div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
					<Card className="p-4">
						<div className="text-xs text-gray-500 dark:text-gray-400">Indexed Networks</div>
						<div className="text-2xl font-bold mt-1">{CONTRACT_CHAINS.length}</div>
					</Card>
					<Card className="p-4">
						<div className="text-xs text-gray-500 dark:text-gray-400">Contract-Capable Chains</div>
						<div className="text-2xl font-bold text-pink-600 mt-1">{compatibleCount}</div>
					</Card>
					<Card className="p-4">
						<div className="text-xs text-gray-500 dark:text-gray-400">Selected Targets</div>
						<div className="text-2xl font-bold text-blue-600 mt-1">{selectedChainIds.length}</div>
					</Card>
					<Card className="p-4">
						<div className="text-xs text-gray-500 dark:text-gray-400">Deploy Mode</div>
						<div className="text-lg font-semibold mt-1 flex items-center gap-1.5">
							<ShieldCheck className="w-4 h-4 text-emerald-500" />
							{deployMode === "simulate" ? "Dry-Run / Simulate" : "Live On-Chain"}
						</div>
					</Card>
				</div>

				{/* Main Grid */}
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
					{/* Left column: Templates & Code & Artifact */}
					<div className="lg:col-span-7 space-y-6">
						{/* Template selector */}
						<Card className="p-5 space-y-4">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold flex items-center gap-2">
									<FileCode2 className="w-5 h-5 text-pink-600" />
									1. Contract Template & Source
								</h2>
								<span
									className={`text-xs px-2 py-0.5 rounded-full border ${getRuntimeBadgeColor(
										selectedTemplate.runtime,
									)}`}
								>
									{getRuntimeLabel(selectedTemplate.runtime)}
								</span>
							</div>

							<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
								{CONTRACT_TEMPLATES.map((tpl) => {
									const active = tpl.id === selectedTemplate.id;
									return (
										<button
											key={tpl.id}
											type="button"
											onClick={() => handleSelectTemplate(tpl)}
											className={`text-left p-3 rounded-lg border transition-all ${
												active
													? "border-pink-500 bg-pink-50/70 dark:bg-pink-950/30 ring-1 ring-pink-500"
													: "border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700"
											}`}
										>
											<div className="flex items-center justify-between gap-2">
												<span className="font-medium text-sm">{tpl.name}</span>
												<span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800">
													{tpl.runtime}
												</span>
											</div>
											<p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
												{tpl.description}
											</p>
										</button>
									);
								})}
							</div>

							<div className="flex items-center justify-between bg-gray-100 dark:bg-gray-900 rounded-md px-3 py-2 text-xs font-mono">
								<span className="truncate">{selectedTemplate.buildCommand}</span>
								<button
									type="button"
									onClick={handleCopyBuildCommand}
									className="ml-2 text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 flex items-center gap-1 shrink-0"
								>
									<Copy className="w-3.5 h-3.5" />
									Copy
								</button>
							</div>

							<textarea
								value={sourceCode}
								onChange={(e) => setSourceCode(e.target.value)}
								rows={14}
								spellCheck={false}
								className="w-full font-mono text-xs p-3 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-950 text-gray-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
								aria-label="Contract source code"
							/>

							<div className="flex flex-wrap items-center justify-between gap-2 pt-1">
								<div className="flex items-center gap-2">
									<select
										value={compileTarget}
										onChange={(e) => setCompileTarget(e.target.value as CompilerTarget)}
										className="text-xs px-2.5 py-1.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
										aria-label="Select WASM compiler target"
									>
										<option value="evm">Target: EVM (solc WASM)</option>
										<option value="polkavm">Target: PolkaVM (resolc WASM)</option>
									</select>
									<Button
										variant="primary"
										size="sm"
										onClick={handleCompileInBrowser}
										disabled={isCompiling || selectedTemplate.language !== "solidity"}
										className="flex items-center gap-1.5"
									>
										<Cpu className="w-4 h-4" />
										{isCompiling ? "Compiling WASM..." : "Compile in Browser"}
									</Button>
								</div>
								{selectedTemplate.language !== "solidity" && (
									<span className="text-[11px] text-amber-600 dark:text-amber-400">
										ink!/Rust uses local CLI (`cargo contract build`) + upload below.
									</span>
								)}
							</div>

							{compileResult && (
								<div
									className={`p-3 rounded-lg border text-xs space-y-1 ${
										compileResult.success
											? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800"
											: "border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800"
									}`}
								>
									<div className="font-semibold flex items-center justify-between">
										<span>
											{compileResult.success ? "✅ Build succeeded" : "❌ Build failed"} —{" "}
											{compileResult.compilerVersion}
										</span>
										<span className="font-mono text-[10px]">
											{compileResult.durationMs}ms
											{compileResult.cacheHit ? " • CACHE" : ""}
										</span>
									</div>
									{compileResult.diagnostics.slice(0, 4).map((d, i) => (
										<div key={i} className="font-mono text-[11px] break-all">
											[{d.severity.toUpperCase()}] {d.message}
										</div>
									))}
								</div>
							)}
						</Card>

						{/* Artifact Upload */}
						<Card className="p-5 space-y-4">
							<h2 className="text-base font-semibold flex items-center gap-2">
								<Upload className="w-5 h-5 text-blue-500" />
								2. Compiled Artifact (.contract, .wasm, .polkavm, .json)
							</h2>

							<label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-5 cursor-pointer hover:border-pink-500 transition-colors">
								<Upload className="w-6 h-6 text-gray-400 mb-2" />
								<span className="text-sm font-medium">
									Click to upload compiled contract artifact
								</span>
								<span className="text-xs text-gray-500 mt-1">
									Supports ink! `.contract`, `.wasm`, PolkaVM `.polkavm` / `.pvm`, or Solidity/Foundry `.json`
								</span>
								<input
									type="file"
									accept=".contract,.wasm,.polkavm,.pvm,.json"
									onChange={handleFileUpload}
									className="hidden"
								/>
							</label>

							<div className="space-y-2">
								<label className="text-xs font-medium text-gray-600 dark:text-gray-400">
									Or paste compiled hex bytecode (`0x...`)
								</label>
								<div className="flex gap-2">
									<input
										type="text"
										value={rawBytecode}
										onChange={(e) => setRawBytecode(e.target.value)}
										placeholder="0x6080604052..."
										className="flex-1 text-xs font-mono px-3 py-2 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
									<Button variant="outline" size="sm" onClick={handleApplyRawBytecode}>
										Parse
									</Button>
								</div>
							</div>

							{artifact && (
								<div
									className={`p-3 rounded-lg border text-xs space-y-1 ${
										artifact.isValid
											? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800"
											: "border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800"
									}`}
								>
									<div className="font-semibold flex items-center gap-1.5">
										{artifact.isValid ? (
											<CheckCircle2 className="w-4 h-4 text-emerald-600" />
										) : (
											<XCircle className="w-4 h-4 text-red-600" />
										)}
										{artifact.fileName} ({artifact.format}) — {artifact.sizeBytes} bytes
									</div>
									{artifact.codeHash && (
										<div className="font-mono truncate">Hash: {artifact.codeHash}</div>
									)}
									{artifact.warnings.map((w) => (
										<div key={w} className="text-amber-700 dark:text-amber-300 flex items-center gap-1">
											<AlertTriangle className="w-3.5 h-3.5 shrink-0" />
											{w}
										</div>
									))}
								</div>
							)}
						</Card>

						{/* Deploy Console */}
						<Card className="p-5 space-y-3">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold">Execution Console</h2>
								<div className="flex gap-2">
									<Button
										variant="outline"
										size="sm"
										onClick={handleExportResults}
										disabled={sessionResults.length === 0 && history.length === 0}
										className="flex items-center gap-1"
									>
										<Download className="w-3.5 h-3.5" />
										Export JSON
									</Button>
									<Button
										variant="outline"
										size="sm"
										onClick={() => setConsoleLogs([])}
										disabled={consoleLogs.length === 0}
									>
										Clear
									</Button>
								</div>
							</div>
							<div className="bg-gray-950 text-green-300 font-mono text-xs p-4 rounded-lg min-h-[160px] max-h-72 overflow-y-auto space-y-1">
								{consoleLogs.length === 0 ? (
									<div className="text-gray-500">
										Ready. Select parachain target(s) and click Deploy to run.
									</div>
								) : (
									consoleLogs.map((line, idx) => (
										<div key={idx} className="whitespace-pre-wrap break-all">
											{line}
										</div>
									))
								)}
							</div>
						</Card>
					</div>

					{/* Right column: Parachain Matrix, Deploy Config & History */}
					<div className="lg:col-span-5 space-y-6">
						<Card className="p-5 space-y-4">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold flex items-center gap-2">
									<Layers className="w-5 h-5 text-purple-500" />
									3. Target Networks & Parachains
								</h2>
								<button
									type="button"
									onClick={selectAllCompatible}
									className="text-xs text-pink-600 hover:underline font-medium"
								>
									Select all compatible
								</button>
							</div>

							<div className="flex flex-wrap gap-2 items-center">
								<select
									value={runtimeFilter}
									onChange={(e) => setRuntimeFilter(e.target.value as RuntimeFilter)}
									className="text-xs px-2.5 py-1.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									aria-label="Filter by contract runtime"
								>
									<option value="all">All Runtimes</option>
									<option value="revive">PolkaVM (pallet-revive)</option>
									<option value="wasm">WASM (pallet-contracts)</option>
									<option value="evm">EVM (Frontier)</option>
									<option value="none">No Contract Support</option>
								</select>

								<label className="flex items-center gap-1.5 text-xs cursor-pointer">
									<input
										type="checkbox"
										checked={testnetsOnly}
										onChange={(e) => setTestnetsOnly(e.target.checked)}
									/>
									Testnets only
								</label>
							</div>

							<div className="space-y-2 max-h-80 overflow-y-auto pr-1">
								{filteredChains.map((chain) => {
									const checked = selectedChainIds.includes(chain.id);
									return (
										<button
											key={chain.id}
											type="button"
											onClick={() => toggleChain(chain)}
											disabled={!chain.supportsContracts}
											className={`w-full text-left p-3 rounded-lg border transition-all ${
												!chain.supportsContracts
													? "opacity-55 cursor-not-allowed border-gray-200 dark:border-gray-800 bg-gray-100/50 dark:bg-gray-900/40"
													: checked
														? "border-pink-500 bg-pink-50/70 dark:bg-pink-950/30"
														: "border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700"
											}`}
										>
											<div className="flex items-center justify-between gap-2">
												<span className="font-medium text-sm truncate">
													{checked ? "☑ " : chain.supportsContracts ? "☐ " : "⛔ "}
													{chain.name}
												</span>
												<span
													className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${getRuntimeBadgeColor(
														chain.runtime,
													)}`}
												>
													{chain.runtime === "none" ? "NO CONTRACTS" : chain.runtime.toUpperCase()}
												</span>
											</div>
											<div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex items-center justify-between">
												<span>
													{chain.relay.toUpperCase()}
													{chain.parachainId ? ` • Para #${chain.parachainId}` : " • Relay"}
													{chain.evmChainId ? ` • ChainID ${chain.evmChainId}` : ""}
												</span>
												<span>{chain.tokenSymbol}</span>
											</div>
											{chain.notes && (
												<p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
													{chain.notes}
												</p>
											)}
										</button>
									);
								})}
							</div>
						</Card>

						{/* Deploy configuration */}
						<Card className="p-5 space-y-4">
							<h2 className="text-base font-semibold">4. Deployment Parameters</h2>

							<div className="grid grid-cols-2 gap-2">
								<button
									type="button"
									onClick={() => setDeployMode("simulate")}
									className={`py-2 rounded-md text-xs font-medium border ${
										deployMode === "simulate"
											? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
											: "border-gray-200 dark:border-gray-700"
									}`}
								>
									Dry-Run / Simulate
								</button>
								<button
									type="button"
									onClick={() => setDeployMode("live")}
									className={`py-2 rounded-md text-xs font-medium border ${
										deployMode === "live"
											? "border-pink-500 bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300"
											: "border-gray-200 dark:border-gray-700"
									}`}
								>
									Live On-Chain Deploy
								</button>
							</div>

							{selectedTemplate.constructorArgsSchema.map((field) => (
								<div key={field.name} className="space-y-1">
									<label className="text-xs font-medium text-gray-600 dark:text-gray-400">
										{field.label} ({field.type})
									</label>
									<input
										type="text"
										value={constructorArgs[field.name] ?? ""}
										onChange={(e) =>
											setConstructorArgs((prev) => ({
												...prev,
												[field.name]: e.target.value,
											}))
										}
										placeholder={field.placeholder}
										className="w-full text-xs font-mono px-3 py-2 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
								</div>
							))}

							<div className="grid grid-cols-2 gap-2">
								<div>
									<label className="text-[11px] text-gray-500">Value (planck / wei)</label>
									<input
										type="text"
										value={value}
										onChange={(e) => setValue(e.target.value)}
										className="w-full text-xs font-mono px-2.5 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
								</div>
								<div>
									<label className="text-[11px] text-gray-500">Salt (optional hex)</label>
									<input
										type="text"
										value={salt}
										onChange={(e) => setSalt(e.target.value)}
										placeholder="0x..."
										className="w-full text-xs font-mono px-2.5 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
								</div>
								<div>
									<label className="text-[11px] text-gray-500">refTime</label>
									<input
										type="text"
										value={gasLimitRefTime}
										onChange={(e) => setGasLimitRefTime(e.target.value)}
										className="w-full text-xs font-mono px-2.5 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
								</div>
								<div>
									<label className="text-[11px] text-gray-500">proofSize</label>
									<input
										type="text"
										value={gasLimitProofSize}
										onChange={(e) => setGasLimitProofSize(e.target.value)}
										className="w-full text-xs font-mono px-2.5 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
									/>
								</div>
							</div>

							<div>
								<label className="text-[11px] text-gray-500">Storage Deposit Limit (0 = no cap)</label>
								<input
									type="text"
									value={storageDepositLimit}
									onChange={(e) => setStorageDepositLimit(e.target.value)}
									className="w-full text-xs font-mono px-2.5 py-1.5 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900"
								/>
							</div>

							<Button
								variant="primary"
								fullWidth
								size="lg"
								onClick={handleDeploy}
								disabled={isDeploying || selectedChains.length === 0}
								className="flex items-center justify-center gap-2"
							>
								<Play className="w-4 h-4" />
								{isDeploying
									? "Deploying..."
									: `${deployMode === "simulate" ? "Simulate" : "Deploy"} to ${selectedChains.length} Chain(s)`}
							</Button>
						</Card>

						{/* Deployment History */}
						<Card className="p-5 space-y-3">
							<div className="flex items-center justify-between">
								<h2 className="text-base font-semibold">Deploy History</h2>
								{history.length > 0 && (
									<button
										type="button"
										onClick={handleClearHistory}
										className="text-xs text-red-500 hover:underline flex items-center gap-1"
									>
										<Trash2 className="w-3.5 h-3.5" />
										Clear
									</button>
								)}
							</div>

							{history.length === 0 ? (
								<p className="text-xs text-gray-500">No deployments recorded yet.</p>
							) : (
								<div className="space-y-2 max-h-64 overflow-y-auto pr-1">
									{history.slice(0, 10).map((item) => (
										<div
											key={item.id}
											className="p-2.5 rounded-md border border-gray-200 dark:border-gray-800 text-xs space-y-1"
										>
											<div className="flex items-center justify-between gap-2">
												<span className="font-medium">{item.chainName}</span>
												<span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800">
													{item.mode} • {item.status}
												</span>
											</div>
											{item.contractAddress && (
												<div className="font-mono text-[11px] truncate text-gray-600 dark:text-gray-400">
													{item.contractAddress}
												</div>
											)}
											{item.error && (
												<div className="text-red-500 text-[11px] truncate">{item.error}</div>
											)}
											{item.explorerUrl && (
												<a
													href={item.explorerUrl}
													target="_blank"
													rel="noopener noreferrer"
													className="text-pink-600 hover:underline inline-flex items-center gap-1 text-[11px]"
												>
													View on Explorer <ExternalLink className="w-3 h-3" />
												</a>
											)}
										</div>
									))}
								</div>
							)}
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
