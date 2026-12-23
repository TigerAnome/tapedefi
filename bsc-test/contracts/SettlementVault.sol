// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IERC20,SafeERC20} from "./Pool.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IMining} from "./Lending.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";

// Separate implementation for the existing beacon. Preserve the V1 storage prefix.
contract SettlementVault is Initializable {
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
    event RewardDeferred(address indexed borrower);
    // Isolate BEM failures from the NFT release. Destination cannot be supplied by the caller.
    function payOnReturn() external {
        require(msg.sender==address(this) && released);
        uint n=bem.balanceOf(address(this));
        if(n!=0){
            bem.safeTransfer(borrower,n);
            emit Reward(borrower,n);
        }
    }
    function release(address to) external onlyManager {
        require(!released);
        released=true;
        // A stopped miner must not prevent repayment. Received BEM remains withdrawable.
        try pod.claim{gas:180000}(tokenId) {} catch {}
        miner.transferFrom(address(this),to,tokenId);
        require(miner.ownerOf(tokenId)==to);
        if(to==borrower){
            // Reserve enough gas to avoid an estimate that silently skips the payout.
            require(gasleft()>=130000,"settlement gas");
            try this.payOnReturn{gas:110000}() {} catch { emit RewardDeferred(borrower); }
        }
    }
}

