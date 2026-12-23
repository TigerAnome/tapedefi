# TAPEDEFI · small miner sandbox

Test only. The regular homepage is independent. No mainnet release, live price oracle, production PoD integration or audit. No transaction is broadcast by the build or test commands.

## Reproduce

From bsc-test run npm ci --ignore-scripts then npm test. Node 22 or 24, Solidity 0.8.30, Paris, optimizer 100. npm run build regenerates abi.json and deployment.json. Update the deployment checksum in console.js after intentional bytecode changes. Use the exact lockfile. Do not upload keys or node_modules.

Local EVM 31337 tests cover 4 terms, 2 borrowers with 4 vaults, identity and eligibility rejection, stale quotes, repayment, recovery at the boundary and below principal, third-party settlement, duplicate actions and V2 upgrade simulation. The 97 browser smoke test used an isolated in-memory provider. The shared BSC Testnet deployment uses SharedTest.sol. The legacy Sandbox and MobileSandbox are separate development fixtures.

## Shared deployment on chain 97

[Transaction](https://testnet.bscscan.com/tx/0x184bc8401745730aa0e52b542ece9dffd9a958ac1a13f9438f72b3cc310e5d72)

| Contract | Address |
|---|---|
| SharedTest | 0x3c7Ac9aB86260C6eB1443817822D9679c9b54e40 |
| Pool proxy | 0xe8B93B0dd8803Dd96460250cB5dCE1b7A7194a12 |
| Lending proxy | 0xa8544a1fC60FFab49d6dA425935F29201cF31227 |
| DemoMiner | 0x08B6390dE08fdfA6399f9C1063D4F446830F7c99 |
| TEST-USDT | 0x228c095a5760e8ea2c206F8ECA4044f30077F068 |
| TEST-BEM | 0x6f7e41f2CB0436d1632DC73b2d5F554aFE8EFE63 |
| Vault beacon | 0x179618424Fc379c1CeDe5d597B5F26565a4F4Ca8 |

Open https://tapedefi.net/bsc-test/ in a wallet DApp browser with tBNB. Connect on chain 97. Get test assets grants 200 TEST-USDT, 100 TEST-BEM and one eligible mock NFT once per wallet for up to 1,000 wallets. Keep the wallet on chain 97. No deployment by users is required.

- The signer becomes both initial proxy owners, beacon owner, mock miner operator, price publisher and immutable recovery recipient. Use separate signers for production roles in a future audited design. Transferring proxy ownership alone does not transfer the other roles.
- The constructor grants the signer 600,000 TEST-USDT and 400,000 TEST-BEM. The pool separately holds 100,000 TEST-USDT for rewards and 100,000 for recoveries. Depositors alone supply lendable principal. Test tokens have no value.
- Approve and deposit 100, or approve your kit NFT and borrow up to 21 at a fresh accepted value of 30. Use Claim, then approve USDT to Pool and BEM to Lending before Repay. The UI fee ceiling adds one hour to cover confirmation delay. Only elapsed interest is charged. Refresh the fee approval if it expires.
- To test recovery, use another active position. Use a fresh report that puts accepted value at or below its original trigger, then execute recovery against its loan ID. No background keeper is running. Anyone can execute a valid recovery, but the NFT destination cannot be chosen by the caller.
- Each test deposit locks through the UTC calendar anniversary, clamping month ends. Earned USDT is principal × APR × months / 12. No early withdrawals. Annual rates in basis points are 591, 658, 675, 695. Changes to new rates do not affect existing deposits.
- Manual normalized capacity feed (see below). Quote lifetime one hour. Loan APR 800 bps, simple ACT/365, fixed origination price of 0.10 USDT per TEST-BEM (8 decimals) in the UI. Interest goes to the recovery wallet. Test rewards are funded independently. Do not infer a sustainable yield.
- setParams(ltvBps,aprBps) derives threshold = ltvBps + 1000. Both use opening accepted value. Ratios are strictly between 0 and 90%. Existing loan terms are saved. At 30 and 70%, a loan of 21 triggers at 24 inclusive. Test buyback uses max(current accepted value, principal), waives unpaid BEM interest and returns the excess over principal to the borrower. No forced repayment shortfall. The entire trigger price is reserved when opening. Insufficient reserves reject new loans. Backing also supports redemptions while principal remains out.
- Stale prices and emergency pause block new borrowing and recovery, not repayment. Closing attempts one final PoD claim. A failed upstream call does not block NFT release. Unsettled rewards after a failed call are not guaranteed. Previously received BEM stays claimable with claim(id,false).
- Pool and Lending use ERC1967 proxies with UUPS owner authorization. Vault proxies share a separate UpgradeableBeacon. UpgradeTest.sol is for local regression only. For every new release verify storage layout against the prior version, simulate with existing positions, and review permissions before upgradeToAndCall or beacon.upgradeTo. Proxies are initialized in one creation transaction. Mock assets and the deployment receipt contract are fixed fixtures.
- Integration events are Saved, Redeemed, Funded, Rate, Params, Quote, Opened, Closed, Claimed, Reward and Ready. Test dashboard reads deposits/positions by ID, pool totals and current parameters. Consult abi.json for field order. BSC mainnet fork, production ABI checks, external audit and explorer verification are outstanding.

## Capacity pricing on chain 97

[Proxy upgrade and first report](https://testnet.bscscan.com/tx/0xc8668dfbd08c43685cc6c4a2f2441d196563e6cdf2f1a2b62ad18ebdb16a23dc). Historical V2 release. Implementation 0xd04a6aa6462121e2cd2ce24dfa0f83310746e21e. V1 is retained for regression tests. Run node capacity.test.cjs to simulate the upgrade.

The owner supplies five sorted test sale prices in wei per effective BEM/day, BNB and BEM rates in micro USDT, liquidity and risk discounts in basis points, observation time in Unix seconds and a nonzero report digest. For report 1 the digest is keccak256 of UTF-8 JSON.stringify of parsed manual97.json. No real trades are claimed. Emit all inputs in Market. Ignore bids, asks, and unverified, self-dealing or anomalous trades. Off-chain screening, independence, timeliness and liquidity assessment remain operator responsibilities. Without five suitable samples call invalidate. Exclude suspect tokens with exclude(id,true). The contract requires positive inputs, samples within 25% of the median and observation age under one hour. These test filters and discounts need production validation.

Read valuation(tokenId) for current output in 1e-8 BEM/day, unit price, reference wei, accepted value, cap and trigger in micro USDT, report timestamp, FX, discounts, revision, usable flag and terms hash. Multiply daily production by median unit price, convert to USDT and subtract both discounts additively. Use borrowCapacity(tokenId,microUSDT,terms). The legacy initialFloor storage field now records opening accepted value. Recovery compares current accepted value with the frozen trigger. Missing data blocks borrowing and recovery only. Expiry never prevents repayment. Test miners report fixed simulated production. A real dynamic production adapter, verified market feed and independent review are needed for mainnet.

## Dynamic risk V3 · BSC testnet only

[Upgrade](https://testnet.bscscan.com/tx/0x2d8d46e5b0a2237466b513d6265894d9fe99f60b77d1307f844528c9becab12c) at the same Lending proxy 0xa8544a1fC60FFab49d6dA425935F29201cF31227. DynamicLending implementation 0xe7445326e349a30723dec93e48b63309cf491313. TestPoD 0x5D8cB9adeC388eA2cc38cbaB4E563C7CA9553fbE. The proxy upgrade did not publish a new report. TestPoD.configure and pools are test operator calls only. Default H and issuance are fixtures. TestPoD.inspect projects production for underwriting. DemoMiner.pending is a separate fixed-rate reward ledger. Simulated weight changes do not change TEST-BEM accrual.

Only an active verified miner with positive output is accepted. The loan fixes openingDaily and the trigger on creation. No top-ups. No unattended liquidation. Invalid state prompts review. Only a usable fresh valuation at or below the stored trigger permits public recover. The reserve pays settlement. The caller does not receive the NFT. The browser polls while visible every 45 seconds. Edit warnings in console.js for a 15% output decline or a 5% margin above trigger. Monitor scans positions in groups of six for this small test deployment. Index Opened events before scaling.

Run node dynamic.test.cjs for the local suite. To reproduce the read-only mainnet comparison, start Anvil with --fork-url <archive RPC> --chain-id 56 --fork-block-number 140966205 --no-mining, then run node pod.test.cjs. The page uses only pinned eth_call data. Reference inputs from https://tapeout.net/pod/pod-stats.json at that historical block were 1630141 H, 41297 H, 100 unverified bps and 8333333 atomic BEM per second. PodLens.dailyEmission returned 719999971200 atomic units. PoD.pending is the stored figure. PoD.pendingLive reverted. No mainnet signing, verified trade oracle or production custody adapter is enabled.

## Automatic BEM settlement · chain 97

[Beacon upgrade](https://testnet.bscscan.com/tx/0x59b6ff13bca4108aae6c2d32c1b6008ebd735d45ae9e2a5f3f180a59583d77eb) at 0x179618424Fc379c1CeDe5d597B5F26565a4F4Ca8 selects SettlementVault 0x8D8aC67AE5DDE203fb0349827cB8D448c6c8056c. The pool and lending proxies are unchanged. Run node cmpVault.cjs to check the original seven storage fields and node dynamic.test.cjs to exercise the upgrade. A fresh standalone Sandbox still uses the original beacon implementation until the beacon owner upgrades it.

On repayment, release attempts the final mining claim, returns the NFT and pays the available BEM to the recorded borrower. Verify Reward and the BEM transfer in the receipt. RewardDeferred indicates a transfer failure. Existing balances and failed payouts remain accessible to the borrower through claim(id,false) after closure. Released vaults cannot collect new production. The website enables withdrawals only for a positive balance and checks deposit maturity against chain time.

## Isolated risk lab on BSC Testnet (97)

Open /bsc-test/admin/ without connecting a wallet to inspect the latest state and first drill receipts. Only the designated lab operator can run scenarios. No public deposits. This lab has independent proxy storage, reserves, mock NFT, mining data, prices and tokens. Do not transfer funds to it. It tests the lending implementation with controlled inputs. It cannot verify production TapeOut data or market liquidity.

MinutePool uses the same rates and simple interest amounts as 1, 3, 6 and 12 months, but only its operator fixture uses 1, 3, 6 and 12 minute locks. It inherits Pool.redeem. The ordinary test pool is unchanged.

Run npm ci, npm run build and node lab.test.cjs for the local scenario suite. The deployment addresses are in admin/deployment.json. The first run is recorded in admin/evidence.json. The test console never asks for a private key.

Run node verify-lab.cjs with optional RPC97 for a read-only check of the deployment, 24 transactions and 15 on-chain flags. This compares transfer logs, openings, repayment, recovery, accelerated rates and redemption amounts. The first loan used a quote already 3,555 seconds old with a 3,600-second validity window. The drill used a static call at exactly 40.300308 and a mined recovery at 39. Recovery in this implementation charges no BEM interest. Normal repayment does. A static call has no transaction hash.
