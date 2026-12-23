// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20,IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable2StepUpgradeable} from "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {ReentrancyGuardUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";

/// Candidate only. Single capped, fully prefunded savings period. No loan drawdowns.
contract FlexibleSavings is Ownable2StepUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    using SafeERC20 for IERC20;
    function asset() public view virtual returns(IERC20){return IERC20(0x55d398326f99059fF775485246999027B3197955);}
    function _network() internal view virtual returns(bool){return block.chainid==56;}
    uint256 public constant APR_BPS=300;
    uint256 private constant SCALE=365 days*10000;
    struct Account { uint256 balance; uint256 last; uint256 scaledCreditPlusOne; }
    mapping(address=>Account) public accounts;
    uint256 public principal;
    uint256 public cap;
    uint256 public end;
    uint256 public reserve;
    bool public paused;
    event Funded(uint256 amount,uint256 cap,uint256 end);
    event Deposited(address indexed user,uint256 amount);
    event Withdrawn(address indexed user,uint256 amount);
    event InterestPaid(address indexed user,uint256 amount);
    event Paused(bool state);

    constructor(){_disableInitializers();}
    function initialize(address governance) external initializer {
        require(_network() && governance.code.length>0,"BSC/governance");
        require(IERC20Metadata(address(asset())).decimals()==18,"asset");
        __Ownable_init(governance);
        __Ownable2Step_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        paused=true;
    }
    function kind() external pure returns(bytes32){return keccak256("TAPEDEFI.FLEX.1");}
    function _authorizeUpgrade(address candidate) internal view override onlyOwner {
        require(paused && FlexibleSavings(candidate).kind()==keccak256("TAPEDEFI.FLEX.1"),"pause/type");
    }
    function renounceOwnership() public pure override {revert("two-step transfer only");}
    function transferOwnership(address next) public override onlyOwner {
        require(next.code.length>0,"governance contract");
        super.transferOwnership(next);
    }
    function setPaused(bool state) external onlyOwner {paused=state;emit Paused(state);}
    function budget(uint256 limit,uint256 duration) public pure returns(uint256){
        require(limit>0 && limit<=type(uint128).max && duration>0 && duration<=365 days,"bounds");
        return (limit*APR_BPS*duration+SCALE-1)/SCALE;
    }
    // Fund the worst case before explicitly unpausing. No withdrawal of the sponsor reserve.
    function start(uint256 limit,uint256 duration) external onlyOwner nonReentrant {
        require(end==0 && paused,"already started or not paused");
        reserve=budget(limit,duration);
        cap=limit;
        end=block.timestamp+duration;
        _pull(reserve);
        emit Funded(reserve,limit,end);
    }
    function _pull(uint256 amount) private {
        uint256 beforeBalance=asset().balanceOf(address(this));
        asset().safeTransferFrom(msg.sender,address(this),amount);
        require(asset().balanceOf(address(this))==beforeBalance+amount,"transfer");
    }
    function _now() private view returns(uint256){return block.timestamp<end?block.timestamp:end;}
    function _scaled(Account storage a) private view returns(uint256){
        // Keep the accounting slot initialized after claiming. Preserve fractional wei.
        uint256 prior=a.scaledCreditPlusOne;
        return a.balance*APR_BPS*(_now()-a.last)+(prior==0 ? 0 : prior-1);
    }
    function earned(address user) external view returns(uint256){
        Account storage a=accounts[user];
        return _scaled(a)/SCALE;
    }
    function _sync(Account storage a) private {
        uint256 accrued=_scaled(a);
        a.scaledCreditPlusOne=accrued+1;
        a.last=_now();
    }
    function _receivePrincipal(uint256 amount) internal virtual {_pull(amount);}
    function _returnPrincipal(uint256 amount) internal virtual {asset().safeTransfer(msg.sender,amount);}
    function deposit(uint256 amount,uint256 expectedEnd) external nonReentrant {
        require(!paused && expectedEnd==end && block.timestamp<end,"closed");
        require(amount>0 && amount<=cap-principal,"limit");
        Account storage a=accounts[msg.sender];
        _sync(a);
        a.balance+=amount;
        principal+=amount;
        _receivePrincipal(amount);
        emit Deposited(msg.sender,amount);
    }
    function withdraw(uint256 amount) external nonReentrant {
        Account storage a=accounts[msg.sender];
        require(amount>0 && amount<=a.balance,"amount");
        _sync(a);
        principal-=amount;
        a.balance-=amount;
        _returnPrincipal(amount);
        emit Withdrawn(msg.sender,amount);
    }
    function claim() external nonReentrant {
        Account storage a=accounts[msg.sender];
        _sync(a);
        uint256 amount=(a.scaledCreditPlusOne-1)/SCALE;
        require(amount>0,"no interest");
        a.scaledCreditPlusOne-=amount*SCALE;
        reserve-=amount;
        asset().safeTransfer(msg.sender,amount);
        emit InterestPaid(msg.sender,amount);
    }
}
