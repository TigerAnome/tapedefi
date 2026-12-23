// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Lending} from "./Lending.sol";

interface IDaily { function daily(uint id) external view returns(uint); }

// Testnet only. Operator attests pre-screened samples, not a production oracle.
contract CapacityLending is Lending {
    uint public unitPrice; // wei per 1 BEM/day
    uint public fx; // micro USDT per BNB
    uint public liquidityCut;
    uint public riskCut;
    uint public revision;
    mapping(uint=>bool) public excluded;
    event Market(uint indexed revision,uint observed,uint[5] sortedSales,uint bnbUSDT,uint bemUSDT,uint liquidityBps,uint riskBps,bytes32 indexed source);
    event Exclusion(uint indexed tokenId,bool blocked);
    event Underwritten(uint indexed loan,uint indexed revision,uint daily,uint accepted);
    event Invalidated(uint indexed revision);
    struct Value {
        uint daily; uint unit; uint referenceWei; uint accepted; uint maxLoan; uint trigger;
        uint observed; uint bnbUSDT; uint liquidity; uint risk; uint rev; bool usable; bytes32 terms;
    }
    function quote(uint,uint) external pure override {revert("capacity feed only");}
    function limit() public pure override returns(uint){revert("specific NFT required");}
    function borrow(uint,uint,uint,uint,uint,uint) external pure override returns(uint){revert("use borrowCapacity");}
    function fresh() public view override returns(bool){
        return unitPrice>0 && quotedAt>0 && block.timestamp<quotedAt+1 hours;
    }
    function invalidate() external onlyOwner {
        unitPrice=0; floor=0;emit Invalidated(++revision);
    }
    function exclude(uint tokenId,bool blocked) external onlyOwner {
        excluded[tokenId]=blocked;emit Exclusion(tokenId,blocked);
    }
    // Five qualifying trades normalized off-chain. No order-book asks or bids.
    function publish(uint[5] calldata sales,uint bnbUSDT,uint bemUSDT,uint liq,uint risk,uint observed,bytes32 source) external onlyOwner {
        require(source!=0 && observed>quotedAt && observed<=block.timestamp && block.timestamp<observed+1 hours,"stale report");
        require(bnbUSDT>0 && bnbUSDT<=1e15 && bemUSDT>0 && bemUSDT<=1e15 && liq+risk<10000,"inputs");
        require(sales[0]>0 && sales[4]<=1e25,"invalid samples");
        for(uint i=1;i<5;++i)require(sales[i]>=sales[i-1],"sort samples");
        uint mid=sales[2];
        require(sales[0]*4>=mid*3 && sales[4]*4<=mid*5,"outlier");
        floor=0;unitPrice=mid;fx=bnbUSDT;bemPrice=bemUSDT;quotedAt=observed;
        liquidityCut=liq;riskCut=risk;
        emit Market(++revision,observed,sales,bnbUSDT,bemUSDT,liq,risk,source);
    }
    function _output(uint id) internal view virtual returns(uint){return IDaily(address(pod)).daily(id);}
    function _snapshot(uint,uint) internal virtual {}
    function valuation(uint tokenId) public view returns(Value memory v){
        v.observed=quotedAt;v.unit=unitPrice;v.bnbUSDT=fx;v.liquidity=liquidityCut;v.risk=riskCut;v.rev=revision;
        if(!pod.eligible(tokenId)||excluded[tokenId])return v;
        v.daily=_output(tokenId);
        if(v.daily==0 || v.daily>1e8 || !fresh() || paused)return v;
        v.referenceWei=v.daily*unitPrice/1e8;
        v.accepted=v.referenceWei*fx*(10000-liquidityCut-riskCut)/1e22;
        v.maxLoan=v.accepted*ltv/10000;v.trigger=v.accepted*threshold/10000;
        v.usable=v.maxLoan>0;
        v.terms=keccak256(abi.encode(tokenId,revision,v.daily,v.accepted,ltv,threshold,apr,bemPrice));
    }
    function borrowCapacity(uint tokenId,uint amount,bytes32 terms) external nonReentrant returns(uint id){
        Value memory v=valuation(tokenId);
        require(v.usable && v.terms==terms,"refresh valuation");
        id=_open(tokenId,amount,v.accepted);
        require(valuation(tokenId).terms==terms,"output changed");
        _snapshot(id,v.daily);
        emit Underwritten(id,revision,v.daily,v.accepted);
    }
    function recover(uint id) external override nonReentrant {
        Loan storage p=positions[id];
        require(p.status==State.Active,"inactive");
        Value memory v=valuation(p.tokenId);
        require(v.usable && v.accepted<=p.trigger,"not recoverable");
        _settle(id,p,v.accepted);
    }
}
