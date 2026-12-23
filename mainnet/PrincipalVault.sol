// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./FlexibleSavings.sol";
import "./FixedSavings.sol";

interface ISafeThreshold { function getThreshold() external view returns(uint256); }
interface ISavingsBook {
    function asset() external view returns(IERC20);
    function principal() external view returns(uint256);
    function owner() external view returns(address);
    function paused() external view returns(bool);
    function vault() external view returns(address);
}

/// Fresh deployments only. Principal liabilities = hot + net sent to Safe + loans.
/// The cold ledger is a receivable, not proof that the Safe still holds the tokens.
contract PrincipalVault is Ownable2StepUpgradeable,UUPSUpgradeable,ReentrancyGuardUpgradeable {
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
    event Refilled(uint256 amount);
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
        uint256 balance=token.balanceOf(address(this));
        token.safeTransferFrom(from,address(this),amount);
        require(token.balanceOf(address(this))==balance+amount);
    }
    function split(address user,uint256 amount) external onlyPool nonReentrant {
        require(!paused && amount>0 && ISafeThreshold(coldSafe).getThreshold()>=2);
        uint256 cold=amount*7/10;
        book[msg.sender]+=amount;hot+=amount-cold;coldDue+=cold;
        _pull(msg.sender,amount);
        if(cold>0)token.safeTransfer(coldSafe,cold);
        emit Split(msg.sender,user,amount,cold,amount-cold);
    }
    function release(address user,uint256 amount) external onlyPool nonReentrant {
        if(amount>hot)revert RefillRequired(amount,hot);
        book[msg.sender]-=amount;hot-=amount;
        token.safeTransfer(user,amount);
        emit Returned(msg.sender,user,amount);
    }
    function refill(uint256 amount) external nonReentrant {
        require(msg.sender==coldSafe && amount>0);
        coldDue-=amount;hot+=amount;
        _pull(coldSafe,amount);
        emit Refilled(amount);
    }
    // Disabled at launch. Only a reviewed loan contract can pay out to borrowers.
    function setCreditLine(address engine,uint256 cap) external onlyOwner {
        require(paused && (engine==lender || outstanding==0));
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

contract RoutedFlexible is FlexibleSavings {
    using SafeERC20 for IERC20;
    PrincipalVault public vault;
    event Bound(address indexed vault);
    function bind(PrincipalVault target) external onlyOwner {
        require(paused && principal==0 && address(vault)==address(0));
        require(target.flexible()==address(this) && target.owner()==owner() && target.token()==asset());
        vault=target;emit Bound(address(target));
    }
    function _receivePrincipal(uint256 amount) internal override {
        require(address(vault)!=address(0));
        uint256 beforeCash=asset().balanceOf(address(this));
        asset().safeTransferFrom(msg.sender,address(this),amount);
        asset().forceApprove(address(vault),amount);
        vault.split(msg.sender,amount);
        require(asset().balanceOf(address(this))==beforeCash);
    }
    function _returnPrincipal(uint256 amount) internal override {vault.release(msg.sender,amount);}
}

contract RoutedFixed is FixedSavings {
    using SafeERC20 for IERC20;
    PrincipalVault public vault;
    event Bound(address indexed vault);
    function bind(PrincipalVault target) external onlyOwner {
        require(paused && principal==0 && address(vault)==address(0));
        require(target.fixedTerm()==address(this) && target.owner()==owner() && target.token()==asset());
        vault=target;emit Bound(address(target));
    }
    function _receivePrincipal(uint256 amount) internal override {
        require(address(vault)!=address(0));
        uint256 beforeCash=asset().balanceOf(address(this));
        asset().safeTransferFrom(msg.sender,address(this),amount);
        asset().forceApprove(address(vault),amount);
        vault.split(msg.sender,amount);
        require(asset().balanceOf(address(this))==beforeCash);
    }
    function _returnPrincipal(uint256 amount) internal override {vault.release(msg.sender,amount);}
}
