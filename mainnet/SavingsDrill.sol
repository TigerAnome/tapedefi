// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./FixedSavings.sol";
import "./FlexibleSavings.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract DrillUSD is ERC20 {
    constructor() ERC20("Savings Test","TEST-USDT"){_mint(msg.sender,2000 ether);}
}
contract FastFixed is FixedSavings {
    IERC20 immutable coin;
    constructor(IERC20 token){coin=token;}
    function asset() public view override returns(IERC20){return coin;}
    function _network() internal view override returns(bool){return block.chainid==97;}
    function _maturity(uint256 months) internal view override returns(uint256){
        return block.timestamp+150+months;
    }
}
contract FastFlex is FlexibleSavings {
    IERC20 immutable coin;
    constructor(IERC20 token){coin=token;}
    function asset() public view override returns(IERC20){return coin;}
    function _network() internal view override returns(bool){return block.chainid==97;}
}
contract SavingsDrill {
    DrillUSD public usd;
    FastFixed public term;
    FastFlex public flex;
    uint256 public stage;
    uint256 public start;
    uint256 public flexiblePaid;
    address public operator;
    event Check(uint256 indexed step,uint256 termPaid,uint256 flexPaid,uint256 time);
    address immutable fixedImpl;
    address immutable flexImpl;
    constructor(address fi,address fl,DrillUSD token){
        fixedImpl=fi;
        flexImpl=fl;
        require(block.chainid==97);
        operator=msg.sender;
        usd=token;
    }
    function _setup() private {
        term=FastFixed(address(new ERC1967Proxy(fixedImpl,abi.encodeCall(FixedSavings.initialize,(address(this),500 ether)))));
        flex=FastFlex(address(new ERC1967Proxy(flexImpl,abi.encodeCall(FlexibleSavings.initialize,(address(this))))));
    }
    function run(uint256 step) external {
        require(msg.sender==operator && step==stage+1 && step<=4);
        stage=step;
        uint256 paid;
        uint256 interest;
        if(step==1){
            _setup();
            usd.approve(address(term),500 ether);
            usd.approve(address(flex),200 ether);
            term.fund(100 ether);
            flex.start(100 ether,365 days);
            term.setPaused(false);
            flex.setPaused(false);
            start=block.timestamp;
            flex.deposit(100 ether,flex.end());
            uint256[4] memory months=[uint256(1),3,6,12];
            for(uint256 i;i<4;i++)term.deposit(100 ether,months[i],term.rate(months[i]));
            term.setPaused(true);
            flex.setPaused(true);
        }else{
            uint256 beforeCash=usd.balanceOf(address(this));
            for(uint256 i=1;i<=4;i++){
                if(step<4){
                    (bool ok,)=address(term).call(abi.encodeCall(FixedSavings.redeem,(i)));
                    require(!ok,"early exit");
                    uint256 x=term.claimable(i);
                    require(x>0);
                    paid+=x;
                    term.claim(i);
                    (ok,)=address(term).call(abi.encodeCall(FixedSavings.claim,(i)));
                    require(!ok,"repeat");
                }else{
                    if(i==4)term.claim(i);
                    term.redeem(i);
                    (bool ok,)=address(term).call(abi.encodeCall(FixedSavings.redeem,(i)));
                    require(!ok);
                }
            }
            if(step==4){
                paid=usd.balanceOf(address(this))-beforeCash-400 ether;
                require(term.principal()==0 && term.due()==0 && usd.balanceOf(address(term))==87.5375 ether);
                require(flex.principal()==0 && flexiblePaid+flex.reserve()==3 ether);
            }else{
                require(usd.balanceOf(address(this))==beforeCash+paid);
                interest=flex.earned(address(this));
                require(interest>0);
                flex.claim();
                flexiblePaid+=interest;
                uint256 amount=step==2?40 ether:60 ether;
                flex.withdraw(amount);
                require(usd.balanceOf(address(this))==beforeCash+paid+interest+amount);
            }
        }
        emit Check(step,paid,interest,block.timestamp);
    }
}
