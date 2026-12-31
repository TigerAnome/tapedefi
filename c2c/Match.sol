// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

interface IRisk {
    // Specific to a single collection. Return zero for invalid, inactive or stale miners.
    function approvedValue(address collection,uint256 id) external view returns(uint256);
}

/// Test deployment only. USDT units are those of the underlying token (18 decimals).
contract MatchBook is OwnableUpgradeable, ReentrancyGuardUpgradeable, UUPSUpgradeable {
    using SafeERC20 for IERC20;
    enum State {None, Waiting, Funded, Repaid, Released, Auction, Sold}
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
    uint256 public constant MAX_LTV=5000;
    uint256 public constant DURATION=24 hours;
    struct Auction {
        uint8 reason;
        uint256 observed;
        uint256 end;
        uint256 interest;
        uint256 fee;
        address winner;
        uint256 high;
    }
    mapping(uint256=>Auction) public auctions;
    mapping(address=>uint256) public refunds;
    event Started(uint256 indexed id,uint8 reason,uint256 observed,uint256 thresholdValue,uint256 reserve,uint256 end);
    event Leading(uint256 indexed id,address indexed bidder,uint256 amount);
    event Refunded(address indexed bidder,uint256 amount);
    event Relisted(uint256 indexed id,uint256 end);
    event Sold(uint256 indexed id,address indexed winner,uint256 amount,uint256 lenderPaid,uint256 fee,uint256 surplus);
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
    struct Offer {address lender; uint256 amount; uint256 rate; uint256 expires; bool closed;}
    uint256 public offerCount;
    mapping(uint256=>Offer) public offers;
    mapping(uint256=>uint256) private customRates;
    event Offered(uint256 indexed oid,address indexed lender,uint256 amount,uint256 rate,uint256 expires);
    event Cancelled(uint256 indexed oid);
    event Taken(uint256 indexed oid,uint256 indexed id);
    function rateOf(uint256 id) public view returns(uint256){
        return customRates[id]==0 ? apr(orders[id].tier) : customRates[id];
    }
    function offer(uint256 amount,uint256 extraBps) external nonReentrant returns(uint256 oid){
        require(amount>0 && amount<=type(uint128).max && extraBps<=5200);
        _pay(address(this),amount);
        oid=++offerCount;
        offers[oid]=Offer(msg.sender,amount,apr(0)+extraBps,block.timestamp+WINDOW,false);
        emit Offered(oid,msg.sender,amount,apr(0)+extraBps,block.timestamp+WINDOW);
    }
    function cancelOffer(uint256 oid) external nonReentrant {
        Offer storage f=offers[oid];
        require(!f.closed && f.lender!=address(0) && (msg.sender==f.lender || block.timestamp>=f.expires));
        f.closed=true;
        usdt.safeTransfer(f.lender,f.amount);
        emit Cancelled(oid);
    }
    function take(uint256 oid,uint256 tokenId) external nonReentrant returns(uint256 id){
        Offer storage f=offers[oid];
        require(!f.closed && block.timestamp<f.expires && msg.sender!=f.lender);
        require(miner.ownerOf(tokenId)==msg.sender);
        f.closed=true;
        miner.transferFrom(msg.sender,address(this),tokenId);
        require(miner.ownerOf(tokenId)==address(this));
        uint256 v=_value(tokenId,f.amount);
        id=++count;
        orders[id]=Order(msg.sender,f.lender,tokenId,f.amount,v,0,f.expires,block.timestamp,State.Funded);
        customRates[id]=f.rate;
        usdt.safeTransfer(msg.sender,f.amount);
        emit Taken(oid,id);
        emit Matched(id,f.lender,block.timestamp);
    }
    function _value(uint256 tokenId,uint256 amount) private view returns(uint256 v){
        v=risk.approvedValue(address(miner),tokenId);
        require(amount>0 && amount<=type(uint128).max && amount<=Math.mulDiv(v,MAX_LTV,10000),"valuation");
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
        o.valuation=_value(o.tokenId,o.principal);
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
        interest=o.principal*rateOf(id)*elapsed/(365 days*10000);
        fee=interest*SHARE/10000;
    }
    function repay(uint256 id) external nonReentrant {
        Order storage o=orders[id];
        require(o.borrower==msg.sender);
        (uint8 reason,)=trigger(id);
        require(reason==0,"auction required");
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
    function threshold(uint256 id) public view returns(uint256){
        return Math.mulDiv(orders[id].valuation,MAX_LTV+1000,10000);
    }
    // 1 = maturity, 2 = verified price. Never interpret missing quotes as zero value.
    function trigger(uint256 id) public view returns(uint8 reason,uint256 observed){
        Order storage o=orders[id];
        if(o.state!=State.Funded)return (0,0);
        if(block.timestamp>=o.start+TERM)return (1,0);
        try risk.approvedValue(address(miner),o.tokenId) returns(uint256 v){
            return (v!=0 && v<=threshold(id)?2:0,v);
        }catch{return (0,0);}
    }
    // The platform contract fixes eligibility, reserve, recipients and end time.
    // Anyone can relay the transaction, without discretion over those terms.
    function startAuction(uint256 id) external nonReentrant {
        (uint8 reason,uint256 observed)=trigger(id);
        require(reason!=0,"not eligible");
        Order storage o=orders[id];
        require(miner.ownerOf(o.tokenId)==address(this),"custody");
        (uint256 interest,uint256 fee)=quote(id);
        o.state=State.Auction;
        auctions[id]=Auction(reason,observed,block.timestamp+DURATION,interest,fee,address(0),0);
        emit Started(id,reason,observed,threshold(id),o.principal+interest,block.timestamp+DURATION);
    }
    function bid(uint256 id,uint256 amount) external nonReentrant {
        Auction storage a=auctions[id];
        Order storage o=orders[id];
        require(o.state==State.Auction && block.timestamp<a.end,"closed");
        require(msg.sender!=o.borrower && amount>=o.principal+a.interest && amount>a.high,"bid");
        if(a.winner!=address(0))refunds[a.winner]+=a.high;
        a.winner=msg.sender;
        a.high=amount;
        _pay(address(this),amount);
        emit Leading(id,msg.sender,amount);
    }
    function refund() external nonReentrant {
        uint256 amount=refunds[msg.sender];
        require(amount>0);
        refunds[msg.sender]=0;
        usdt.safeTransfer(msg.sender,amount);
        emit Refunded(msg.sender,amount);
    }
    function finish(uint256 id) external nonReentrant {
        Auction storage a=auctions[id];
        Order storage o=orders[id];
        require(o.state==State.Auction && block.timestamp>=a.end,"not ended");
        if(a.winner==address(0)){
            a.end=block.timestamp+DURATION;
            emit Relisted(id,a.end);
            return;
        }
        o.state=State.Sold;
        uint256 debt=o.principal+a.interest;
        usdt.safeTransfer(o.lender,debt-a.fee);
        if(a.fee!=0)usdt.safeTransfer(treasury,a.fee);
        if(a.high>debt)usdt.safeTransfer(o.borrower,a.high-debt);
        miner.transferFrom(address(this),a.winner,o.tokenId);
        emit Sold(id,a.winner,a.high,debt-a.fee,a.fee,a.high-debt);
    }
}
