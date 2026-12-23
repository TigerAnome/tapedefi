// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IERC20,SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

abstract contract TestModule is Ownable2StepUpgradeable, ReentrancyGuardUpgradeable, UUPSUpgradeable {
    constructor(){ _disableInitializers(); }
    function init(address admin) internal onlyInitializing {
        require(block.chainid==97 || block.chainid==31337,"test only");
        __Ownable_init(admin);
        __Ownable2Step_init();
        __ReentrancyGuard_init();
        __UUPSUpgradeable_init();
    }
    function kind() public pure virtual returns(bytes32);
    function _authorizeUpgrade(address next) internal view override onlyOwner {
        require(TestModule(next).kind()==kind(),"wrong module");
    }
    function renounceOwnership() public pure override { revert("use two-step transfer"); }
}

// UTC calendar months. Clamp end-of-month to the last day of the target month.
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

contract Pool is TestModule {
    using SafeERC20 for IERC20;
    struct Deposit {address user; uint amount; uint start; uint end; uint apr; uint yield; bool paid;}
    IERC20 public usdt;
    address public manager;
    uint public principal;
    uint public interestDue;
    uint public outstanding;
    uint public freeYield;
    uint public freeBackstop;
    uint public lockedBackstop;
    uint public count;
    mapping(uint=>Deposit) public deposits;
    mapping(uint=>uint) public backing;
    mapping(uint=>uint) public loans;
    mapping(uint=>uint) public rates;
    event Saved(uint indexed id,address indexed user,uint amount,uint end,uint apr,uint yield);
    event Redeemed(uint indexed id,uint total);
    event Funded(address indexed sender,uint rewards,uint recovery);
    event Rate(uint months,uint apr);
    function kind() public pure override returns(bytes32){return keccak256("TAPEDEFI.POOL");}
    function initialize(address admin,IERC20 asset,address lending) external initializer {
        init(admin);
        require(address(asset).code.length>0 && lending!=address(0));
        usdt=asset;manager=lending;
        rates[1]=591; rates[3]=658; rates[6]=675; rates[12]=695;
    }
    modifier onlyManager(){require(msg.sender==manager,"manager");_;}
    function setRate(uint months,uint apr) external onlyOwner {
        require(rates[months]!=0 && apr>0 && apr<=3000);
        rates[months]=apr;emit Rate(months,apr);
    }
    // Sponsor grants, separate from deposits. No admin drain.
    function fund(uint rewards,uint recovery) external nonReentrant {
        usdt.safeTransferFrom(msg.sender,address(this),rewards+recovery);
        freeYield+=rewards; freeBackstop+=recovery;
        emit Funded(msg.sender,rewards,recovery);
    }
    function deposit(uint amount,uint months) external nonReentrant returns(uint id){
        uint apr=rates[months];
        require(apr>0 && amount>0,"term/amount");
        uint reward=amount*apr*months/120000;
        require(reward>0 && reward<=freeYield,"reward budget");
        uint end=Calendar.maturity(block.timestamp,months);
        usdt.safeTransferFrom(msg.sender,address(this),amount);
        freeYield-=reward;interestDue+=reward;principal+=amount;
        id=++count;
        deposits[id]=Deposit(msg.sender,amount,block.timestamp,end,apr,reward,false);
        emit Saved(id,msg.sender,amount,end,apr,reward);
    }
    function accrued(uint id) external view returns(uint){
        Deposit storage d=deposits[id];
        return block.timestamp>=d.end?d.yield:d.yield*(block.timestamp-d.start)/(d.end-d.start);
    }
    function redeem(uint id) external nonReentrant {
        Deposit storage d=deposits[id];
        require(msg.sender==d.user && !d.paid && block.timestamp>=d.end,"locked/paid");
        d.paid=true;principal-=d.amount;interestDue-=d.yield;
        usdt.safeTransfer(d.user,d.amount+d.yield);
        emit Redeemed(id,d.amount+d.yield);
    }
    function lend(uint id,address to,uint amount,uint cover) external onlyManager nonReentrant {
        require(amount>0 && loans[id]==0 && outstanding+amount<=principal,"liquidity");
        require(cover>=amount && cover<=freeBackstop,"recovery budget");
        loans[id]=amount;outstanding+=amount;
        backing[id]=cover;freeBackstop-=cover;lockedBackstop+=cover;
        usdt.safeTransfer(to,amount);
    }
    // The locked grant covers each outstanding principal even if every saver exits.
    function settle(uint id,address user,bool buyback,uint payout) external onlyManager nonReentrant {
        uint debt=loans[id]; uint cover=backing[id];
        require(debt>0 && payout<=cover-debt);
        delete loans[id];delete backing[id];
        outstanding-=debt;lockedBackstop-=cover;
        if(buyback){
            freeBackstop+=cover-debt-payout;
            if(payout>0)usdt.safeTransfer(user,payout);
        }else{
            freeBackstop+=cover;
            usdt.safeTransferFrom(user,address(this),debt);
        }
    }
}
