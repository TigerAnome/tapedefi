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
 await send(loan.quote(u(30),100000))
 await send(loan.connect(a).borrow(1,u(10),u(30),800,8000,100000))
 const impl=await deploy('CapacityLending',admin)
 await send(loan.upgradeToAndCall(impl.target,'0x'))
 const c=at('CapacityLending',L,admin),user=c.connect(a)
 assert.equal((await c.positions(1)).trigger,u(24));assert.equal(await c.fresh(),false)
 await fails(c.quote.staticCall(u(30),100000));await fails(user.borrow.staticCall(2,u(10),u(30),800,8000,100000))
 const now=async()=>Number((await rpc.getBlock('latest')).timestamp)
 const samples=Array(5).fill(E.parseEther('8'))
 const report=async(fx=600000000,s=samples)=>[s,fx,100000,1000,1000,await now(),E.id('test')]
 await advance(2)
 await fails(user.publish.staticCall(...await report()))
 await fails(c.publish.staticCall(...await report(600000000,[1n,...samples.slice(1)])))
 await send(c.publish(...await report()))
 const m=await c.valuation(1),n=await c.valuation(2)
 assert.equal(m.referenceWei,E.parseEther('0.1048'));assert.equal(n.referenceWei,E.parseEther('4.8976'))
 assert.equal(m.accepted,50304000n);assert.equal(m.maxLoan,35212800n);assert.equal((await c.valuation(4)).usable,false)
 await send(c.exclude(2,true));assert.equal((await c.valuation(2)).usable,false)
 await send(c.exclude(2,false))
 await send(c.publish(...await report(468750000)))
 const v=await c.valuation(3);assert.equal(v.accepted,u(30));assert.equal(v.maxLoan,u(21));assert.equal(v.trigger,u(24))
 await fails(user.borrowCapacity.staticCall(2,u(5),n.terms))
 await fails(user.borrowCapacity.staticCall(3,u(21)+1n,v.terms))
 await send(user.borrowCapacity(3,u(12),v.terms))
 await fails(c.recover.staticCall(2))
 await send(c.publish(...await report(375000016)));await fails(c.recover.staticCall(2))
 await send(c.publish(...await report(375000000)));await send(c.recover(2))
 assert.equal(await nft.ownerOf(3),admin.address)
 await send(c.invalidate());assert.equal(await c.fresh(),false)
 await send(c.publish(...await report()))
 const active=await c.valuation(2);await advance(3601);await fails(user.borrowCapacity.staticCall(2,u(5),active.terms))
 await fails(c.recover.staticCall(1))
 await send(bem.transfer(a.address,b(5)));await send(bem.connect(a).approve(L,b(5)));await send(usd.connect(a).approve(P,u(10)))
 await send(user.repay(1,b(5)));assert.equal(await nft.ownerOf(1),a.address)
 pass('upgrade, two daily rates, exclusion, inactive, median, LTV, 24.000001 vs 24, stale repayment')
})().catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').slice(-4));process.exitCode=1}).finally(()=>chain.disconnect())
