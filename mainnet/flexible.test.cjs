// Run from repository root after npm ci --prefix bsc-test. Local fixtures only.
const req=require('module').createRequire(require('path').resolve(__dirname,'../bsc-test/package.json'))
const E=req('ethers'),solc=req('solc'),ganache=req('ganache'),assert=require('node:assert/strict'),fs=require('node:fs')
const input={language:'Solidity',sources:{'FlexibleSavings.sol':{content:fs.readFileSync(__dirname+'/FlexibleSavings.sol','utf8')},'Fixtures.sol':{content:`
// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./FlexibleSavings.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
contract Coin is ERC20 {
 constructor() ERC20("Test","TEST"){}
 function mint(address a,uint n) external {_mint(a,n);}
}
contract Gov {
 address immutable owner=msg.sender;
 function callAsGov(address target,bytes calldata data) external {
  require(msg.sender==owner);
  (bool ok,)=target.call(data);
  require(ok);
 }
}
contract Next is FlexibleSavings {function version() external pure returns(uint){return 2;}}
`}},settings:{evmVersion:'paris',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}}
const output=JSON.parse(solc.compile(JSON.stringify(input),{import:f=>({contents:fs.readFileSync(__dirname+'/../bsc-test/node_modules/'+f,'utf8')})}))
for(const err of output.errors||[])if(err.severity==='error')throw Error(err.formattedMessage)
const built=Object.assign({},...Object.values(output.contracts))
const chain=ganache.provider({chain:{chainId:56},miner:{timestampIncrement:1},logging:{quiet:true}})
const p=new E.BrowserProvider(chain,undefined,{cacheTimeout:-1});p.pollingInterval=20
const wait=async tx=>(await tx).wait()
const coin='0x55d398326f99059fF775485246999027B3197955',unit=10n**18n
;(async()=>{
 const admin=await p.getSigner(),a=await p.getSigner(1),b=await p.getSigner(2)
 const deploy=async(name,...args)=>{
  const c=built[name],d=await new E.ContractFactory(c.abi,'0x'+c.evm.bytecode.object,admin).deploy(...args)
  await d.waitForDeployment();return d
 }
 await chain.request({method:'evm_setAccountCode',params:[coin,'0x'+built.Coin.evm.deployedBytecode.object]})
 const token=new E.Contract(coin,built.Coin.abi,admin)
 const gov=await deploy('Gov'),impl=await deploy('FlexibleSavings')
 const init=impl.interface.encodeFunctionData('initialize',[gov.target])
 await assert.rejects(impl.initialize.staticCall(gov.target))
 const proxy=await deploy('ERC1967Proxy',impl.target,init)
 const pool=impl.attach(proxy.target),A=pool.connect(a),B=pool.connect(b)
 const data=(c,m,...args)=>[c.target,c.interface.encodeFunctionData(m,args)]
 const command=(...args)=>wait(gov.callAsGov(...data(...args)))
 await assert.rejects(A.initialize.staticCall(gov.target))
 const cap=1000n*unit,year=31536000
 assert.equal(await pool.budget(cap,year),30n*unit)
 await assert.rejects(gov.callAsGov.staticCall(...data(pool,'start',cap,year)))
 await wait(token.mint(gov.target,30n*unit))
 await command(token,'approve',pool.target,30n*unit)
 await command(pool,'start',cap,year)
 const end=await pool.end()
 for(const user of [a,b]){
  await wait(token.mint(user.address,cap))
  await wait(token.connect(user).approve(pool.target,cap))
 }
 await assert.rejects(A.deposit.staticCall(unit,end))
 await assert.rejects(A.setPaused.staticCall(false))
 await command(pool,'setPaused',false)
 await assert.rejects(A.deposit.staticCall(unit,end-1n))
 await assert.rejects(A.deposit.staticCall(0,end))
 await wait(A.deposit(600n*unit,end))
 await wait(B.deposit(400n*unit,end))
 await assert.rejects(B.deposit.staticCall(1,end))
 const advance=async n=>{await chain.request({method:'evm_increaseTime',params:[n]});await chain.request({method:'evm_mine',params:[]})}
 await advance(86400)
 const start=(await A.accounts(a.address)).last
 const expected=600n*unit*300n*(BigInt((await p.getBlock('latest')).timestamp)-start)/(10000n*BigInt(year))
 assert.equal(await A.earned(a.address),expected)
 await advance(1)
 await wait(A.claim())
 assert.equal(await A.earned(a.address),0n)
 await assert.rejects(A.claim.staticCall())
 // Immediately after a claim, estimation sees zero elapsed time, mining adds one second.
 const estimate=await A.withdraw.estimateGas(unit)
 const receipt=await wait(A.withdraw(unit,{gasLimit:estimate*130n/100n}))
 assert.equal(await token.balanceOf(pool.target),(await pool.reserve())+cap-unit)
 console.log('Immediate withdrawal estimate / actual gas',estimate,receipt.gasUsed)
 await advance(1)
 await wait(A.deposit(unit,end))
 await advance(1)
 await wait(A.withdraw(100n*unit))
 await advance(1)
 await wait(A.deposit(100n*unit,end))
 const next=await deploy('Next')
 await assert.rejects(A.upgradeToAndCall.staticCall(next.target,'0x'))
 await assert.rejects(gov.callAsGov.staticCall(...data(pool,'upgradeToAndCall',next.target,'0x')))
 await command(pool,'setPaused',true)
 const before=await A.accounts(a.address)
 await command(pool,'upgradeToAndCall',next.target,'0x')
 assert.equal(await next.attach(pool.target).version(),2n)
 assert.deepEqual([...(await A.accounts(a.address))],[...before])
 await wait(A.withdraw(600n*unit))
 await assert.rejects(A.withdraw.staticCall(1))
 await advance(1)
 await wait(A.claim())
 await advance(year)
 const due=await B.earned(b.address)
 await advance(100)
 assert.equal(await B.earned(b.address),due)
 await command(pool,'setPaused',false)
 await assert.rejects(A.deposit.staticCall(unit,end))
 await wait(B.withdraw(400n*unit))
 await wait(B.claim())
 assert.equal(await pool.principal(),0n)
 assert.equal(await token.balanceOf(pool.target),await pool.reserve())
 assert.ok(await token.balanceOf(a.address)>cap && await token.balanceOf(b.address)>cap)
 assert.equal(await token.balanceOf(a.address)+await token.balanceOf(b.address)+await pool.reserve(),2030n*unit)
 console.log('PASS local EVM: funding, interest, 2 users, cap, pause, partial and full withdrawals, UUPS, expiry, reserve reconciliation')
})().catch(e=>{console.error(e.receipt?.gasUsed,e.message.slice(0,180));process.exitCode=1}).finally(()=>chain.disconnect())
