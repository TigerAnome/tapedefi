# USDT savings candidates

BSC mainnet pilot deployed paused at block 141029934. No deposits are open. See pilot56.json for the six receipts and bytecode hashes. Three ERC1967 proxies are owned by the treasury Safe. At deployment the fixed cap was 100 USDT, the flexible cap was unset pending start, and the lending cap was zero.

The superseded bind56.json draft contains exactly two zero-value calls to bind the flexible and fixed proxies to the same PrincipalVault. Before signing, recheck chain 56, both proxy implementations, owner, paused status, empty vault links, zero principal and the target vault address against the deployment record. Both calls were simulated individually with eth_call from the Safe. This does not test the signing UI or execute the batch. Never use direct token transfers to fund interest or create deposits. Independent review and separate funding and launch decisions are outstanding.

## Original standalone designs and historical testing

The candidate uses a UUPS proxy initialized atomically with a governance contract. An upgrade can change the implementation and therefore control all funds. A contract-address check does not verify signers, quorum or a timelock. Confirm these independently before deployment. A pause blocks new deposits while existing withdrawals and claims remain open.

This pilot accepts only the configured 18-decimal BSC token on chain 56. Confirm token identity, transfer behavior and redemption risks with the issuer before release. Governance starts a single funded period of up to 365 days with a principal cap. A separate sponsor budget covers the cap at 3% simple APR for the entire period, rounded up to a token base unit. Principal stays liquid and is not lent. Even if the pool is empty the timer continues. After the cutoff no further interest accrues. Depositors can withdraw all or part at any time and claim separately, including after a full withdrawal. The UI must display the exact cutoff and remaining capacity before enabling transfers. Each deposit passes the expected cutoff. Fractional token units carry forward. Unused sponsor reserves stay locked in this version. Decide how to handle expiry, renewal and surplus before production.

## Reproduce locally

From the repository root install the locked dependencies with `npm ci --prefix bsc-test` then run `node mainnet/flexible.test.cjs`. The test uses Ganache with chain ID 56 and inserts a local ERC20 fixture at the configured address. It does not connect to public RPCs or use production keys. The fixture governance wrapper is for tests only.

Outstanding before release are real-token fork tests, independent security review, storage layout validation, governance and budget approval, and a withdrawal drill. No wallet should approve or send tokens to a source code address.

The local miner advances by one second after estimation. Immediately after a claim the next transaction may need extra gas for fresh interest accounting. The regression test exercises this case with 30% headroom and separately checks ordinary estimates after time advances. Validate the gas policy with the intended wallet and real token before enabling writes.

## Fixed savings and chain 97 drill

FixedSavings.sol is a separate UUPS candidate. Deposits require a pre-funded interest budget and a principal cap. Each deposit reserves its full simple interest using APR times calendar months divided by 12. The four terms are 1, 3, 6 and 12 months at 591, 658, 675 and 695 basis points. Maturity clamps to the final day of the destination month if necessary. Interest accrues linearly over the actual seconds of the term and can be claimed before maturity. Redemption returns principal plus unpaid interest once. Neither pilot lends out principal. Governance, funding and independent review remain required for both.

Run `node mainnet/fixed.test.cjs` for calendar and upgrade tests. Run `node mainnet/verify97.cjs` with curl available to read back the public drill receipts from savings97.json. Set RPC97 to override the public test endpoint. No signing key is used by the verifier.

SavingsDrill.sol is a test harness only. Chain 97 uses a test token and derived implementations with accelerated fixed locks (150 seconds plus the month count). It exercises paused exits, repeated claims, early redemption rejection, partial and final flexible withdrawals and four fixed redemptions. The fixed test principal totaled 400 and fixed interest totaled 12.4625. These are synthetic tests with no market value. They do not validate production token behavior or replace a mainnet fork test. Do not use drill addresses for production.

## Routed 70/30 design

Use fresh RoutedFlexible and RoutedFixed proxies with a shared PrincipalVault proxy. Do not migrate an active pool by switching implementations. Both savings books keep their own interest tokens. Only user principal is routed. The original savings97.json chain 97 drill predates this change. Its original sources are in commit 4e6726eb0f582069be1d6ba516fd87529381a6a4.

Run `node mainnet/routing.test.cjs` locally. The threshold fixture is a stub, not an actual Safe. Verify the Safe implementation, owners, threshold, modules, governance, pool bindings, proxy code and token on a pinned BSC fork before release. A getThreshold response alone proves none of these. All proxy initializers must execute atomically at creation. Initialize the two paused savings proxies first, then initialize the paused treasury against them. Bind each book once using governance. No address is approved for transfers by this document.

Use governance approvals and start(limit,duration) for flexible interest and fund(amount) for fixed interest. Direct transfers are unaccounted and must not be used. Set conservative caps. A 100 USDT flexible cap for 365 days requires 3 USDT. For a single simultaneous 100 USDT fixed book the longest term requires 6.95 USDT. Each new term requires available budget, including after earlier positions mature. Unused budgets are locked.

Approve only the exact deposit amount on USDT for the PrincipalVault proxy, then call deposit on the appropriate routed savings proxy. Only those two savings proxies may invoke split, using the original depositor as payer. In a single atomic deposit the vault calls transferFrom twice, directly from the user to the cold Safe (70%, rounded down in token base units) and from the user to the hot PrincipalVault proxy (the remainder). No principal passes through an interest reserve. A failed receipt check or transfer reverts both legs and the deposit accounting. A separate approval transaction is not reverted. Never transfer directly to either address to create a deposit. The cold Safe cannot deposit into its own pool. Cold balances are a net flow ledger, not proof of reserves. Verify actual Safe holdings independently. The Safe must approve and call refill(amount) to return principal. When hot liquidity is insufficient, principal exits revert atomically with RefillRequired and must be retried after replenishment. Claims remain independent. No automatic queue or automated Safe signing exists. Disclose this before taking deposits and define coverage and refill operations.

Loan cap defaults to zero. Do not configure a credit line until the separate audited borrowing engine enforces collateral, repayments, bad-debt coverage and liquidity limits. Principal repayments and refills remain available while paused. Never book interest as principal. No production deployment or real collateral test is covered by this local test.

## Routed BSC testnet run, 2026-12-23

Run `node mainnet/verifyRouting97.cjs` from the repository after installing the bsc-test dependencies. This reads the public receipts listed in routing97.json using curl and RPC97. The separate compileRouting97.cjs build uses a test asset, chain ID 97 and accelerated maturities (151, 153, 156 and 162 seconds). Do not send funds to these fixtures. The test Safe uses two test keys controlled by a single operator. This checks the signature threshold but does not demonstrate independent signer availability.

Five deposits of 100 test units each sent 350 directly to the Safe and 150 to PrincipalVault. With deposits paused, two rounds of early claims succeeded and flexible withdrawals of 40 and 60 left 50 hot. A matured withdrawal of 100 failed with RefillRequired without reducing liabilities. An interest claim still succeeded. The harness rejected a single signature, then two signed Safe transactions approved and replenished 350. Four positions returned 400 principal, bringing principal due to zero. Fixed interest totaled 12.4625. See RoutingDrill97.sol for the in-transaction assertions.

## Preflight for a limited pilot

At BSC block 141008418 the proposed treasury had two owners and required both signatures. A local fork deployed three implementations and three proxies with the configured cold Safe, a placeholder governance contract and the original chain-56 sources. Deployment alone used about 6.45 million gas, excluding governance, verification, binding, reserve funding and activation. The trial did not move live USDT or test the real signers.

Before release, confirm governance, caps and a refill procedure for both signers. Repeat with final addresses, verify initialization and ownership, test binding and the full USDT cycle on a fresh fork, and obtain independent review. Keep deposits paused and loan cap zero through verification. Publish the three verified proxy addresses separately. Require an explicit decision before funding or opening deposits. Disclose liquidity limitations and program cutoff in the UI.

## 100 + 100 USDT pilot preparation

Use `node mainnet/preparePilot.cjs <payer> <pending-nonce> <treasury-Safe>` offline only. No signing keys or RPC are involved. The plan assigns governance and cold custody to the same Safe. Verify its address and 2/2 configuration independently before use. Review all six creation payloads, recheck nonce before each deployment and discard the plan if the sender, nonce or code changes. Never send tokens to predicted addresses. Check deployed code, implementation slots, owner, paused state, zero loan cap and vault links before submitting any Safe calls. Funding and opening require a separate release decision.

The fixed book has a shared 100 USDT cap across all four terms. The flexible book cap is set to 100 at start. The 365-day clock starts at funding, so a later deposit earns for the remaining time only. A single 100 USDT 12-month fixed position reserves the entire 6.95 USDT fixed budget. Interest comes from each book’s own reserve. Principal withdrawals depend on the shared hot balance. Use the verified refill procedure when hot liquidity is low.

## Direct principal top-up implementation (V2, awaiting governance)

The V2 implementation was deployed separately at block 141035215. See implementationV2.json for the transaction and runtime hash. The V1 vault proxy still needs the Safe upgrade. Use upgrade-bind56.json only if the proxy is still V1 and both books are still unbound. Do not execute the old bind56.json as well. The new unsigned draft contains three zero-value calls, upgradeToAndCall with empty initialization data followed by two binds. All three calls were simulated individually. Check the exact targets, selector, implementation and vault in the signer UI. No reserve funding or deposit activation is included.

The website checks the implementation slots and bindings on BSC before showing transaction actions. The pilot reads up to 500 historical fixed positions and fails closed above that limit. Introduce an indexed position query before scaling. Verify the chain, proxy slots, balances, interest budgets, unpause decisions and emergency controls independently before admitting funds. Do not send a direct top-up to the V1 deployment. Run `node mainnet/direct.test.cjs` for the local upgrade and redemption regression. Governance approval, independent review and live implementation verification are still outstanding.

With V2, treasury operators check the verified USDT balance of the principal proxy and manually approve a normal USDT transfer to it. No vault allowance or refill call is needed. The previous pull entry point reverts. The Safe still controls upgrades. Funding interest reserves is a separate process and is unchanged.

Monitor liquidity() at a single block. balance is actual USDT, withdrawable is cash capped by principal less outstanding loans, uncovered is remaining cash needed, aboveTarget is cash above 30% of remaining principal, and excess is unallocated cash above cash due. hot and coldDue remain booked values until redemptions consume the extra liquidity. Direct transfers do not create customer deposits or interest. The contract cannot establish provenance from balances. Reconcile Safe outgoing transactions with token Transfer events and separately record unsolicited transfers. Excess has no general rescue path in this candidate.

The 70/30 split applies to incoming deposits only. Do not treat it as a loss ceiling. Verify pending withdrawals and investigate unexpected outflows before approving a refill. Never automatically replenish a depleted balance. If withdrawals require a higher balance than the target, review the exposure or arrange staged withdrawals. A full fixed redemption needs sufficient cash in one transaction.
