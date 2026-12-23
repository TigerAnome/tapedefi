// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {CapacityLending} from "./CapacityLending.sol";
import {IMining} from "./Lending.sol";

// Isolated simulation. Only risk projections change, never the reward ledger.
contract TestPoD {
    address public immutable operator;
    IMining public immutable collection;
    uint public emission=7200e8;
    uint public verified=1630053;
    uint public unverified=41297;
    uint public unverifiedBps=100;
    bool public offline;
    struct Stats {
        uint status; bool optimal; uint nandBurn; uint latchBurn; uint bonus;
        uint verifWeight; uint unverWeight; uint daily;
    }
    mapping(uint=>Stats) private custom;
    mapping(uint=>bool) private configured;
    event Pools(uint daily,uint v,uint u,uint bps,bool down);
    event Weight(uint indexed id,Stats stats);
    modifier admin(){require(msg.sender==operator);_;}
    constructor(address nft,address adminAccount){collection=IMining(nft);operator=adminAccount;}
    function pools(uint daily,uint v,uint u,uint bps,bool down) external admin {
        require(daily<=1e18 && v<=1e30 && u<=1e30 && bps<=10000);
        emission=daily;verified=v;unverified=u;unverifiedBps=bps;offline=down;
        emit Pools(daily,v,u,bps,down);
    }
    // 0 idle, 1 active, 2 revoked, 3 cooling, 4 stopped
    function configure(uint id, Stats calldata s) external admin {
        require(s.status<=4 && s.daily==0 && s.verifWeight<=1e30 && s.unverWeight<=1e30);
        custom[id]=s;configured[id]=true;emit Weight(id,s);
    }
    function inspect(uint id) external view returns(Stats memory s) {
        require(!offline,"monitor offline");
        if(configured[id])s=custom[id];
        else s=Stats(1,false,3,0,0,3,0,0);
        if(!collection.eligible(id))s.status=4;
        if(s.status!=1){s.verifWeight=0;s.unverWeight=0;return s;}
        require(verified>0 && s.verifWeight<=verified && s.unverWeight<=unverified,"invalid pools");
        s.daily=emission*(10000-unverifiedBps)*s.verifWeight/(10000*verified);
        if(s.unverWeight>0)s.daily+=emission*unverifiedBps*s.unverWeight/(10000*unverified);
    }
}

contract DynamicLending is CapacityLending {
    TestPoD public monitor;
    mapping(uint=>uint) public openingDaily;
    function initDynamic() external onlyOwner reinitializer(3) {
        require(block.chainid==97 || block.chainid==31337);
        monitor=new TestPoD(address(miner),owner());
    }
    function _output(uint id) internal view override returns(uint) {
        TestPoD.Stats memory s=monitor.inspect(id);
        return s.status==1 && s.verifWeight!=0 && s.unverWeight==0 ? s.daily : 0;
    }
    function _snapshot(uint id,uint daily) internal override {openingDaily[id]=daily;}
}
