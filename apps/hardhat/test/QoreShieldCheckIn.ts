import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";

describe("QoreShieldCheckIn", async () => {
  // Runs on Hardhat's simulated network; no QoreChain endpoint is needed.
  const { viem } = await network.create();

  it("starts empty", async () => {
    const board = await viem.deployContract("QoreShieldCheckIn", []);
    assert.equal(await board.read.totalCheckIns(), 0n);
    assert.equal(await board.read.historyLength(), 0n);
  });

  it("records a check-in in the on-chain history", async () => {
    const board = await viem.deployContract("QoreShieldCheckIn", []);
    const [alice] = await viem.getWalletClients();

    await board.write.checkIn();

    assert.equal(await board.read.totalCheckIns(), 1n);
    assert.equal(await board.read.checkInsOf([alice.account.address]), 1n);
    const history = await board.read.recentHistory([0n]);
    assert.equal(history.length, 1);
    assert.equal(history[0].checker.toLowerCase(), alice.account.address.toLowerCase());
    assert.equal(history[0].count, 1n);
    assert.ok(history[0].timestamp > 0n);
  });

  it("keeps a multi-user history and returns the most recent slice", async () => {
    const board = await viem.deployContract("QoreShieldCheckIn", []);
    const [alice, bob] = await viem.getWalletClients();

    await board.write.checkIn();
    await board.write.checkIn({ account: bob.account });
    await board.write.checkIn();

    assert.equal(await board.read.totalCheckIns(), 3n);
    assert.equal(await board.read.checkInsOf([alice.account.address]), 2n);
    assert.equal(await board.read.checkInsOf([bob.account.address]), 1n);

    const last2 = await board.read.recentHistory([2n]);
    assert.equal(last2.length, 2);
    assert.equal(last2[0].count, 2n);
    assert.equal(last2[0].checker.toLowerCase(), bob.account.address.toLowerCase());
    assert.equal(last2[1].count, 3n);
  });
});
