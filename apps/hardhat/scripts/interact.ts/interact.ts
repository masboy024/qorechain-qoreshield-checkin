/**
 * interact.ts - read the QoreShield check-in board, check in, read again.
 *
 * Usage:
 *   pnpm interact            read history, send one checkIn(), read again
 *   pnpm interact --read     read only
 *
 * The contract address comes from CHECKIN_ADDRESS in .env, or from the
 * Hardhat Ignition deployment file for chain 9800 written by
 * `pnpm deploy:checkin`.
 *
 * Sending needs the deployer account's EVM authorisation window to be live
 * (pnpm window open): on QoreChain an EVM transaction is admitted only
 * inside a window that was opened by a hybrid-signed (secp256k1 +
 * ML-DSA-87) native transaction.
 */
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const qorechainTestnet = defineChain({
  id: 9800,
  name: "QoreChain Testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: ["https://evm-testnet.qore.host"] } },
  blockExplorers: { default: { name: "QoreChain Explorer", url: "https://explore.qore.network" } },
});

const abi = parseAbi([
  "function totalCheckIns() view returns (uint256)",
  "function checkInsOf(address) view returns (uint256)",
  "function historyLength() view returns (uint256)",
  "function recentHistory(uint256 limit) view returns ((address checker, uint256 count, uint256 timestamp)[])",
  "function checkIn()",
  "event CheckedIn(address indexed checker, uint256 count, uint256 timestamp)",
]);

function contractAddress(): Address {
  const fromEnv = process.env.CHECKIN_ADDRESS?.trim();
  if (fromEnv) return fromEnv as Address;
  const file = "ignition/deployments/chain-9800/deployed_addresses.json";
  const deployed = JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
  const addr = deployed["QoreShieldCheckInModule#QoreShieldCheckIn"];
  if (!addr) throw new Error(`No QoreShieldCheckIn address in ${file}; deploy first or set CHECKIN_ADDRESS`);
  return addr as Address;
}

const pub = createPublicClient({ chain: qorechainTestnet, transport: http() });

async function showBoard(address: Address): Promise<void> {
  const [total, history] = await Promise.all([
    pub.readContract({ address, abi, functionName: "totalCheckIns" }),
    pub.readContract({ address, abi, functionName: "recentHistory", args: [10n] }),
  ]);
  console.log(`total check-ins: ${total}`);
  for (const h of history) {
    console.log(
      `  #${h.count}  ${h.checker}  at ${new Date(Number(h.timestamp) * 1000).toISOString()}`,
    );
  }
}

async function main(): Promise<void> {
  const address = contractAddress();
  console.log(`QoreShieldCheckIn at ${address} (QoreChain testnet, chain 9800)`);
  await showBoard(address);
  if (process.argv.includes("--read")) return;

  const key = process.env.PRIVATE_KEY?.trim();
  if (!key) throw new Error("Set PRIVATE_KEY in .env to send a check-in");
  const account = privateKeyToAccount(key as `0x${string}`);
  const wallet = createWalletClient({ account, chain: qorechainTestnet, transport: http() });
  const hash = await wallet.writeContract({ address, abi, functionName: "checkIn" });
  console.log(`checkIn() sent: ${hash}`);
  console.log(`explorer: https://explore.qore.network/tx/${hash} (switch to Testnet)`);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  console.log(`confirmed in block ${receipt.blockNumber}, status ${receipt.status}`);
  await showBoard(address);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
