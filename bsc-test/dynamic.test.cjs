const C=require('./build.cjs'),ganache=require('ganache'),E=require('ethers'),assert=require('node:assert/strict');
const chain=ganache.provider({chain:{chainId:31337,hardfork:'shanghai'},miner:{timestampIncrement:1},logging:{quiet:true}});
const rpc=new E.BrowserProvider(chain,undefined,{cacheTimeout:-1});rpc.pollingInterval=20;
const u=n=>BigInt(n)*1000000n,b=n=>BigInt(n)*100000000n;
const send=async p=>(await p).wait(), pass=s=>console.log('PASS',s);
async function fails(p){await assert.rejects(p,e=>e.code==='CALL_EXCEPTION')}
const advance=async seconds=>{await chain.request({method:'evm_increaseTime',params:[seconds]});await chain.request({method:'evm_mine',params:[]})};
const at=(name,address,user)=>new E.Contract(address,C[name].abi,user);
async function deploy(name,user){
 const f=new E.ContractFactory(C[name].abi,'0x'+C[name].evm.bytecode.object,user);
 const c=await f.deploy();await c.waitForDeployment();return c;
}
(async()=>{
 const [admin,saver,a,z]=await Promise.all([0,1,2,3].map(i=>rpc.getSigner(i)));
 const suite=await deploy('Sandbox',admin);
 console.log('deployment gas',(await suite.deploymentTransaction().wait()).gasUsed.toString());
 const pool=at('Pool',await suite.pool(),admin),loan=at('Lending',await suite.lending(),admin),
 nft=at('SmallMiner',await suite.miner(),admin),usd=at('TestCoin',await suite.usdt(),admin),
 bem=at('TestCoin',await suite.bem(),admin),beacon=at('UpgradeableBeacon',await suite.beacon(),admin);
 const P=pool.target,L=loan.target
 await send(usd.approve(P,u(10000)));await send(pool.deposit(u(10000),12))
 for(const [id,d] of [[1,1310000],[2,61220000],[3,1000000],[4,1000000]]){
 await send(nft.mint(a.address,id,d,true,id!==4));await send(nft.connect(a).approve(L,id))}
 const impl=await deploy('DynamicLending',admin),c=at('DynamicLending',L,admin),user=c.connect(a)
 await send(loan.upgradeToAndCall(impl.target,c.interface.encodeFunctionData('initDynamic')))
 const mon=at('TestPoD',await c.monitor(),admin)
 const publish=async()=>send(c.publish(Array(5).fill(E.parseEther('8')),600000000,100000,1000,1000,(await rpc.getBlock('latest')).timestamp,E.id('simulation')))
 await publish()
 const v=await c.valuation(1)
 assert.equal(v.daily,720000000000n*99n*3n/163005300n)
 await send(user.borrowCapacity(1,u(12),v.terms))
 assert.equal(await c.openingDaily(1),v.daily)
 await fails(c.recover.staticCall(1))
 const set=async(id,status,h)=>send(mon.configure(id,[status,false,3,0,0,h,0,0]))
 for(const status of [0,2,3,4]){
  await set(1,status,3);await set(2,status,3)
  await fails(c.recover.staticCall(1));await fails(user.borrowCapacity.staticCall(2,u(1),E.ZeroHash))
  assert.equal((await c.valuation(2)).usable,false)
 }
 await set(1,1,2);assert.ok((await c.valuation(1)).accepted<v.trigger)
 await set(1,1,3);await set(2,1,3)
 const prev=await c.valuation(2)
 const pools=(n,down=false)=>send(mon.pools(720000000000,1630053*n,41297,100,down))
 await pools(2);assert.equal((await c.valuation(1)).daily,v.daily/2n)
 await fails(user.borrowCapacity.staticCall(2,u(1),prev.terms))
 await advance(3601);await fails(c.recover.staticCall(1));await fails(user.borrowCapacity.staticCall(2,u(1),prev.terms))
 await publish();await send(c.connect(z).recover(1));assert.equal(await nft.ownerOf(1),admin.address)
 await send(user.borrowCapacity(2,u(10),(await c.valuation(2)).terms))
 const vault=(await c.positions(2)).vault
 const implV=await deploy("SettlementVault",admin);await send(beacon.upgradeTo(implV.target))
 const mv=at("SettlementVault",vault,a);assert.equal(await mv.borrower(),a.address);await fails(mv.payOnReturn.staticCall())
 await send(bem.transfer(vault,b(1)))
 await set(2,2,0);await pools(1,true);await advance(3601)
 await fails(c.valuation(2));await fails(c.recover.staticCall(2))
 await send(user.claim(2,false));await send(bem.connect(a).approve(L,b(1)));await send(usd.connect(a).approve(P,u(10)))
 await send(bem.transfer(vault,b(2)));const before=await bem.balanceOf(a.address)
 await send(user.repay(2,b(1)));assert.equal(await nft.ownerOf(2),a.address)
 assert.equal(await bem.balanceOf(vault),0n);assert.ok(await bem.balanceOf(a.address)>before+b(2)-100000n);await fails(user.claim.staticCall(2,false))
 const oldVault=(await c.positions(1)).vault;await send(bem.transfer(oldVault,b(1)));await send(user.claim(1,false));assert.equal(await bem.balanceOf(oldVault),0n)
 pass("beacon upgrade, automatic payout, no duplicate, previous vault withdrawal")
 pass('normal, idle, revoked, cooling, stopped, reduced H, doubled network, stale, recovery, failed feed, withdrawal, repayment, NFT return')
})().catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').slice(-4));process.exitCode=1}).finally(()=>chain.disconnect())
