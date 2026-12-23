// Run from repository root after npm ci --prefix bsc-test. Local fixtures only.
const req=require('module').createRequire(require('path').resolve(__dirname,'../bsc-test/package.json'))
const E=req('ethers'),solc=req('solc'),ganache=req('ganache'),assert=require('node:assert/strict'),fs=require('node:fs')
const input={language:'Solidity',sources:{'FixedSavings.sol':{content:fs.readFileSync(__dirname+'/FixedSavings.sol','utf8')},'Fixtures.sol':{content:`
// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./FixedSavings.sol";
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
contract Next is FixedSavings {function version() external pure returns(uint){return 2;}}
`}},settings:{evmVersion:'paris',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}}
const output=JSON.parse(solc.compile(JSON.stringify(input),{import:f=>({contents:fs.readFileSync(__dirname+'/../bsc-test/node_modules/'+f,'utf8')})}))
for(const err of output.errors||[])if(err.severity==='error')throw Error(err.formattedMessage)
const built=Object.assign({},...Object.values(output.contracts))
const chain=ganache.provider({chain:{chainId:56,time:new Date('2028-01-31T12:00:00Z')},miner:{timestampIncrement:1},logging:{quiet:true}})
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
 const gov=await deploy('Gov'),impl=await deploy('FixedSavings')
 const init=impl.interface.encodeFunctionData('initialize',[gov.target,400n*unit])
 const proxy=await deploy('ERC1967Proxy',impl.target,init)
 const pool=impl.attach(proxy.target),A=pool.connect(a),B=pool.connect(b)
 const command=(c,m,...args)=>wait(gov.callAsGov(c.target,c.interface.encodeFunctionData(m,args)))
 await assert.rejects(A.initialize.staticCall(gov.target,unit))
 await wait(token.mint(gov.target,20n*unit))
 await wait(token.mint(a.address,400n*unit))
 await wait(token.connect(a).approve(pool.target,400n*unit))
 await command(token,'approve',pool.target,20n*unit)
 await command(pool,'setPaused',false)
 await assert.rejects(A.deposit.staticCall(unit,1,591))
 await command(pool,'fund',20n*unit)
 await assert.rejects(A.deposit.staticCall(unit,1,695))
 await assert.rejects(A.deposit.staticCall(unit,2,591))
 await assert.rejects(A.deposit.staticCall(401n*unit,1,591))
 const terms=[1,3,6,12],fees=[591,658,675,695],gas={gasLimit:350000}
 const ts=async()=>BigInt((await p.getBlock('latest')).timestamp)
 const jump=async t=>{await chain.request({method:'evm_increaseTime',params:[Number(t-await ts()-1n)]});await chain.request({method:'evm_mine',params:[]});assert.equal(await ts(),t)}
 for(let i=0;i<4;i++){
  await wait(A.deposit(100n*unit,terms[i],fees[i],gas))
  const d=await pool.positions(i+1)
  assert.equal(new Date(Number(d.maturity)*1000).toISOString().slice(0,10),['2028-02-29','2028-04-30','2028-07-31','2029-01-31'][i])
  assert.equal(d.totalInterest,100n*unit*BigInt(terms[i]*fees[i])/120000n)
 }
 await command(pool,'setPaused',true)
 await jump(await ts()+86400n)
 await assert.rejects(B.claim.staticCall(1))
 await assert.rejects(A.redeem.staticCall(1))
 for(const id of [1,2,3,4]){
  const d=await pool.positions(id)
  for(let k=0;k<2;k++){
   const before=await token.balanceOf(a.address)
   await wait(A.claim(id,gas))
   const after=await pool.positions(id)
   assert.equal(after.claimed,d.totalInterest*((await ts())-d.start)/(d.maturity-d.start))
   assert.ok(await token.balanceOf(a.address)>before)
   await assert.rejects(A.claim.staticCall(id))
   await jump(await ts()+60n)
  }
 }
 const next=await deploy('Next')
 await assert.rejects(B.upgradeToAndCall.staticCall(next.target,'0x'))
 const before=[...await pool.positions(1)]
 await command(pool,'upgradeToAndCall',next.target,'0x')
 assert.deepEqual([...await pool.positions(1)],before)
 for(const id of [1,2,3,4]){
  const d=await pool.positions(id)
  await jump(d.maturity-1n)
  await assert.rejects(A.redeem.staticCall(id))
  await jump(d.maturity)
  await assert.rejects(B.redeem.staticCall(id))
  if(id===4)await wait(A.claim(id,gas))
  await wait(A.redeem(id,gas))
  await assert.rejects(A.redeem.staticCall(id))
  await assert.rejects(A.claim.staticCall(id))
 }
 assert.equal(await pool.due(),0n)
 assert.equal(await pool.principal(),0n)
 assert.equal(await token.balanceOf(a.address),E.parseEther('412.4625'))
 assert.equal(await token.balanceOf(pool.target),E.parseEther('7.5375'))
 console.log('PASS four calendar terms, leap day, account isolation, two early claims each, upgrade, redemption and reserves')
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1}).finally(()=>chain.disconnect())
