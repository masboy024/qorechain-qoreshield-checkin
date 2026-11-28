// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title QoreShieldCheckIn
/// @notice The check-in board of QoreShield Check-in, a QoreChain
///         "Build Before Q-Day" (Quantum Pass) project.
///
/// Every call to `checkIn()` is one hybrid-authorised visit: on QoreChain an
/// EVM transaction is only admitted while the sender's EVM authorisation
/// window is live, and that window itself is opened by a native transaction
/// signed with BOTH a classical secp256k1 key and a post-quantum ML-DSA-87
/// key (the chain answers with a `pqc_hybrid_verify` event, status
/// `verified`). This contract keeps the public, on-chain history of those
/// check-ins: who checked in, which number their check-in was, and when.
///
/// The history is the point of the dApp: anyone can read it back from the
/// chain (see `recentHistory`), so a judge can re-run the demo with one
/// click and watch the list grow, instead of trusting a screenshot.
contract QoreShieldCheckIn {
    /// @notice One recorded check-in.
    struct CheckIn {
        address checker;
        uint256 count;
        uint256 timestamp;
    }

    /// @notice Total number of check-ins ever recorded.
    uint256 public totalCheckIns;

    /// @notice How many times each address has checked in.
    mapping(address => uint256) public checkInsOf;

    CheckIn[] private _history;

    /// @notice Emitted on every check-in.
    event CheckedIn(address indexed checker, uint256 count, uint256 timestamp);

    /// @notice Record a check-in for the caller.
    function checkIn() external {
        totalCheckIns += 1;
        checkInsOf[msg.sender] += 1;
        _history.push(CheckIn(msg.sender, totalCheckIns, block.timestamp));
        emit CheckedIn(msg.sender, totalCheckIns, block.timestamp);
    }

    /// @notice Number of entries in the on-chain history.
    function historyLength() external view returns (uint256) {
        return _history.length;
    }

    /// @notice The most recent `limit` check-ins, oldest first.
    /// @dev Pass 0 (or a limit above the length) to read the whole history.
    function recentHistory(uint256 limit) external view returns (CheckIn[] memory) {
        uint256 len = _history.length;
        uint256 n = (limit == 0 || limit > len) ? len : limit;
        CheckIn[] memory out = new CheckIn[](n);
        for (uint256 i = 0; i < n; i++) {
            out[i] = _history[len - n + i];
        }
        return out;
    }
}
