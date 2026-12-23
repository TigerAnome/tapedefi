// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Lending,MinerVault} from "./Lending.sol";
import {Pool} from "./Pool.sol";
contract PoolV2 is Pool {function version() external pure returns(uint){return 2;}}
contract LendingV2 is Lending {function version() external pure returns(uint){return 2;}}
contract VaultV2 is MinerVault {function version() external pure returns(uint){return 2;}}
