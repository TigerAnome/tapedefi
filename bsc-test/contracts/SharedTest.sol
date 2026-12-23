// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Sandbox.sol";

// Test-only starter assets. No payment or external token approval.
contract DemoMiner is SmallMiner {
    TestCoin immutable dollars;
    mapping(address=>uint) public starter;
    uint private next=100000;
    constructor(address admin,TestCoin coin,TestCoin usd) SmallMiner(admin,coin){ dollars=usd; }
    function getKit() external {
        require(block.chainid==97 || block.chainid==31337);
        require(starter[msg.sender]==0 && next<101000,"one kit per test wallet");
        uint id=++next;
        starter[msg.sender]=id;
        daily[id]=870000;eligible[id]=true;last[id]=block.timestamp;
        _mint(msg.sender,id);
        require(dollars.transfer(msg.sender,200e6) && reward.transfer(msg.sender,100e8));
    }
}

contract SharedTest {
    Pool public immutable pool;
    Lending public immutable lending;
    SmallMiner public immutable miner;
    TestCoin public immutable usdt;
    TestCoin public immutable bem;
    UpgradeableBeacon public immutable beacon;
    event Ready(address pool,address lending,address miner,address usdt,address bem,address beacon);
    constructor(){
        require(block.chainid==97 || block.chainid==31337,"wrong chain");
        usdt=new TestCoin("TEST-USDT",6,address(this),1000000e6);
        bem=new TestCoin("TEST-BEM",8,address(this),1000000e8);
        miner=new DemoMiner(msg.sender,bem,usdt);
        bem.transfer(address(miner),600000e8);bem.transfer(msg.sender,400000e8);
        beacon=new UpgradeableBeacon(address(new MinerVault()),msg.sender);
        lending=Lending(address(new ERC1967Proxy(address(new Lending()),"")));
        pool=Pool(address(new ERC1967Proxy(address(new Pool()),abi.encodeCall(Pool.initialize,(msg.sender,usdt,address(lending))))));
        lending.initialize(msg.sender,pool,miner,bem,miner,address(beacon));
        usdt.approve(address(pool),200000e6);
        pool.fund(100000e6,100000e6);
        usdt.transfer(address(miner),200000e6);
        usdt.transfer(msg.sender,600000e6);
        emit Ready(address(pool),address(lending),address(miner),address(usdt),address(bem),address(beacon));
    }
}
