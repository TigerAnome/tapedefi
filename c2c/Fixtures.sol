// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "./Match.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
contract TestUSD is ERC20 {
    constructor() ERC20("TEST ONLY","tUSD"){_mint(msg.sender,100000 ether);}
}
contract TestMiner is ERC721 {
    constructor() ERC721("Test miner","tNFT"){for(uint i=1;i<=8;i++)_mint(msg.sender,i);}
}
contract TestRisk is IRisk {
    address immutable operator=msg.sender;
    address immutable collection;
    constructor(address a){collection=a;}
    struct Observation {uint256 value;uint256 until;bool active;}
    mapping(uint256=>Observation) public observed;
    event Updated(uint id,uint value,uint until,bool active);
    function set(uint id,uint value,uint until,bool active) external {
        require(msg.sender==operator);
        observed[id]=Observation(value,until,active);
        emit Updated(id,value,until,active);
    }
    function approvedValue(address a,uint id) external view returns(uint){
        Observation memory o=observed[id];
        return a==collection && o.active && block.timestamp<o.until ? o.value : 0;
    }
}
