import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys QoreShieldCheckIn. On QoreChain the deployer needs a registered
 * ML-DSA-87 key and a live EVM authorisation window first (see README:
 * pnpm window register, then pnpm window open).
 */
export default buildModule("QoreShieldCheckInModule", (m) => {
  const checkIn = m.contract("QoreShieldCheckIn", []);
  return { checkIn };
});
