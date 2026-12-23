// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./PrincipalVault.sol";

/// V2 candidate for the existing proxy. Preserve the original field order.
/// hot and coldDue are booked amounts. Use liquidity() for live coverage.
contract PrincipalVaultV2 is Ownable2StepUpgradeable,UUPSUpgradeable,ReentrancyGuardUpgradeable {
    using SafeERC20 for IERC20;
    IERC20 public constant token=IERC20(0x55d398326f99059fF775485246999027B3197955);
    address public coldSafe;
    address public flexible;
    address public fixedTerm;
    address public lender;
    uint256 public loanCap;
    uint256 public hot;
    uint256 public coldDue;
    uint256 public outstanding;
    mapping(address=>uint256) public book;
    bool public paused;
    event Split(address indexed pool,address indexed user,uint256 amount,uint256 toSafe,uint256 retained);
    event Returned(address indexed pool,address indexed user,uint256 amount);
    event DirectLiquidityUsed(uint256 amount);
    event CreditLine(address indexed lender,uint256 cap);
    event Drawn(address indexed borrower,uint256 amount);
    event Repaid(address indexed payer,uint256 amount);
    event Pause(bool state);
    error RefillRequired(uint256 requested,uint256 liquid);
    constructor(){_disableInitializers();}
    function initialize(address governance,address safe,address flex,address term) external initializer {
        require(block.chainid==56 && IERC20Metadata(address(token)).decimals()==18);
        require(governance.code.length>0 && safe.code.length>0 && ISafeThreshold(safe).getThreshold()>=2);
        require(flex!=term && flex!=safe && term!=safe && address(this)!=safe);
        _check(flex,governance);
        _check(term,governance);
        __Ownable_init(governance);
        __Ownable2Step_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        coldSafe=safe;flexible=flex;fixedTerm=term;paused=true;
    }
    function _check(address pool,address governance) private view {
        ISavingsBook p=ISavingsBook(pool);
        require(p.owner()==governance && p.paused() && p.principal()==0 && p.vault()==address(0) && p.asset()==token);
    }
    function _authorizeUpgrade(address) internal view override onlyOwner {require(paused);}
    function renounceOwnership() public pure override {revert();}
    function transferOwnership(address next) public override onlyOwner {
        require(next.code.length>0);super.transferOwnership(next);
    }
    function setPaused(bool state) external onlyOwner {paused=state;emit Pause(state);}
    modifier onlyPool(){require(msg.sender==flexible || msg.sender==fixedTerm);_;}
    function _pull(address from,uint256 amount) private {
        require(from!=coldSafe);
        uint256 balance=token.balanceOf(address(this));
        token.safeTransferFrom(from,address(this),amount);
        require(token.balanceOf(address(this))==balance+amount);
    }
    function split(address user,uint256 amount) external onlyPool nonReentrant {
        require(!paused && amount>0 && ISafeThreshold(coldSafe).getThreshold()>=2);
        uint256 cold=amount*7/10;
        book[msg.sender]+=amount;hot+=amount-cold;coldDue+=cold;
        // Both transfers debit the depositor directly under one exact vault allowance.
        require(user!=coldSafe && user!=address(this));
        if(cold>0){
            uint256 beforeSafe=token.balanceOf(coldSafe);
            token.safeTransferFrom(user,coldSafe,cold);
            require(token.balanceOf(coldSafe)==beforeSafe+cold,"treasury receipt");
        }
        _pull(user,amount-cold);
        emit Split(msg.sender,user,amount,cold,amount-cold);
    }
    /// ERC20 balances alone do not identify the sender. Reconcile transfers
    /// against treasury receipts off chain. Never mint shares for direct sends.
    function liquidity() public view returns(
        uint256 balance, uint256 withdrawable, uint256 uncovered,
        uint256 aboveTarget, uint256 excess
    ) {
        balance=token.balanceOf(address(this));
        uint256 cashDue=hot+coldDue;
        withdrawable=balance<cashDue ? balance : cashDue;
        uncovered=cashDue-withdrawable;
        uint256 target=(cashDue+outstanding)*3/10;
        aboveTarget=balance>target ? balance-target : 0;
        excess=balance-withdrawable;
    }
    function release(address user,uint256 amount) external onlyPool nonReentrant {
        (,uint256 liquid,,,)=liquidity();
        if(amount>liquid) revert RefillRequired(amount,liquid);
        // Consume incoming funds only at redemption, never for a loan draw.
        book[msg.sender]-=amount;
        if(amount>hot){
            uint256 used=amount-hot;
            hot=0;
            coldDue-=used;
            emit DirectLiquidityUsed(used);
        } else hot-=amount;
        token.safeTransfer(user,amount);
        emit Returned(msg.sender,user,amount);
    }
    // Preserve ABI compatibility but reject legacy pull-based replenishment.
    error DirectTransferOnly();
    function refill(uint256) external pure {revert DirectTransferOnly();}
    // Disabled at launch. Only a reviewed loan contract can pay out to borrowers.
    function setCreditLine(address engine,uint256 cap) external onlyOwner {
        require(engine!=coldSafe && paused && (engine==lender || outstanding==0));
        require((engine==address(0) && cap==0) || engine.code.length>0);
        lender=engine;loanCap=cap;emit CreditLine(engine,cap);
    }
    function draw(address borrower,uint256 amount) external nonReentrant {
        require(!paused && msg.sender==lender && borrower!=address(0) && amount>0);
        require(outstanding+amount<=loanCap && amount<=hot);
        hot-=amount;outstanding+=amount;
        token.safeTransfer(borrower,amount);emit Drawn(borrower,amount);
    }
    function repayPrincipal(uint256 amount) external nonReentrant {
        require(msg.sender==lender && amount>0);
        outstanding-=amount;hot+=amount;
        _pull(msg.sender,amount);emit Repaid(msg.sender,amount);
    }
}

