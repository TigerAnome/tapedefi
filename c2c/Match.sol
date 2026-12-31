// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

interface IRisk {
    // Specific to a single collection. Return zero for invalid, inactive or stale miners.
    function approvedValue(address collection,uint256 id) external view returns(uint256);
}

/// Test deployment only. USDT units are those of the underlying token (18 decimals).
contract MatchBook is OwnableUpgradeable, ReentrancyGuardUpgradeable, UUPSUpgradeable {
    using SafeERC20 for IERC20;
    enum State {None, Waiting, Funded, Repaid, Released}
    struct Order {
        address borrower;
        address lender;
        uint256 tokenId;
        uint256 principal;
        uint256 valuation;
        uint256 tier;
        uint256 expires;
        uint256 start;
        State state;
    }
    IERC20 public usdt;
    IERC721 public miner;
    IRisk public risk;
    address public treasury;
    uint256 public count;
    mapping(uint256 => Order) public orders;
    uint256 public constant WINDOW=24 hours;
    uint256 public constant TERM=30 days;
    uint256 public constant SHARE=1000; // bps of interest
    event Listed(uint256 indexed id,address indexed borrower,uint256 indexed tokenId,uint256 amount,uint256 tier,uint256 expires);
    event Matched(uint256 indexed id,address indexed lender,uint256 start);
    event Settled(uint256 indexed id,uint256 principal,uint256 interest,uint256 fee);
    event Released(uint256 indexed id);
    constructor(){_disableInitializers();}
    function initialize(address governance,address vault,IERC20 token,IERC721 nft,IRisk reader) external initializer {
        require((block.chainid==97 || block.chainid==31337) && vault!=address(0) && address(token).code.length>0 && address(nft).code.length>0 && address(reader).code.length>0);
        __Ownable_init(governance);
        __ReentrancyGuard_init();
        usdt=token; miner=nft; risk=reader; treasury=vault;
    }
    function _authorizeUpgrade(address) internal override onlyOwner {}
    function apr(uint256 tier) public pure returns(uint256){
        require(tier<=5);
        return tier==0?800:(tier+1)*1000;
    }
    function _value(uint256 tokenId,uint256 amount) private view returns(uint256 v){
        v=risk.approvedValue(address(miner),tokenId);
        require(amount>0 && amount<=type(uint128).max && amount<=v/2,"valuation");
    }
    function list(uint256 tokenId,uint256 amount,uint256 tier) external nonReentrant returns(uint256 id){
        apr(tier);
        require(miner.ownerOf(tokenId)==msg.sender,"owner");
        uint256 v=_value(tokenId,amount);
        miner.transferFrom(msg.sender,address(this),tokenId);
        require(miner.ownerOf(tokenId)==address(this),"custody");
        id=++count;
        orders[id]=Order(msg.sender,address(0),tokenId,amount,v,tier,block.timestamp+WINDOW,0,State.Waiting);
        emit Listed(id,msg.sender,tokenId,amount,tier,block.timestamp+WINDOW);
    }
    function fund(uint256 id) external nonReentrant {
        Order storage o=orders[id];
        require(o.state==State.Waiting && block.timestamp<o.expires && o.borrower!=msg.sender,"closed");
        require(miner.ownerOf(o.tokenId)==address(this));
        _value(o.tokenId,o.principal);
        o.state=State.Funded; o.lender=msg.sender; o.start=block.timestamp;
        _pay(o.borrower,o.principal);
        emit Matched(id,msg.sender,o.start);
    }
    // Transfer USDT directly between parties under the escrow's allowance.
    function _pay(address recipient,uint256 amount) internal {
        uint256 beforeBalance=usdt.balanceOf(recipient);
        usdt.safeTransferFrom(msg.sender,recipient,amount);
        require(usdt.balanceOf(recipient)==beforeBalance+amount);
    }
    function quote(uint256 id) public view returns(uint256 interest,uint256 fee){
        Order storage o=orders[id];
        require(o.state==State.Funded);
        uint256 elapsed=block.timestamp-o.start;
        if(elapsed>TERM) elapsed=TERM;
        interest=o.principal*apr(o.tier)*elapsed/(365 days*10000);
        fee=interest*SHARE/10000;
    }
    function repay(uint256 id) external nonReentrant {
        Order storage o=orders[id];
        require(o.borrower==msg.sender);
        (uint256 interest,uint256 fee)=quote(id);
        o.state=State.Repaid;
        _pay(o.lender,o.principal+interest-fee);
        if(fee>0 && treasury!=msg.sender)_pay(treasury,fee);
        miner.transferFrom(address(this),o.borrower,o.tokenId);
        emit Settled(id,o.principal,interest,fee);
    }
    // Permissionless execution. Caller cannot choose the recipient.
    function release(uint256 id) external nonReentrant {
        Order storage o=orders[id];
        require(o.state==State.Waiting && block.timestamp>=o.expires,"not expired");
        o.state=State.Released;
        miner.transferFrom(address(this),o.borrower,o.tokenId);
        emit Released(id);
    }
}
