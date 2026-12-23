// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {UpgradeableBeacon} from "@openzeppelin/contracts/proxy/beacon/UpgradeableBeacon.sol";
import {Pool} from "./Pool.sol";
import {Lending,MinerVault,IMining} from "./Lending.sol";

contract TestCoin is ERC20 {
    uint8 private immutable places;
    constructor(string memory ticker,uint8 precision,address to,uint supply) ERC20(ticker,ticker){
        places=precision;_mint(to,supply);
    }
    function decimals() public view override returns(uint8){return places;}
}
contract SmallMiner is ERC721, IMining {
    address public immutable operator;
    TestCoin public immutable reward;
    mapping(uint=>bool) public eligible;
    mapping(uint=>uint) public last;
    mapping(uint=>uint) public daily;
    constructor(address admin,TestCoin coin) ERC721("Demo Small Miner","TEST-NFT"){
        operator=admin;reward=coin;
    }
    function mint(address user,uint id,uint units,bool verified,bool running) external {
        require(msg.sender==operator && units<=1e8);
        daily[id]=units;eligible[id]=verified && running && units>0;last[id]=block.timestamp;
        _mint(user,id);
    }
    function stop(uint id) external {
        require(msg.sender==operator);
        if(pending(id)>0) claim(id);
        eligible[id]=false;
    }
    function pending(uint id) public view returns(uint){
        return eligible[id]?daily[id]*(block.timestamp-last[id])/1 days:0;
    }
    function claim(uint id) public {
        uint n=pending(id); require(n>0,"no rewards");
        last[id]=block.timestamp;require(reward.transfer(ownerOf(id),n));
    }
}

// All components initialized atomically. No deployer private key or external signer service.
contract Sandbox {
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
        miner=new SmallMiner(msg.sender,bem);
        bem.transfer(address(miner),500000e8);bem.transfer(msg.sender,500000e8);
        beacon=new UpgradeableBeacon(address(new MinerVault()),msg.sender);
        lending=Lending(address(new ERC1967Proxy(address(new Lending()),"")));
        pool=Pool(address(new ERC1967Proxy(address(new Pool()),abi.encodeCall(Pool.initialize,(msg.sender,usdt,address(lending))))));
        lending.initialize(msg.sender,pool,miner,bem,miner,address(beacon));
        usdt.approve(address(pool),200000e6);
        pool.fund(100000e6,100000e6);
        usdt.transfer(msg.sender,800000e6);
        emit Ready(address(pool),address(lending),address(miner),address(usdt),address(bem),address(beacon));
    }
}
