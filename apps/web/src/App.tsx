import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  QORECHAIN_REST_ENDPOINTS,
  classifyEvmWindowRejection,
  qorechainTestnet,
  evmWindowStatus,
  type EvmWindowRejection,
} from "@qorechain/evm";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { formatEther } from "viem";
import { useAccount, useBalance, useBlockNumber, useReadContract, useWriteContract } from "wagmi";

import { CHECKIN_CONTRACT, IS_DEPLOYED, PROOF_TX } from "./config.js";

const REMEDY: Record<EvmWindowRejection, string> = {
  "no-pqc-key": "This account has no registered ML-DSA-87 key. Register one on the native lane first.",
  "no-window": "No EVM authorisation window is open. Open one on the native lane, then retry.",
  exhausted: "The window has run out of blocks, transactions or value. Open a new one.",
  invalid: "The chain refused the window parameters.",
};

/**
 * The REST API of each chain, through the dev server's proxy (vite.config.ts):
 * the public REST endpoints send no CORS headers. Same chains as
 * QORECHAIN_REST_ENDPOINTS.
 */
const REST_PROXY: Record<number, string | undefined> = Object.fromEntries(
  Object.keys(QORECHAIN_REST_ENDPOINTS).map((id) => [
    Number(id),
    Number(id) === qorechainTestnet.id ? "/lcd-testnet" : "/lcd-mainnet",
  ]),
);

const REST = REST_PROXY[qorechainTestnet.id]!;

/** ABI of the QoreShieldCheckIn board (apps/hardhat/contracts/QoreShieldCheckIn.sol). */
const CHECKIN_ABI = [
  {
    type: "function",
    name: "totalCheckIns",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "recentHistory",
    stateMutability: "view",
    inputs: [{ name: "limit", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple[]",
        components: [
          { name: "checker", type: "address" },
          { name: "count", type: "uint256" },
          { name: "timestamp", type: "uint256" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "checkIn",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
] as const;

/** The account's EVM authorisation window, read over the native-lane REST API. */
function WindowStatus({ address, chainId }: { address: `0x${string}`; chainId: number }) {
  const rest = REST_PROXY[chainId];
  const { data, error, isLoading } = useQuery({
    queryKey: ["evm-window", chainId, address],
    queryFn: () => evmWindowStatus({ rest: rest!, address }),
    enabled: rest !== undefined,
    refetchInterval: 10_000,
  });
  if (!rest) return <p>Unknown network.</p>;
  if (isLoading) return <p>Reading the EVM window...</p>;
  if (error) return <p>Could not read the window: {error.message}</p>;
  if (!data?.found) {
    return <p>EVM window: none. Sending from this account is refused until one is opened.</p>;
  }
  return (
    <p>
      EVM window: {data.live ? "live" : "not usable"} ({data.remainingBlocks.toString()} blocks,{" "}
      {data.remainingTxs.toString()} transactions, {data.remainingValue.toString()} uqor left)
    </p>
  );
}

/** The public check-in board: total + on-chain history, no wallet needed. */
function Board() {
  const total = useReadContract({
    address: CHECKIN_CONTRACT,
    abi: CHECKIN_ABI,
    functionName: "totalCheckIns",
    chainId: qorechainTestnet.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 10_000 },
  });
  const history = useReadContract({
    address: CHECKIN_CONTRACT,
    abi: CHECKIN_ABI,
    functionName: "recentHistory",
    args: [10n],
    chainId: qorechainTestnet.id,
    query: { enabled: IS_DEPLOYED, refetchInterval: 10_000 },
  });

  if (!IS_DEPLOYED) {
    return (
      <section>
        <h2>Check-in board</h2>
        <p>
          The board contract is not deployed yet. Its address will appear in <code>src/config.ts</code> and in{" "}
          <code>DEPLOYMENT.md</code> at the repository root.
        </p>
      </section>
    );
  }
  return (
    <section>
      <h2>Check-in board</h2>
      <p>
        Contract <code>{CHECKIN_CONTRACT}</code> — total check-ins:{" "}
        {total.data !== undefined ? total.data.toString() : "..."}
      </p>
      {history.data && history.data.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Checker</th>
              <th>When (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {[...history.data].reverse().map((h) => (
              <tr key={h.count.toString()}>
                <td>{h.count.toString()}</td>
                <td>
                  <code>{h.checker}</code>
                </td>
                <td>{new Date(Number(h.timestamp) * 1000).toISOString().replace("T", " ").slice(0, 19)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No check-ins yet. Be the first.</p>
      )}
    </section>
  );
}

/** The one-click check-in, sent from the connected QoreX wallet. */
function CheckInButton({ address, chainId }: { address: `0x${string}`; chainId: number }) {
  const write = useWriteContract();
  const rejection = write.error ? classifyEvmWindowRejection(write.error) : undefined;
  return (
    <section>
      <h2>Check in</h2>
      <WindowStatus address={address} chainId={chainId} />
      <p>
        A check-in is an ordinary EVM call — but on QoreChain it is admitted only inside an EVM authorisation window
        that was opened by a <strong>hybrid-signed</strong> native transaction (secp256k1 + ML-DSA-87). If the chain
        refuses, the remedy is shown below.
      </p>
      <button
        type="button"
        disabled={!IS_DEPLOYED || write.isPending}
        onClick={() =>
          write.writeContract({
            address: CHECKIN_CONTRACT,
            abi: CHECKIN_ABI,
            functionName: "checkIn",
            chainId: qorechainTestnet.id,
          })
        }
      >
        {write.isPending ? "Sending..." : "Check in (one click)"}
      </button>
      {write.data && (
        <p>
          Sent:{" "}
          <a href={`https://explore.qore.network/tx/${write.data}`} target="_blank" rel="noreferrer">
            {write.data}
          </a>{" "}
          (explorer: switch to Testnet)
        </p>
      )}
      {write.error && <p>Refused: {rejection ? REMEDY[rejection] : write.error.message}</p>}
    </section>
  );
}

interface ProofResult {
  code: number;
  height: string;
  verifyStatus: string | null;
  extensionTypes: string[];
  signatureCount: number;
}

/** Reads a native transaction back from REST and shows the chain's hybrid verdict. */
async function fetchProof(hash: string): Promise<ProofResult> {
  const res = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`);
  if (!res.ok) throw new Error(`REST answered HTTP ${res.status} (tx not found yet?)`);
  const body = (await res.json()) as {
    tx?: {
      body?: { extension_options?: { type_url?: string; "@type"?: string }[] };
      auth_info?: { signer_infos?: unknown[] };
    };
    tx_response?: { code?: number; height?: string; events?: { type: string; attributes?: { key: string; value: string }[] }[] };
  };
  const events = body.tx_response?.events ?? [];
  const verify = events.find((e) => e.type === "pqc_hybrid_verify");
  const status = verify?.attributes?.find((a) => a.key === "status")?.value ?? null;
  return {
    code: body.tx_response?.code ?? -1,
    height: body.tx_response?.height ?? "?",
    verifyStatus: status,
    extensionTypes: (body.tx?.body?.extension_options ?? []).map((e) => e.type_url ?? e["@type"] ?? "?"),
    signatureCount: body.tx?.auth_info?.signer_infos?.length ?? 0,
  };
}

function HybridProof() {
  const [hash, setHash] = useState<string>(PROOF_TX);
  const proof = useQuery({
    queryKey: ["hybrid-proof", hash],
    queryFn: () => fetchProof(hash.trim()),
    enabled: hash.trim().length > 0,
    retry: false,
  });
  return (
    <section>
      <h2>Hybrid proof — read back from the chain</h2>
      <p>
        Paste a native QoreChain transaction hash (the default is this project's window-opening transaction). The
        panel reads the public REST record and shows the two things that make QoreChain different: the{" "}
        <code>PQCHybridSignature</code> extension carrying the ML-DSA-87 signature, and the chain's own{" "}
        <code>pqc_hybrid_verify</code> event.
      </p>
      <input
        style={{ width: "100%", padding: "0.4rem" }}
        placeholder="Native tx hash (base64 or hex)"
        value={hash}
        onChange={(e) => setHash(e.target.value)}
      />
      {proof.isLoading && <p>Reading the chain...</p>}
      {proof.error && <p>Could not read it: {proof.error.message}</p>}
      {proof.data && (
        <ul>
          <li>Transaction result code: {proof.data.code} (0 = success), block height {proof.data.height}</li>
          <li>
            <code>pqc_hybrid_verify</code> status: <strong>{proof.data.verifyStatus ?? "event not present"}</strong>
          </li>
          <li>Extension options on the tx: {proof.data.extensionTypes.join(", ") || "none"}</li>
          <li>Signer infos: {proof.data.signatureCount}</li>
        </ul>
      )}
    </section>
  );
}

export function App() {
  const { address, chainId, isConnected } = useAccount();
  const { data: balance } = useBalance({ address });
  const { data: block } = useBlockNumber({ watch: true });

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 760, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>QoreShield Check-in</h1>
      <p>
        A check-in board for the post-quantum age, built for <strong>Build Before Q-Day</strong> (Quantum Pass) on the
        QoreChain testnet <code>qorechain-diana</code> (EVM chain ID 9800). Every check-in rides on a transaction
        signed with two keys at once — classical secp256k1 and post-quantum ML-DSA-87 — and the board's history is
        stored on chain, readable by anyone.
      </p>
      <ConnectButton />
      <p>Latest block: {block?.toString() ?? "..."}</p>

      {isConnected && address && chainId ? (
        <section>
          <p>
            Account <code>{address}</code> on chain {chainId}
          </p>
          <p>Balance: {balance ? `${formatEther(balance.value)} QOR` : "..."}</p>
        </section>
      ) : (
        <p>Connect QoreX (testnet) to check in. The board and the proof below are readable without a wallet.</p>
      )}

      <Board />
      {isConnected && address && chainId ? <CheckInButton address={address} chainId={chainId} /> : null}
      <HybridProof />
    </main>
  );
}
