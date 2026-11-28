# QoreShield Check-in

A check-in board for the post-quantum age — built for **Build Before Q-Day**
(QoreChain Developer Fest), **Quantum Pass** level, on the QoreChain testnet
`qorechain-diana` (EVM chain ID 9800).

On QoreChain every native transaction is signed **twice**: once with a
classical secp256k1 key and once with a post-quantum **ML-DSA-87** key
(NIST FIPS 204). The validators check both, the transaction carries a
`PQCHybridSignature` extension, and the chain emits a `pqc_hybrid_verify`
event with status `verified`. An EVM transaction cannot carry the
post-quantum signature itself, so it is admitted only inside a short-lived
**EVM authorisation window** that was opened by such a hybrid-signed native
transaction.

**QoreShield Check-in** turns that flow into a tiny public ritual:

1. Connect **QoreX** in the web app (`apps/web`).
2. Click **Check in** — one EVM call to the board contract, admitted under
   the protection of the hybrid-signed window.
3. The board keeps the **on-chain history** of every check-in (who, which
   number, when) in the contract itself — anyone can read it back, so the
   demo can be re-run by a judge with one click instead of trusting a
   screenshot.
4. The app's **Hybrid proof** panel reads a native transaction back from
   the public REST endpoint and shows the chain's own verdict: the
   `PQCHybridSignature` extension and the `pqc_hybrid_verify` event.

## Repository layout

Both apps were generated with the official starter, `create-qorechain-dapp`
(version 0.14.0), and kept in their own folders with the generator's
structure intact:

| Folder | Generated with | What it is |
| --- | --- | --- |
| `apps/web` | `npx create-qorechain-dapp@latest web -t viem-wagmi --network testnet --package-manager pnpm` | Vite + React + wagmi dApp: QoreX connection (via `@qorechain/qorex-rainbowkit`), the check-in board, the one-click check-in, and the hybrid-proof panel (`src/App.tsx`, project values in `src/config.ts`). |
| `apps/hardhat` | `npx create-qorechain-dapp@latest hardhat -t hardhat --network testnet --package-manager pnpm` | Hardhat 3 project: the `QoreShieldCheckIn` contract (plus the template's `Counter`), tests, Ignition deploy modules, the `window` helper that registers the ML-DSA-87 key and opens the EVM authorisation window, and an `interact` script. |

Project-specific code added on top of the generator output:

- `apps/hardhat/contracts/QoreShieldCheckIn.sol` — the check-in board with
  its on-chain history (`checkIn`, `totalCheckIns`, `checkInsOf`,
  `recentHistory`).
- `apps/hardhat/ignition/modules/QoreShieldCheckIn.ts` — its deploy module.
- `apps/hardhat/test/QoreShieldCheckIn.ts` — history tests (the full suite,
  template tests included, passes: 5 tests).
- `apps/hardhat/scripts/interact.ts` — read the board, check in, read again.
- `apps/web/src/App.tsx` + `src/config.ts` — board UI, QoreX check-in,
  hybrid-proof panel.

## Run it

Prerequisites: Node.js 22+, pnpm. Testnet only — never use a wallet with
real funds.

### Contracts (apps/hardhat)

```sh
cd apps/hardhat
pnpm install
pnpm test            # local simulated chain: 5 passing

# Create a throwaway testnet account in .env (PRIVATE_KEY +
# QORE_PQC_RECOVERY_CODE — see the Workshop 1 guide), then fund it with
# 100 QOR from the faucet: https://dashboard.qorechain.io/faucet
# (sign in, paste the qor1... address shown by `pnpm window status`).

pnpm window status   # account, ML-DSA-87 key, EVM window
pnpm window register # once: register the ML-DSA-87 key (classical-signed)
pnpm window open     # hybrid-signed: open the EVM window (600 blocks, 5 txs)
pnpm deploy:checkin  # Hardhat Ignition deploy of QoreShieldCheckIn
pnpm interact        # read board -> checkIn() -> read board again
pnpm interact --read # read only
```

Verify the hybrid signature of the `window open` transaction from step
`pnpm window open` (replace `<HASH>`):

```sh
curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<HASH> \
  | jq '.tx_response.events[] | select(.type=="pqc_hybrid_verify")'
# -> "status": "verified", next to the PQCHybridSignature extension
```

### Web app (apps/web)

```sh
cd apps/web
pnpm install
pnpm dev             # http://localhost:5173 — connect QoreX (testnet)
pnpm build           # typecheck + production build
```

The REST endpoints send no CORS headers, so the dev/preview server proxies
`/lcd-testnet` to `https://api-testnet.qore.host` (see `vite.config.ts`).
Serve the production build behind an equivalent proxy.

## Testnet addresses and proofs

Full record in [DEPLOYMENT.md](DEPLOYMENT.md). Summary:

- Fest registration (Quantum Pass, solo): QoreX `qor1sfglfuv9yn7f9jmql0gkh6xgepj0wszyt0pwdt`
  / `0x8251f4f18524fc92cb60fbd16be8c8c864f74044`.
- Deployer (throwaway CLI account created for this project):
  `qor1hjdmgazeem2vms4ekemndgk0fd477z86nfs0pg` /
  `0xbc9bb47459CeD4cDc2B9B67736a2cF4B6BEf08fa`.
- Contract, window-open (hybrid) tx, deploy tx and check-in txs: see
  DEPLOYMENT.md — recorded there with explorer links as soon as the
  deployment is executed.

## Demo video

`demo/qoreshield-demo.mp4` (≤ 3 minutes) — recorded from the live testnet
deployment: the board, a check-in, and the REST read-back of the
`pqc_hybrid_verify` verdict. Also uploaded (unlisted) to the Masboy24
YouTube channel; the link goes here and on the project page.

## Licence

MIT — see [LICENSE](LICENSE). The generated templates and QoreChain's own
examples are Apache-2.0 (QoreChain); this project's own code is MIT.
