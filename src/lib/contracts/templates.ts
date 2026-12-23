import type { ContractTemplate } from "./types";

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
	{
		id: "revive-counter-sol",
		name: "Counter (Solidity / PolkaVM)",
		description:
			"Minimal state counter compatible with pallet-revive (Asset Hub) and EVM parachains (Moonbeam, Acala, Astar).",
		runtime: "revive",
		language: "solidity",
		version: "0.8.28",
		difficulty: "beginner",
		tags: ["PolkaVM", "pallet-revive", "Solidity", "Asset Hub"],
		buildCommand: "resolc Counter.sol --bin --abi -o ./build",
		defaultArtifactName: "Counter.polkavm",
		constructorArgsSchema: [
			{
				name: "initialValue",
				type: "bigint",
				label: "Initial Count",
				placeholder: "0",
				defaultValue: "0",
				required: true,
			},
		],
		sourceCode: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Counter for Polkadot Asset Hub (pallet-revive / PolkaVM) & EVM parachains
contract Counter {
    uint256 public count;
    address public owner;

    event CountChanged(uint256 newCount, address indexed by);

    constructor(uint256 initialValue) {
        count = initialValue;
        owner = msg.sender;
    }

    function increment() external {
        count += 1;
        emit CountChanged(count, msg.sender);
    }

    function decrement() external {
        require(count > 0, "Counter: already zero");
        count -= 1;
        emit CountChanged(count, msg.sender);
    }

    function reset() external {
        require(msg.sender == owner, "Counter: not owner");
        count = 0;
        emit CountChanged(count, msg.sender);
    }
}`,
		sampleAbiJson: JSON.stringify(
			{
				contract: { name: "Counter", version: "0.8.28" },
				abi: [
					{
						type: "constructor",
						inputs: [{ name: "initialValue", type: "uint256" }],
					},
					{ type: "function", name: "count", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
					{ type: "function", name: "increment", inputs: [], outputs: [], stateMutability: "nonpayable" },
					{ type: "function", name: "decrement", inputs: [], outputs: [], stateMutability: "nonpayable" },
					{ type: "function", name: "reset", inputs: [], outputs: [], stateMutability: "nonpayable" },
				],
			},
			null,
			2,
		),
	},
	{
		id: "ink-flipper",
		name: "Flipper (ink! / WASM)",
		description:
			"Classic boolean toggle contract for pallet-contracts parachains (Pop Network, Astar, Shiden).",
		runtime: "wasm",
		language: "ink",
		version: "5.1.0",
		difficulty: "beginner",
		tags: ["ink!", "WASM", "pallet-contracts", "Pop Network"],
		buildCommand: "cargo contract build --release",
		defaultArtifactName: "flipper.contract",
		constructorArgsSchema: [
			{
				name: "initValue",
				type: "boolean",
				label: "Initial Value",
				placeholder: "false",
				defaultValue: "false",
				required: true,
			},
		],
		sourceCode: `#![cfg_attr(not(feature = "std"), no_std, no_main)]

#[ink::contract]
mod flipper {
    #[ink(storage)]
    pub struct Flipper {
        value: bool,
    }

    impl Flipper {
        #[ink(constructor)]
        pub fn new(init_value: bool) -> Self {
            Self { value: init_value }
        }

        #[ink(constructor)]
        pub fn default() -> Self {
            Self::new(Default::default())
        }

        #[ink(message)]
        pub fn flip(&mut self) {
            self.value = !self.value;
        }

        #[ink(message)]
        pub fn get(&self) -> bool {
            self.value
        }
    }
}`,
		sampleAbiJson: JSON.stringify(
			{
				source: { language: "ink! 5.1.0", compiler: "rustc" },
				contract: { name: "flipper", version: "0.1.0" },
				spec: {
					constructors: [
						{ label: "new", args: [{ label: "init_value", type: { displayName: ["bool"] } }] },
					],
					messages: [
						{ label: "flip", mutates: true, args: [] },
						{ label: "get", mutates: false, args: [], returnType: { displayName: ["bool"] } },
					],
				},
			},
			null,
			2,
		),
	},
	{
		id: "evm-erc20",
		name: "Minimal ERC-20 Token (EVM)",
		description:
			"Lightweight fungible token template ready for Moonbeam, Moonriver, Acala, Karura, Astar EVM, and Unique.",
		runtime: "evm",
		language: "solidity",
		version: "0.8.28",
		difficulty: "intermediate",
		tags: ["ERC-20", "EVM", "Moonbeam", "Acala", "DeFi"],
		buildCommand: "forge build --optimize",
		defaultArtifactName: "MinimalERC20.json",
		constructorArgsSchema: [
			{
				name: "name",
				type: "string",
				label: "Token Name",
				placeholder: "Polkadot Demo Token",
				defaultValue: "Polkadot Demo Token",
				required: true,
			},
			{
				name: "symbol",
				type: "string",
				label: "Token Symbol",
				placeholder: "PDT",
				defaultValue: "PDT",
				required: true,
			},
			{
				name: "initialSupply",
				type: "bigint",
				label: "Initial Supply (wei)",
				placeholder: "1000000000000000000000",
				defaultValue: "1000000000000000000000",
				required: true,
			},
		],
		sourceCode: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Minimal ERC-20 for Polkadot EVM Parachains
contract MinimalERC20 {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint256 _initialSupply) {
        name = _name;
        symbol = _symbol;
        totalSupply = _initialSupply;
        balanceOf[msg.sender] = _initialSupply;
        emit Transfer(address(0), msg.sender, _initialSupply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        require(balanceOf[msg.sender] >= value, "Insufficient balance");
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        emit Transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        require(balanceOf[from] >= value, "Insufficient balance");
        require(allowance[from][msg.sender] >= value, "Insufficient allowance");
        allowance[from][msg.sender] -= value;
        balanceOf[from] -= value;
        balanceOf[to] += value;
        emit Transfer(from, to, value);
        return true;
    }
}`,
		sampleAbiJson: JSON.stringify(
			{
				contract: { name: "MinimalERC20", version: "0.8.28" },
				abi: [
					{
						type: "constructor",
						inputs: [
							{ name: "_name", type: "string" },
							{ name: "_symbol", type: "string" },
							{ name: "_initialSupply", type: "uint256" },
						],
					},
					{ type: "function", name: "balanceOf", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
					{ type: "function", name: "transfer", inputs: [{ name: "to", type: "address" }, { name: "value", type: "uint256" }], outputs: [{ type: "bool" }], stateMutability: "nonpayable" },
				],
			},
			null,
			2,
		),
	},
	{
		id: "ink-escrow",
		name: "Escrow Vault (ink! / WASM)",
		description:
			"Two-party escrow contract with buyer release and seller refund for WASM smart contract parachains.",
		runtime: "wasm",
		language: "ink",
		version: "5.1.0",
		difficulty: "advanced",
		tags: ["ink!", "Escrow", "DeFi", "WASM"],
		buildCommand: "cargo contract build --release",
		defaultArtifactName: "escrow.contract",
		constructorArgsSchema: [
			{
				name: "beneficiary",
				type: "address",
				label: "Beneficiary AccountId",
				placeholder: "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty",
				defaultValue: "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty",
				required: true,
			},
		],
		sourceCode: `#![cfg_attr(not(feature = "std"), no_std, no_main)]

#[ink::contract]
mod escrow {
    #[ink(storage)]
    pub struct Escrow {
        buyer: AccountId,
        beneficiary: AccountId,
        released: bool,
    }

    impl Escrow {
        #[ink(constructor, payable)]
        pub fn new(beneficiary: AccountId) -> Self {
            Self {
                buyer: Self::env().caller(),
                beneficiary,
                released: false,
            }
        }

        #[ink(message)]
        pub fn release(&mut self) -> Result<(), u8> {
            if self.env().caller() != self.buyer || self.released {
                return Err(1);
            }
            self.released = true;
            let balance = self.env().balance();
            self.env().transfer(self.beneficiary, balance).map_err(|_| 2)
        }

        #[ink(message)]
        pub fn is_released(&self) -> bool {
            self.released
        }
    }
}`,
		sampleAbiJson: JSON.stringify(
			{
				source: { language: "ink! 5.1.0", compiler: "rustc" },
				contract: { name: "escrow", version: "0.1.0" },
				spec: {
					constructors: [
						{ label: "new", payable: true, args: [{ label: "beneficiary", type: { displayName: ["AccountId"] } }] },
					],
					messages: [
						{ label: "release", mutates: true, args: [] },
						{ label: "is_released", mutates: false, args: [] },
					],
				},
			},
			null,
			2,
		),
	},
];

export function getTemplateById(id: string): ContractTemplate | undefined {
	return CONTRACT_TEMPLATES.find((t) => t.id === id);
}
