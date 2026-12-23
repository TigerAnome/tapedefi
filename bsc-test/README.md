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
- Approve and deposit 100, or approve your kit NFT and borrow up to 21 at a fresh test floor of 30. Use Claim, then approve USDT to Pool and BEM to Lending before Repay. The UI fee ceiling adds one hour to cover confirmation delay. Only elapsed interest is charged. Refresh the fee approval if it expires.
- To test recovery, use another active position. Publish 24 and execute recovery against its loan ID. No background keeper is running. Anyone can execute a valid recovery, but the NFT destination cannot be chosen by the caller.
- Each test deposit locks through the UTC calendar anniversary, clamping month ends. Earned USDT is principal × APR × months / 12. No early withdrawals. Annual rates in basis points are 591, 658, 675, 695. Changes to new rates do not affect existing deposits.
- Manual eligible-miner floor in USDT (6 decimals). Quote lifetime one hour. Loan APR 800 bps, simple ACT/365, fixed origination price of 0.10 USDT per TEST-BEM (8 decimals) in the UI. Interest goes to the recovery wallet. Test rewards are funded independently. Do not infer a sustainable yield.
- setParams(ltvBps,aprBps) derives threshold = ltvBps + 1000. Both use initial floor. Ratios are strictly between 0 and 90%. Existing loan terms are saved. At 30 and 70%, a loan of 21 triggers at 24 inclusive. Test buyback uses max(current floor, principal), waives unpaid BEM interest and returns the excess over principal to the borrower. No forced repayment shortfall. The entire trigger price is reserved when opening. Insufficient reserves reject new loans. Backing also supports redemptions while principal remains out.
- Stale prices and emergency pause block new borrowing and recovery, not repayment. Closing attempts one final PoD claim. A failed upstream call does not block NFT release. Unsettled rewards after a failed call are not guaranteed. Previously received BEM stays claimable with claim(id,false).
- Pool and Lending use ERC1967 proxies with UUPS owner authorization. Vault proxies share a separate UpgradeableBeacon. UpgradeTest.sol is for local regression only. For every new release verify storage layout against the prior version, simulate with existing positions, and review permissions before upgradeToAndCall or beacon.upgradeTo. Proxies are initialized in one creation transaction. Mock assets and the deployment receipt contract are fixed fixtures.
- Integration events are Saved, Redeemed, Funded, Rate, Params, Quote, Opened, Closed, Claimed, Reward and Ready. Test dashboard reads deposits/positions by ID, pool totals and current parameters. Consult abi.json for field order. BSC mainnet fork, production ABI checks, external audit and explorer verification are outstanding.
