# Deployment record — QoreShield Check-in (QoreChain testnet "Diana")

Network: QoreChain testnet, Cosmos chain-id `qorechain-diana`, EVM chain ID 9800.
REST `https://api-testnet.qore.host` · RPC `https://rpc-testnet.qore.host` · EVM JSON-RPC `https://evm-testnet.qore.host` · Explorer https://explore.qore.network (switch to Testnet).

## Accounts

| Role | Cosmos (`qor1...`) | EVM (`0x...`) | Keys |
| --- | --- | --- | --- |
| Fest registration (Masboy, QoreX) | `qor1sfglfuv9yn7f9jmql0gkh6xgepj0wszyt0pwdt` | `0x8251f4f18524fc92cb60fbd16be8c8c864f74044` | In Masboy's QoreX wallet only. Balance read from REST on 28 Nov 2026: 86.466697 QOR + fest tokens (a faucet claim was already made to this address). |
| Deployer (throwaway, created for this project on the VM) | `qor1hjdmgazeem2vms4ekemndgk0fd477z86nfs0pg` | `0xbc9bb47459CeD4cDc2B9B67736a2cF4B6BEf08fa` | Testnet-only `PRIVATE_KEY` + `QORE_PQC_RECOVERY_CODE` (QRC1), stored outside this repo (mode 600) and in `apps/hardhat/.env` (gitignored). Never used on mainnet, never committed. |

## Status: DEPLOYED LIVE (28 Nov 2026)

The full sequence from the runbook below was executed from the VM on
28 Nov 2026 after the deployer was funded through the dashboard faucet:

1. `pnpm window register` — ML-DSA-87 key registered (tx below).
2. `pnpm window open` — hybrid-signed tx opened the EVM authorisation
   window (600 blocks, 5 txs); the chain's `pqc_hybrid_verify` event for
   this tx reports **status `verified`** (algorithm `dilithium5`), and the
   tx carries the `/qorechain.pqc.v1.PQCHybridSignature` extension —
   read back from the public REST endpoint, exactly what the web app's
   Hybrid Proof panel displays.
3. `pnpm deploy:checkin` — Hardhat Ignition deployed `QoreShieldCheckIn`
   (receipt status SUCCESS, contract code 1,157 bytes on chain).
4. `pnpm interact` — first real `checkIn()` from the deployer inside the
   window; `totalCheckIns` read back as **1** and `recentHistory(10)`
   returns entry #1 by the deployer (2026-11-28T12:54:44Z).

Deployer balance after the run: 99.748288 QOR. Window still live at the
end of the run (`pnpm window status`: key registered, window live).

## On-chain record

| Item | Hash / address | Explorer |
| --- | --- | --- |
| Faucet claim to deployer (100 QOR) | `07217FAD607F18F46D044B65D81D346C54E0007A06CA1E8CC49F8D2779A75167` (height 10910198; fest ERC20 tokens arrived in the companion tx `E560FA4B70D25B8B4C9FAA94AA07FA524C4BA5BE0A9A2EA44DD784160133CEE0`) | https://explore.qore.network/tx/07217FAD607F18F46D044B65D81D346C54E0007A06CA1E8CC49F8D2779A75167 |
| Register ML-DSA-87 key tx | `71E73805452B2A982FC253B1F7ECEF81DCCFF5522AB6FBA7D3701ED2075C8E38` (height 10910246, code 0) | https://explore.qore.network/tx/71E73805452B2A982FC253B1F7ECEF81DCCFF5522AB6FBA7D3701ED2075C8E38 |
| Open EVM window tx (**the hybrid-signed tx**) | `3D44EDB62D6AAFA9519A96F7D8652D61DDE65C5E094456F75F1B5578C6C13778` (height 10910252, code 0) | https://explore.qore.network/tx/3D44EDB62D6AAFA9519A96F7D8652D61DDE65C5E094456F75F1B5578C6C13778 |
| `pqc_hybrid_verify` status for window-open tx | **`verified`** (event attribute `status=verified`, `algorithm_id=dilithium5`; tx carries the `/qorechain.pqc.v1.PQCHybridSignature` extension) | via REST: `curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/3D44EDB62D6AAFA9519A96F7D8652D61DDE65C5E094456F75F1B5578C6C13778` |
| QoreShieldCheckIn contract | `0x453774c3a9FdF4752Cadfcf0304d816edE2e3676` (Cosmos form: `qor1g5mhfsaflh682t9dlncrqnvpdm0zudnkuxx37g`) | https://explore.qore.network/address/0x453774c3a9FdF4752Cadfcf0304d816edE2e3676 |
| Deploy tx | `0x90ca44dc49aeaab3a36a8ad3156657672c203cd4fd7b3ba08551fa001f2fc8e1` (EVM block 10910507, status SUCCESS) | https://explore.qore.network/tx/0x90ca44dc49aeaab3a36a8ad3156657672c203cd4fd7b3ba08551fa001f2fc8e1 |
| First check-in tx (from deployer, inside the window) | `0x93b900cb67ee1c4d9ec1b94f3023772c06b3bd948e803a8e4cbc61a1c62474a6` (EVM block 10910656, status success; `totalCheckIns` = 1) | https://explore.qore.network/tx/0x93b900cb67ee1c4d9ec1b94f3023772c06b3bd948e803a8e4cbc61a1c62474a6 |

Every value above was taken from actual chain responses (REST /
EVM JSON-RPC / Ignition journal) at execution time — nothing is a guess.

## Runbook (as executed)

```sh
cd apps/hardhat
pnpm window status     # account funded: 100 QOR
pnpm window register   # -> register tx above
pnpm window open       # hybrid-signed -> window-open tx above
sleep 10
pnpm deploy:checkin    # -> contract address + deploy tx above
pnpm interact          # one real checkIn() -> check-in tx above
curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<WINDOW_OPEN_TX> \
  | jq '.tx_response.events[] | select(.type=="pqc_hybrid_verify")'
# -> "status": "verified" and a PQCHybridSignature extension on the tx
```

Note: `hardhat ignition deploy` asks for an interactive confirmation
before deploying to the live testnet; answer `y` (it is not a mainnet).

## Submission checklist (fest site, build.qorechain.io)

- [x] Public repo structure ready (MIT LICENSE, README, featured image `demo/featured.png`)
- [x] Contract deployed live + hybrid proof verified (this file)
- [x] `apps/web/src/config.ts` filled with the live contract + proof tx; web app rebuilt
- [x] Demo video ≤ 3 min rendered from the live deployment (`demo/qoreshield-demo.mp4`)
- [ ] Repo pushed public as `masboy024/qorechain-qoreshield-checkin` (needs Masboy's GitHub session)
- [ ] Demo video uploaded unlisted (Masboy24)
- [ ] Project page: add BOTH `qor1` addresses under **Testnet addresses** (registration address + deployer address above) and press **Check again** — transactions from unlisted addresses do not count
- [ ] Submit before **2 Dec 2026 23:59 UTC (3 Dec 07:59 WITA)**
