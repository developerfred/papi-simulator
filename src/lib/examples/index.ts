/* eslint-disable @typescript-eslint/ban-ts-comment */
import { exampleRegistry } from "./factory";
import { StakingOperationsExample } from "./StakingOperationsExample";
import { AssetHubExample } from "./AssetHubExample";
import { OpenGovExample } from "./OpenGovExample";
import { CoretimeExample } from "./CoretimeExample";
import { PeopleChainExample } from "./PeopleChainExample";
import { XcmV4Example } from "./XcmV4Example";
import { SimpleTransferExample } from "./SimpleTransferExample";
import { NetworkDashboardExample } from "./NetworkDashboardExample";
import { AccountBalanceCheckerExample } from "./AccountBalanceCheckerExample";
import { WalletTransferExample } from "./WalletTransferExample";
import { AcalaDeFiExample } from "./AcalaDeFiExample";
import { PolkadotGovernanceExample } from "./PolkadotGovernanceExample";
import type { Example, ExampleLevel } from "../types/example";

exampleRegistry.registerMany([
	new AccountBalanceCheckerExample(),
	new SimpleTransferExample(),
	new NetworkDashboardExample(),
	// @ts-ignore
	new WalletTransferExample(),
	new AcalaDeFiExample(),
	// @ts-ignore
	new PolkadotGovernanceExample(),
	new XcmV4Example(),
	new PeopleChainExample(),
	new CoretimeExample(),
	new OpenGovExample(),
	new AssetHubExample(),
	new StakingOperationsExample(),
]);

exampleRegistry.setDefaultExample("account-balance");

export const EXAMPLES: Example[] = exampleRegistry.getAll();
export const findExampleById = (id: string): Example | undefined =>
	exampleRegistry.findById(id);
export const getExamplesByCategory = (category: string): Example[] =>
	exampleRegistry.getByCategory(category);
export const getExamplesByLevel = (level: ExampleLevel): Example[] =>
	exampleRegistry.getByLevel(level);
// biome-ignore lint/style/noNonNullAssertion: <explanation>
export const DEFAULT_EXAMPLE: Example = exampleRegistry.getDefaultExample()!;

export type { Example, ExampleLevel } from "../types/example";
