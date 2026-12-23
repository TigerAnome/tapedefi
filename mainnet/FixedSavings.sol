// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20,IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";

library Calendar {
    function daysIn(uint y,uint m) internal pure returns(uint){
        if(m==2) return y%4==0 && (y%100!=0 || y%400==0) ? 29 : 28;
        return m==4||m==6||m==9||m==11 ? 30 : 31;
    }
    function maturity(uint t,uint months) internal pure returns(uint){
        uint d=t/1 days;
        uint y=1970;
        while(true){
            uint n=337+daysIn(y,2);
            if(d<n) break;
            d-=n; ++y;
        }
        uint m=1;
        while(d>=daysIn(y,m)){d-=daysIn(y,m);++m;}
        for(uint i;i<months;++i){
            t+=daysIn(y,m)*1 days;
            if(++m==13){m=1;++y;}
        }
        uint max=daysIn(y,m);
        return d<max?t:t-(d+1-max)*1 days;
    }
}


contract FixedSavings is Ownable2StepUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    using SafeERC20 for IERC20;
    struct Position {
        address user;
        uint256 principal;
        uint256 start;
        uint256 maturity;
        uint256 totalInterest;
        uint256 claimed;
        bool closed;
    }
    mapping(uint256=>Position) public positions;
    uint256 public count;
    uint256 public principal;
    uint256 public available;
    uint256 public due;
    uint256 public cap;
    bool public paused;
    event Funded(uint256 amount);
    event Opened(uint256 indexed id,address indexed user,uint256 amount,uint256 months,uint256 maturity,uint256 totalInterest);
    event Claimed(uint256 indexed id,uint256 amount);
    event Redeemed(uint256 indexed id,uint256 principal,uint256 remainingInterest);
    event Paused(bool state);
    function asset() public view virtual returns(IERC20){return IERC20(0x55d398326f99059fF775485246999027B3197955);}
    function _network() internal view virtual returns(bool){return block.chainid==56;}
    constructor(){_disableInitializers();}
    function initialize(address governance,uint256 limit) external initializer {
        require(_network() && governance.code.length>0,"BSC/governance");
        require(IERC20Metadata(address(asset())).decimals()==18,"asset");
        __Ownable_init(governance);
        __Ownable2Step_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        require(limit>0 && limit<=type(uint128).max,"cap");
        cap=limit;
        paused=true;
    }
    function kind() external pure returns(bytes32){return keccak256("TAPEDEFI.FIXED.1");}
    function _authorizeUpgrade(address candidate) internal view override onlyOwner {
        require(paused && FixedSavings(candidate).kind()==keccak256("TAPEDEFI.FIXED.1"),"pause/type");
    }
    function renounceOwnership() public pure override {revert("two-step transfer only");}
    function transferOwnership(address next) public override onlyOwner {
        require(next.code.length>0,"governance contract");
        super.transferOwnership(next);
    }
    function setPaused(bool state) external onlyOwner {paused=state;emit Paused(state);}
    function _pull(uint256 amount) private {
        uint256 beforeBalance=asset().balanceOf(address(this));
        asset().safeTransferFrom(msg.sender,address(this),amount);
        require(asset().balanceOf(address(this))==beforeBalance+amount,"transfer");
    }
    function fund(uint256 amount) external onlyOwner nonReentrant {
        require(amount>0,"empty");
        _pull(amount);
        available+=amount;
        emit Funded(amount);
    }
    function rate(uint256 months) public pure returns(uint256){
        if(months==1)return 591;
        if(months==3)return 658;
        if(months==6)return 675;
        if(months==12)return 695;
        revert("term");
    }
    function _maturity(uint256 months) internal view virtual returns(uint256){
        return Calendar.maturity(block.timestamp,months);
    }
    function _receivePrincipal(uint256 amount) internal virtual {_pull(amount);}
    function _returnPrincipal(uint256 amount) internal virtual {asset().safeTransfer(msg.sender,amount);}
    function deposit(uint256 amount,uint256 months,uint256 expectedBps) external nonReentrant returns(uint256 id){
        require(!paused && amount>0 && amount<=cap-principal,"paused/amount");
        require(rate(months)==expectedBps,"rate changed");
        uint256 reward=amount*expectedBps*months/120000;
        require(reward>0 && reward<=available,"interest budget");
        uint256 end=_maturity(months);
        require(end>block.timestamp,"duration");
        available-=reward;
        due+=reward;
        principal+=amount;
        id=++count;
        positions[id]=Position(msg.sender,amount,block.timestamp,end,reward,0,false);
        _receivePrincipal(amount);
        emit Opened(id,msg.sender,amount,months,end,reward);
    }
    // Round the cumulative entitlement down once. Redemption settles every unpaid wei.
    function claimable(uint256 id) public view returns(uint256){
        Position storage p=positions[id];
        if(p.closed || p.user==address(0))return 0;
        uint256 earned=block.timestamp>=p.maturity ? p.totalInterest :
            p.totalInterest*(block.timestamp-p.start)/(p.maturity-p.start);
        return earned-p.claimed;
    }
    function claim(uint256 id) external nonReentrant {
        Position storage p=positions[id];
        require(p.user==msg.sender,"owner");
        uint256 amount=claimable(id);
        require(amount>0,"empty");
        p.claimed+=amount;
        due-=amount;
        asset().safeTransfer(msg.sender,amount);
        emit Claimed(id,amount);
    }
    function redeem(uint256 id) external nonReentrant {
        Position storage p=positions[id];
        require(p.user==msg.sender && !p.closed && block.timestamp>=p.maturity,"locked/closed");
        uint256 rest=p.totalInterest-p.claimed;
        p.closed=true;
        p.claimed=p.totalInterest;
        principal-=p.principal;
        due-=rest;
        _returnPrincipal(p.principal);
        if(rest>0)asset().safeTransfer(msg.sender,rest);
        emit Redeemed(id,p.principal,rest);
    }
}
