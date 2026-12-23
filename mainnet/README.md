# Flexible USDT savings candidate

Unreleased. No live proxy, approval or deposit UI. The website calculator uses proposed terms. Fixed deposits remain separate from this implementation.

The candidate uses a UUPS proxy initialized atomically with a governance contract. An upgrade can change the implementation and therefore control all funds. A contract-address check does not verify signers, quorum or a timelock. Confirm these independently before deployment. A pause blocks new deposits while existing withdrawals and claims remain open.

This pilot accepts only the configured 18-decimal BSC token on chain 56. Confirm token identity, transfer behavior and redemption risks with the issuer before release. Governance starts a single funded period of up to 365 days with a principal cap. A separate sponsor budget covers the cap at 3% simple APR for the entire period, rounded up to a token base unit. Principal stays liquid and is not lent. Even if the pool is empty the timer continues. After the cutoff no further interest accrues. Depositors can withdraw all or part at any time and claim separately, including after a full withdrawal. The UI must display the exact cutoff and remaining capacity before enabling transfers. Each deposit passes the expected cutoff. Fractional token units carry forward. Unused sponsor reserves stay locked in this version. Decide how to handle expiry, renewal and surplus before production.

## Reproduce locally

From the repository root install the locked dependencies with `npm ci --prefix bsc-test` then run `node mainnet/flexible.test.cjs`. The test uses Ganache with chain ID 56 and inserts a local ERC20 fixture at the configured address. It does not connect to public RPCs or use production keys. The fixture governance wrapper is for tests only.

Outstanding before release are real-token fork tests, independent security review, storage layout validation, governance and budget approval, and a withdrawal drill. No wallet should approve or send tokens to a source code address.

The local miner advances by one second after estimation. Immediately after a claim the next transaction may need extra gas for fresh interest accounting. The regression test exercises this case with 30% headroom and separately checks ordinary estimates after time advances. Validate the gas policy with the intended wallet and real token before enabling writes.
