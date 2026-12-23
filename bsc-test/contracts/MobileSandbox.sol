// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Sandbox.sol";

contract MobileSandbox {
    Pool public immutable pool;
    Lending public immutable lending;
    SmallMiner public immutable miner;
    TestCoin public immutable usdt;
    TestCoin public immutable bem;
    UpgradeableBeacon public immutable beacon;
    event Ready(address pool,address lending,address miner,address usdt,address bem,address beacon);
    constructor(address admin,address poolImpl,address lendingImpl){
        require(admin!=address(0));
        require(block.chainid==97 || block.chainid==31337,"wrong chain");
        usdt=new TestCoin("TEST-USDT",6,address(this),1000000e6);
        bem=new TestCoin("TEST-BEM",8,address(this),1000000e8);
        miner=new SmallMiner(admin,bem);
        bem.transfer(address(miner),500000e8);bem.transfer(admin,500000e8);
        beacon=new UpgradeableBeacon(address(new MinerVault()),admin);
        lending=Lending(address(new ERC1967Proxy(lendingImpl,"")));
        pool=Pool(address(new ERC1967Proxy(poolImpl,abi.encodeCall(Pool.initialize,(admin,usdt,address(lending))))));
        lending.initialize(admin,pool,miner,bem,miner,address(beacon));
        usdt.approve(address(pool),200000e6);
        pool.fund(100000e6,100000e6);
        usdt.transfer(admin,800000e6);
        emit Ready(address(pool),address(lending),address(miner),address(usdt),address(bem),address(beacon));
    }
}
