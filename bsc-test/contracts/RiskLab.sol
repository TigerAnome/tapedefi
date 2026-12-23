// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Sandbox.sol";
import "./DynamicLending.sol";
import {SafeERC20,IERC20} from "./Pool.sol";
import {MinerVault} from "./Lending.sol";
import {CapacityLending} from "./CapacityLending.sol";

// Separate chain-97 fixtures. No shared test user assets, external targets or delegated operators.
contract MinutePool is Pool {
    using SafeERC20 for IERC20;
    function accelerated(uint months) external onlyOwner nonReentrant returns(uint id) {
        require(block.chainid==97||block.chainid==31337);
        uint amount=100e6;
        uint apr=rates[months];
        uint reward=amount*apr*months/120000;
        require(apr!=0&&freeYield>=reward);
        uint end=block.timestamp+months*60;
        usdt.safeTransferFrom(msg.sender,address(this),amount);
        freeYield-=reward;interestDue+=reward;principal+=amount;
        id=++count;
        deposits[id]=Deposit(msg.sender,amount,block.timestamp,end,apr,reward,false);
        emit Saved(id,msg.sender,amount,end,apr,reward);
    }
}
contract LabBorrower {
    address immutable lab;
    constructor(){lab=msg.sender;}
    modifier controlled(){require(msg.sender==lab);_;}
    function open(DynamicLending l,uint token) external controlled returns(uint){
        l.miner().approve(address(l),token);
        return l.borrowCapacity(token,21e6,l.valuation(token).terms);
    }
    function exit(DynamicLending l,uint id) external controlled {
        l.pool().usdt().approve(address(l.pool()),21e6);
        l.bem().approve(address(l),1e8);
        l.repay(id,1e8);
    }
    function collect(DynamicLending l,uint id) external controlled {l.claim(id,false);}
}
contract RiskLab {
    address public immutable operator;
    MinutePool public immutable pool;
    DynamicLending public immutable loan;
    TestPoD public immutable feed;
    TestCoin public immutable usd;
    TestCoin public immutable bem;
    SmallMiner public immutable nft;
    LabBorrower public immutable user;
    uint public token=1;
    uint public scenario;
    uint public tests;
    event Step(uint indexed action,uint indexed id,uint value,uint output,uint time);
    modifier admin(){require(msg.sender==operator,"operator");_;}
    constructor(address lendingImpl,address vaultImpl){
        require(block.chainid==97||block.chainid==31337);
        operator=msg.sender;
        user=new LabBorrower();
        usd=new TestCoin("LAB-USDT",6,address(this),100000e6);
        bem=new TestCoin("LAB-BEM",8,address(this),100000e8);
        nft=new SmallMiner(address(this),bem);
        bem.transfer(address(nft),10000e8);bem.transfer(address(user),10000e8);
        loan=DynamicLending(address(new ERC1967Proxy(lendingImpl,"")));
        pool=MinutePool(address(new ERC1967Proxy(address(new MinutePool()),abi.encodeCall(Pool.initialize,(address(this),usd,address(loan))))));
        loan.initialize(address(this),pool,nft,bem,nft,address(new UpgradeableBeacon(vaultImpl,address(this))));
        loan.initDynamic();feed=loan.monitor();
        usd.approve(address(pool),type(uint).max);
        pool.fund(10000e6,10000e6);
        pool.deposit(1000e6,12);
        startSavings();
        // First manual observation has 45 seconds left for a natural expiry test.
        publish(8e18,3555);
        open();
    }
    function startSavings() public {
        require(msg.sender==operator);
        pool.accelerated(1);pool.accelerated(3);pool.accelerated(6);pool.accelerated(12);
        (bool ok,)=address(pool).call(abi.encodeCall(Pool.redeem,(pool.count()-3)));
        require(!ok);tests|=1;
    }
    function publish(uint price,uint age) internal{
        loan.publish([price,price,price,price,price],600e6,100000,1000,1000,block.timestamp-age,keccak256(abi.encode("LAB",price,block.timestamp)));
    }
    function open() internal{
        nft.mint(address(user),token,870000,true,true);
        uint id=user.open(loan,token);
        require(id==token);
        emit Step(0,id,loan.valuation(token).accepted,loan.openingDaily(id),block.timestamp);
    }
    function reset() internal{
        feed.pools(7200e8,1630053,41297,100,false);
        status(1,3);
        publish(8e18,0);
    }
    function status(uint s,uint h) internal{
        feed.configure(token,TestPoD.Stats(s,false,3,0,0,h,0,0));
    }
    function blocked() internal{
        (bool ok,)=address(loan).call(abi.encodeCall(CapacityLending.recover,(token)));
        require(!ok,"unexpected recovery");
    }
    function show(uint action) internal{
        CapacityLending.Value memory v=loan.valuation(token);
        emit Step(action,token,v.accepted,v.daily,block.timestamp);
    }
    function repay() internal{
        uint beforeBEM=bem.balanceOf(address(user));uint fee=loan.interest(token);
        user.exit(loan,token);
        require(nft.ownerOf(token)==address(user)&&pool.outstanding()==0);
        require(bem.balanceOf(address(user))+fee>=beforeBEM);
    }
    // Each action is independently signed. No arbitrary targets or calldata.
    function run(uint action) external admin{
        scenario=action;
        if(action==1){
            require(!loan.fresh()&&loan.unitPrice()!=0,"not expired");
            blocked();require(!loan.valuation(token).usable);
            nft.claim(token);
            uint beforeBEM=bem.balanceOf(address(user));
            user.collect(loan,token);require(bem.balanceOf(address(user))>beforeBEM);
            repay();tests|=2;
        }else if(action==2){
            require(loan.active(token)==0);++token;reset();open();
        }else if(action==3){
            feed.pools(7200e8,3260106,41297,100,false);
            require(loan.valuation(token).daily==loan.openingDaily(token)/2);
            tests|=4;
        }else if(action==4){
            reset();status(1,2);
            require(loan.valuation(token).daily<loan.openingDaily(token));tests|=8;
        }else if(action>=5&&action<=8){
            status(9-action,3);
            if(action==8)status(0,0);
            require(!loan.valuation(token).usable);blocked();
            tests|=1<<(action-1);
        }else if(action==9){
            loan.invalidate();require(!loan.fresh());blocked();
        }else if(action==10){
            reset();require(loan.valuation(token).usable);
        }else if(action>=11&&action<=15){
            uint[5] memory prices=[uint(45000000),41000000,40310000,40300309,39000000];
            uint target=prices[action-11];
            uint perDay=feed.inspect(token).daily;
            uint weiValue=(target*1e22+600e6*8000-1)/(600e6*8000);
            publish((weiValue*1e8+perDay-1)/perDay,0);
            require(loan.valuation(token).accepted==target,"price");
            if(action!=15)blocked();
            tests|=1<<(action-3);
        }else if(action==16){
            uint accepted=loan.valuation(token).accepted;
            uint cash=usd.balanceOf(address(user));
            uint reserve=pool.freeBackstop()+pool.lockedBackstop();
            loan.recover(token);
            require(pool.outstanding()==0&&nft.ownerOf(token)==address(this));
            require(usd.balanceOf(address(user))==cash+(accepted>21e6?accepted-21e6:0));
            require(reserve-pool.freeBackstop()==(accepted>21e6?accepted:21e6));
            blocked();nft.ownerOf(token);
            (,,MinerVault vault,,,,,,,)=loan.positions(token);
            if(bem.balanceOf(address(vault))>0)user.collect(loan,token);
            tests|=1<<13;
        }else if(action==17){
            feed.pools(7200e8,1630053,41297,100,true);
            blocked();repay();tests|=1<<14;
            emit Step(action,token,0,0,block.timestamp);return;
        }else if(action==18){
            repay();
        }else if(action==19){
            uint v=loan.valuation(token).accepted;
            (,,,,,,uint trigger,,,)=loan.positions(token);
            require(v==trigger+1);
            uint target=trigger;
            uint weiValue=(target*1e22+600e6*8000-1)/(600e6*8000);
            publish((weiValue*1e8+feed.inspect(token).daily-1)/feed.inspect(token).daily,0);
            require(loan.valuation(token).accepted==trigger);
        }else revert("action");
        show(action);
    }
    function redeem(uint id) external admin{
        require(id>1);
        (,uint amount,,uint end,,uint interest,bool paid)=pool.deposits(id);
        require(!paid&&block.timestamp>=end&&amount>0);
        uint balance=usd.balanceOf(address(this));
        pool.redeem(id);
        require(usd.balanceOf(address(this))==balance+amount+interest);
        (bool ok,)=address(pool).call(abi.encodeCall(Pool.redeem,(id)));require(!ok);
        emit Step(20,id,amount+interest,0,block.timestamp);
    }
}
