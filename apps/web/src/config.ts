/**
 * QoreShield Check-in — project configuration.
 *
 * CHECKIN_CONTRACT is the QoreShieldCheckIn deployment on the QoreChain
 * testnet (Diana, EVM chain ID 9800). PROOF_TX is the native transaction
 * that opened the deployer's EVM authorisation window: it is the
 * hybrid-signed transaction (secp256k1 + ML-DSA-87) whose
 * `pqc_hybrid_verify` event the proof panel below reads back from the
 * chain. Both values are recorded with their explorer links in
 * ../../DEPLOYMENT.md.
 */
export const CHECKIN_CONTRACT = "0x453774c3a9FdF4752Cadfcf0304d816edE2e3676" as const;

export const PROOF_TX = "3D44EDB62D6AAFA9519A96F7D8652D61DDE65C5E094456F75F1B5578C6C13778" as const;

/** True once a real deployment address has been filled in above. */
export const IS_DEPLOYED =
  (CHECKIN_CONTRACT as string) !== "0x0000000000000000000000000000000000000000";
