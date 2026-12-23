// Local routing fixtures. Run from repository root after npm ci --prefix bsc-test.
const req=require('module').createRequire(require('path').resolve(__dirname,'../bsc-test/package.json'))
const E=req('ethers'),solc=req('solc'),ganache=req('ganache'),assert=require('node:assert/strict'),fs=require('node:fs')
const input={language:'Solidity',sources:{'PrincipalVault.sol':{content:fs.readFileSync(__dirname+'/PrincipalVault.sol','utf8')},'Fixtures.sol':{content:`
// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./PrincipalVaultV2.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
contract Coin is ERC20 {
 constructor() ERC20("Test","TEST"){}
 function mint(address a,uint n) external {_mint(a,n);}
}
contract Gov {
 function getThreshold() external pure returns(uint){return 2;}
 address immutable owner=msg.sender;
 function callAsGov(address target,bytes calldata data) external {
  require(msg.sender==owner);
  (bool ok,)=target.call(data);
  require(ok);
 }
}
contract Next is FixedSavings {function version() external pure returns(uint){return 2;}}
`}},settings:{evmVersion:'paris',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','storageLayout','evm.bytecode.object','evm.deployedBytecode.object']}}}}
const output=JSON.parse(solc.compile(JSON.stringify(input),{import:f=>({contents:fs.readFileSync(__dirname+'/'+(f.startsWith('@')?'../bsc-test/node_modules/':'')+f,'utf8')})}))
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
 const gov=await deploy('Gov'),safe=gov,engine=await deploy('Gov')
 const create=async(name,...args)=>{
  const impl=await deploy(name)
  const proxy=await deploy('ERC1967Proxy',impl.target,impl.interface.encodeFunctionData('initialize',[gov.target,...args]))
  return impl.attach(proxy.target)
 }
 const flex=await create('RoutedFlexible'),term=await create('RoutedFixed',100n*unit)
 let vault=await create('PrincipalVault',safe.target,flex.target,term.target)
 const run=(who,c,m,...args)=>wait(who.callAsGov(c.target,c.interface.encodeFunctionData(m,args),{gasLimit:1500000}))
 const cmd=(...args)=>run(gov,...args)
 const check=async()=>{
  const principal=await flex.principal()+await term.principal()
  assert.equal(principal,await vault.hot()+await vault.coldDue()+await vault.outstanding())
  assert.equal(await token.balanceOf(vault.target),await vault.hot())
  assert.equal(await token.balanceOf(term.target),await term.available()+await term.due())
  assert.equal(await token.balanceOf(flex.target),await flex.reserve())
  for(const pool of [flex,term])assert.equal(await vault.book(pool.target),await pool.principal())
 }
 await wait(token.mint(gov.target,10n*unit))
 await wait(token.mint(a.address,200n*unit))
 for(const pool of [flex,term]){
  await cmd(pool,'bind',vault.target)
  await cmd(token,'approve',pool.target,10n*unit)
 }
 await cmd(flex,'start',100n*unit,365*86400)
 await cmd(term,'fund',7n*unit)
 for(const pool of [flex,term])await cmd(pool,'setPaused',false)
 const end=await flex.end(),gas={gasLimit:1000000}
 await assert.rejects(flex.connect(a).deposit.staticCall(100n*unit,end))
 await assert.rejects(vault.connect(b).setCreditLine.staticCall(engine.target,unit))
 await cmd(vault,'setCreditLine',engine.target,20n*unit)
 await cmd(vault,'setPaused',false)
 // Give enough allowance for the cold leg only. The second leg must unwind the first.
 await wait(token.connect(a).approve(vault.target,70n*unit))
 await assert.rejects(vault.connect(b).split.staticCall(a.address,unit))
 await assert.rejects(wait(flex.connect(a).deposit(100n*unit,end,gas)))
 assert.equal(await token.balanceOf(a.address),200n*unit)
 assert.equal(await token.balanceOf(safe.target),0n)
 assert.equal(await vault.coldDue(),0n)
 await check()
 for(const [pool,params] of [[flex,[end]],[term,[1,591]]]){
  await wait(token.connect(a).approve(vault.target,100n*unit))
  const receipt=await wait(pool.connect(a).deposit(100n*unit,...params,gas))
  const transfers=receipt.logs.filter(l=>l.address.toLowerCase()===coin.toLowerCase())
   .map(l=>token.interface.parseLog(l)).filter(e=>e.name==='Transfer')
   .map(e=>[e.args.from,e.args.to,e.args.value])
  assert.deepEqual(transfers,[[a.address,safe.target,70n*unit],[a.address,vault.target,30n*unit]])
  assert.equal(await token.allowance(a.address,vault.target),0n)
  await check()
 }
 await check()
 assert.equal(await token.balanceOf(safe.target),140n*unit)
 assert.equal(await vault.hot(),60n*unit)
 await assert.rejects(vault.connect(b).draw.staticCall(b.address,unit))
 await assert.rejects(vault.connect(b).release.staticCall(b.address,unit))
 await assert.rejects(vault.connect(a).refill.staticCall(unit))
 await assert.rejects(run(engine,vault,'draw',b.address,21n*unit))
 await run(engine,vault,'draw',engine.target,20n*unit)
 await wait(flex.connect(a).withdraw(40n*unit,gas))
 await check()
 assert.equal(await vault.hot(),0n)
 await cmd(vault,'setPaused',true)
 await chain.request({method:'evm_increaseTime',params:[32*86400]})
 await chain.request({method:'evm_mine',params:[]})
 await assert.rejects(flex.connect(a).withdraw.staticCall(unit))
 await assert.rejects(term.connect(a).redeem.staticCall(1))
 await wait(flex.connect(a).claim(gas))
 await wait(term.connect(a).claim(1,gas))
 await check()
 assert.equal(await term.due(),0n)
 await run(engine,token,'approve',vault.target,20n*unit)
 await run(engine,vault,'repayPrincipal',20n*unit)
 const layout=n=>built[n].storageLayout.storage.map(({label,slot,offset,type})=>[label,slot,offset,type])
 assert.deepEqual(layout('PrincipalVaultV2'),layout('PrincipalVault'))
 const next=await deploy('PrincipalVaultV2')
 await assert.rejects(vault.connect(b).upgradeToAndCall.staticCall(next.target,'0x'))
 await cmd(vault,'upgradeToAndCall',next.target,'0x')
 vault=next.attach(vault.target)
 assert.equal(await vault.owner(),safe.target)
 assert.equal(await vault.coldSafe(),safe.target)
 assert.equal(await vault.paused(),true)
 await check()
 await assert.rejects(run(safe,vault,'refill',unit))
 await assert.rejects(cmd(vault,'setCreditLine',safe.target,unit))
 const send=n=>run(safe,token,'transfer',vault.target,n*unit)
 await send(79n)
 assert.equal((await vault.liquidity()).withdrawable,99n*unit)
 await assert.rejects(term.connect(a).redeem.staticCall(1))
 assert.equal(await vault.coldDue(),140n*unit)
 await send(1n)
 assert.equal((await vault.liquidity()).aboveTarget,52n*unit)
 await wait(term.connect(a).redeem(1,gas))
 await check()
 assert.equal(await vault.coldDue(),60n*unit)
 await send(60n)
 assert.equal(await token.allowance(safe.target,vault.target),0n)
 await wait(flex.connect(a).withdraw(60n*unit,gas))
 await check()
 assert.equal(await vault.hot()+await vault.coldDue(),0n)
 assert.equal(await token.balanceOf(a.address),210n*unit-await flex.reserve()-await term.available())
 await wait(token.mint(b.address,unit))
 await wait(token.connect(b).transfer(vault.target,unit))
 assert.equal((await vault.liquidity()).excess,unit)
 assert.equal((await vault.liquidity()).withdrawable,0n)
 assert.equal(await flex.principal()+await term.principal(),0n)
 console.log('PASS upgrade with active deposits, layout, no Safe allowance, direct transfers, partial shortfall, exposure, redemption and excess')
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1}).finally(()=>chain.disconnect())
