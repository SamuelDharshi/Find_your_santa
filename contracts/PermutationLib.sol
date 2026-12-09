// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, ebool} from "@fhevm/solidity/lib/FHE.sol";

/// @title PermutationLib
/// @notice Seat 0 is pinned at loop position 0; positions 1..n-1 are shuffled with an oblivious
///         Fisher-Yates. Reading the array as one n-cycle guarantees nobody gifts themselves.
library PermutationLib {
    function init(euint8[] storage perm, uint8 n) internal {
        for (uint8 i = 0; i < n; i++) {
            euint8 v = FHE.asEuint8(i);
            perm.push(v);
            FHE.allowThis(v);
        }
    }

    /// @dev swap perm[i] with perm[r], r uniform in [1, i] and encrypted. Touches every slot 1..i-1.
    function swapStep(euint8[] storage perm, uint8 i) internal {
        euint8 r = FHE.add(FHE.rem(FHE.randEuint8(), i), 1);
        euint8 tmp = perm[i];
        euint8 picked = tmp;
        for (uint8 j = 1; j < i; j++) {
            ebool isJ = FHE.eq(r, j);
            euint8 pj = perm[j];
            picked = FHE.select(isJ, pj, picked);
            euint8 nj = FHE.select(isJ, tmp, pj);
            perm[j] = nj;
            FHE.allowThis(nj);
        }
        perm[i] = picked;
        FHE.allowThis(picked);
    }

    /// @dev recipient (next in loop), santa (previous) and, if wanted, loop position of seat s.
    function lookup(euint8[] storage perm, uint8 n, uint8 s, bool wantPos)
        internal returns (euint8 rec, euint8 san, euint8 pos)
    {
        rec = FHE.asEuint8(0);
        san = FHE.asEuint8(0);
        pos = FHE.asEuint8(0);
        for (uint8 k = 0; k < n; k++) {
            ebool isS = FHE.eq(perm[k], s);
            rec = FHE.select(isS, perm[(k + 1) % n], rec);
            san = FHE.select(isS, perm[(k + n - 1) % n], san);
            if (wantPos) pos = FHE.select(isS, FHE.asEuint8(k), pos);
        }
    }
}
