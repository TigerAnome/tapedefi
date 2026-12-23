// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Pool,TestModule,IERC20,SafeERC20} from "./Pool.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {BeaconProxy} from "@openzeppelin/contracts/proxy/beacon/BeaconProxy.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";

interface IMining {
    function eligible(uint id) external view returns(bool);
    function claim(uint id) external;
}
contract MinerVault is Initializable {
    using SafeERC20 for IERC20;
    address public manager;
    address public borrower;
    IERC721 public miner;
    uint public tokenId;
    IMining public pod;
    IERC20 public bem;
    bool public released;
    event Reward(address indexed borrower,uint amount);
    constructor(){_disableInitializers();}
    function initialize(address user,IERC721 nft,uint id,IMining mining,IERC20 reward) external initializer {
        manager=msg.sender;borrower=user;miner=nft;tokenId=id;pod=mining;bem=reward;
    }
    modifier onlyManager(){require(msg.sender==manager);_;}
    function withdraw(bool collect) external onlyManager returns(uint amount){
        if(collect){require(!released);pod.claim(tokenId);}
        amount=bem.balanceOf(address(this));
        require(amount!=0,"empty");
        bem.safeTransfer(borrower,amount);
        emit Reward(borrower,amount);
    }
    function release(address to) external onlyManager {
        require(!released);
        released=true;
        // A stopped miner must not prevent repayment. Received BEM remains withdrawable.
        try pod.claim{gas:180000}(tokenId) {} catch {}
        miner.transferFrom(address(this),to,tokenId);
        require(miner.ownerOf(tokenId)==to);
    }
}

contract Lending is TestModule {
    using SafeERC20 for IERC20;
    enum State { None, Active, Repaid, Recovered }
    struct Loan {
        address user; uint tokenId; MinerVault vault; uint start; uint initialFloor;
        uint principal; uint trigger; uint rate; uint bemPrice; State status;
    }
    Pool public pool;
    IERC721 public miner;
    IERC20 public bem;
    IMining public pod;
    address public recovery;
    address public beacon;
    uint public ltv;
    uint public threshold;
    uint public apr;
    uint public floor;
    uint public quotedAt;
    uint public bemPrice;
    uint public count;
    mapping(uint=>Loan) public positions;
    mapping(uint=>uint) public active;
    bool public paused;
    event Params(uint ltv,uint threshold,uint apr);
    event Quote(uint floor,uint bemPrice,uint time);
    event Opened(uint indexed id,address indexed user,uint indexed tokenId,address vault,uint principal,uint trigger);
    event Closed(uint indexed id,State status,uint principal,uint interestBEM,uint surplus);
    event Claimed(uint indexed id,uint amount);
    event Pause(bool paused);
    function kind() public pure override returns(bytes32){return keccak256("TAPEDEFI.LENDING");}
    function initialize(address admin,Pool bank,IERC721 nft,IERC20 reward,IMining mining,address vaultBeacon) external initializer {
        init(admin);
        require(bank.manager()==address(this) && address(nft).code.length>0 && address(reward).code.length>0 &&
            address(mining).code.length>0 && vaultBeacon.code.length>0);
        pool=bank;miner=nft;bem=reward;pod=mining;beacon=vaultBeacon;
        recovery=admin;
        _params(7000,800);
    }
    function setParams(uint ratio,uint rate) external onlyOwner {_params(ratio,rate);}
    function _params(uint ratio,uint rate) internal {
        uint line=ratio+1000;
        require(ratio>0 && ratio<line && line<10000 && rate<=3000,"risk bounds");
        ltv=ratio;threshold=line;apr=rate;emit Params(ratio,line,rate);
    }
    function pause(bool stop) external onlyOwner {paused=stop;emit Pause(stop);}
    // Manual small-miner floor feed for tests only. USDT has six decimals.
    function quote(uint value,uint price) external virtual onlyOwner {
        require(value>0 && value<=1e15 && price>0 && price<=1e15);
        floor=value;bemPrice=price;quotedAt=block.timestamp;
        emit Quote(value,price,quotedAt);
    }
    function fresh() public view virtual returns(bool){return floor!=0 && block.timestamp<=quotedAt+1 hours;}
    function limit() public view virtual returns(uint){return floor*ltv/10000;}
    function borrow(uint tokenId,uint amount,uint expectedFloor,uint expectedApr,uint expectedLine,uint expectedBEM)
        external virtual nonReentrant returns(uint id){
        require(!paused && fresh(),"paused/stale");
        require(expectedFloor==floor && expectedApr==apr && expectedLine==threshold && expectedBEM==bemPrice,"quote changed");
        return _open(tokenId,amount,floor);
    }
    function _open(uint tokenId,uint amount,uint accepted) internal returns(uint id){
        require(amount>0 && amount<=accepted*ltv/10000,"LTV");
        require(active[tokenId]==0 && miner.ownerOf(tokenId)==msg.sender && pod.eligible(tokenId),"ineligible");
        require(miner.getApproved(tokenId)==address(this),"approve single NFT");
        id=++count;
        MinerVault vault=MinerVault(address(new BeaconProxy(beacon,abi.encodeCall(MinerVault.initialize,
            (msg.sender,miner,tokenId,pod,bem)))));
        uint trigger=accepted*threshold/10000;
        active[tokenId]=id;
        positions[id]=Loan(msg.sender,tokenId,vault,block.timestamp,accepted,amount,trigger,apr,bemPrice,State.Active);
        miner.transferFrom(msg.sender,address(vault),tokenId);
        require(miner.ownerOf(tokenId)==address(vault) && pod.eligible(tokenId),"inactive after transfer");
        pool.lend(id,msg.sender,amount,trigger);
        emit Opened(id,msg.sender,tokenId,address(vault),amount,trigger);
    }
    function interest(uint id) public view returns(uint){
        Loan storage p=positions[id];
        if(p.status!=State.Active)return 0;
        return p.principal*p.rate*(block.timestamp-p.start)*1e8/(365 days*10000*p.bemPrice);
    }
    function claim(uint id,bool collect) external nonReentrant {
        Loan storage p=positions[id];require(p.user==msg.sender);
        emit Claimed(id,p.vault.withdraw(collect));
    }
    function repay(uint id,uint maxBEM) external nonReentrant {
        Loan storage p=positions[id];require(p.user==msg.sender && p.status==State.Active);
        uint fee=interest(id);require(fee<=maxBEM,"fee changed");
        p.status=State.Repaid;delete active[p.tokenId];
        if(fee>0)bem.safeTransferFrom(p.user,recovery,fee);
        pool.settle(id,p.user,false,0);
        p.vault.release(p.user);
        emit Closed(id,p.status,p.principal,fee,0);
    }
    // The official account pays from its pre-funded reserve, never from another deposit.
    function recover(uint id) external virtual nonReentrant {
        Loan storage p=positions[id];
        require(!paused && fresh() && p.status==State.Active && floor<=p.trigger,"not recoverable");
        _settle(id,p,floor);
    }
    function _settle(uint id,Loan storage p,uint current) internal {
        uint surplus=current>p.principal?current-p.principal:0;
        p.status=State.Recovered;delete active[p.tokenId];
        pool.settle(id,p.user,true,surplus);
        p.vault.release(recovery);
        emit Closed(id,p.status,p.principal,0,surplus);
    }
}
