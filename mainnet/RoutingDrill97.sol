// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./PrincipalVault.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/// Testnet only. A single fixture is both governance and depositor, never the Safe.
interface ITestSafe {
    function setup(address[] calldata,uint256,address,bytes calldata,address,address,uint256,address payable) external;
    function getThreshold() external view returns(uint256);
    function nonce() external view returns(uint256);
}
contract RoutingDrill97 {
    address immutable operator=msg.sender;
    IERC20 public usd;
    RoutedFlexible public flex;
    RoutedFixed public term;
    PrincipalVault public vault;
    ITestSafe public safe;
    uint public stage;
    uint public flexPaid;
    event Setup(address indexed safe,address vault,address flex,address term);
    event Checked(uint indexed stage,uint hot,uint cold,uint principal,uint flexInterest,uint timestamp);
    constructor(){require(block.chainid==97);}
    modifier step(uint n){require(msg.sender==operator && n==stage+1);stage=n;_;_check();}
    function setup(bytes memory proxyInit,address[] calldata signers,address f,address t,address v) external step(1) {
        address s;
        assembly {s:=create(0,add(proxyInit,32),mload(proxyInit))}
        require(s.codehash==0x4e381985ca68b3e5d27b4425fa581c19cf33146d3f887a3cfca96f55528ea46f);
        safe=ITestSafe(s);
        safe.setup(signers,2,address(0),"",address(0),address(0),0,payable(address(0)));
        require(safe.getThreshold()==2);
        flex=RoutedFlexible(address(new ERC1967Proxy(f,abi.encodeCall(FlexibleSavings.initialize,(address(this))))));
        term=RoutedFixed(address(new ERC1967Proxy(t,abi.encodeCall(FixedSavings.initialize,(address(this),400 ether)))));
        vault=PrincipalVault(address(new ERC1967Proxy(v,abi.encodeCall(PrincipalVault.initialize,(address(this),s,address(flex),address(term))))));
        usd=vault.token();
        flex.bind(vault);term.bind(vault);
        emit Setup(s,address(vault),address(flex),address(term));
    }
    function open() external step(2) {
        usd.approve(address(flex),3 ether);flex.start(100 ether,365 days);
        usd.approve(address(term),100 ether);term.fund(100 ether);
        vault.setPaused(false);term.setPaused(false);flex.setPaused(false);
        usd.approve(address(vault),70 ether);
        (bool ok,)=address(flex).call(abi.encodeCall(FlexibleSavings.deposit,(100 ether,flex.end())));
        require(!ok && usd.balanceOf(address(safe))==0 && flex.principal()==0);
        usd.approve(address(vault),100 ether);
        flex.deposit(100 ether,flex.end());
        uint[4] memory months=[uint(1),3,6,12];
        for(uint i;i<4;i++){
            usd.approve(address(vault),100 ether);
            term.deposit(100 ether,months[i],term.rate(months[i]));
        }
        require(vault.hot()==150 ether && vault.coldDue()==350 ether);
        vault.setPaused(true);term.setPaused(true);flex.setPaused(true);
    }
    function collect(uint n) external step(n) {
        require(n==3 || n==4);
        for(uint i=1;i<=4;i++){
            (bool ok,)=address(term).call(abi.encodeCall(FixedSavings.redeem,(i)));
            require(!ok && term.claimable(i)>0);
            term.claim(i);
            (ok,)=address(term).call(abi.encodeCall(FixedSavings.claim,(i)));
            require(!ok);
        }
        uint x=flex.earned(address(this));require(x>0);
        flexPaid+=x;flex.claim();flex.withdraw(n==3?40 ether:60 ether);
    }
    function shortfall() external step(5) {
        require(vault.hot()==50 ether);
        (bool ok,bytes memory reason)=address(term).call(abi.encodeCall(FixedSavings.redeem,(1)));
        require(!ok && bytes4(reason)==PrincipalVault.RefillRequired.selector);
        term.claim(1);
        require(term.principal()==400 ether);
    }
    function _exec(bytes calldata callData) private {
        (bool ok,bytes memory result)=address(safe).call(callData);
        require(ok && abi.decode(result,(bool)));
    }
    function refill(bytes calldata one,bytes calldata both,bytes calldata supply) external step(6) {
        (bool ok,)=address(safe).call(one);
        require(!ok && safe.nonce()==0);
        _exec(both);_exec(supply);
        require(safe.nonce()==2 && vault.hot()==400 ether && vault.coldDue()==0);
    }
    function close() external step(7) {
        for(uint i=1;i<=4;i++){
            term.redeem(i);
            (bool ok,)=address(term).call(abi.encodeCall(FixedSavings.redeem,(i)));require(!ok);
        }
        require(term.due()==0 && vault.hot()==0 && flex.principal()+term.principal()==0);
        require(usd.balanceOf(address(this))==512.4625 ether+flexPaid);
        require(usd.balanceOf(address(term))==87.5375 ether && flex.reserve()+flexPaid==3 ether);
    }
    function _check() private {
        uint p=term.principal()+flex.principal();
        require(vault.hot()+vault.coldDue()==p && vault.outstanding()==0);
        require(usd.balanceOf(address(vault))==vault.hot() && usd.balanceOf(address(safe))==vault.coldDue());
        require(usd.balanceOf(address(term))==term.available()+term.due() && usd.balanceOf(address(flex))==flex.reserve());
        emit Checked(stage,vault.hot(),vault.coldDue(),p,flexPaid,block.timestamp);
    }
}
