// Optional staging bridge. Never loaded by the public trial. Supply a pinned
// test deployment at build time, never from a URL, local storage or a form.
async function testMarket(provider,config){
 const {chain,book,nft,asset,oracle}=config
 if(![97,31337].includes(chain))throw Error('Test networks only')
 const request=(method,...params)=>provider.request({method,params})
 const addr=n=>'0x'+n.toString(16).padStart(40,'0')
 const encode=(s,...args)=>'0x'+s+args.map(x=>BigInt(x).toString(16).padStart(64,'0')).join('')
 const read=async(to,data,block='latest')=>{
  const raw=await request('eth_call',{to,data},block)
  if(!/^0x([0-9a-f]{64})+$/i.test(raw))throw Error('Invalid chain response')
  return raw.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x))
 }
 const account=(await request('eth_requestAccounts'))[0]?.toLowerCase()
 async function verify(){
  if(!account||Number(await request('eth_chainId'))!==chain||(await request('eth_accounts'))[0]?.toLowerCase()!==account)throw Error('Check wallet account and test network')
 }
 await verify()
 for(const [sel,expected] of Object.entries({'349dc329':nft,'2f48ab7d':asset,'426a0c88':oracle,a53e5412:86400,'5ea25e28':2592000,bd64486a:1000})){
  if((await read(book,encode(sel)))[0]!==BigInt(expected))throw Error('Unexpected deployment')
 }
 async function write(to,data){
  await verify()
  const tx={to,from:account,data}
  const estimate=BigInt(await request('eth_estimateGas',tx))
  await verify()
  const hash=await request('eth_sendTransaction',{...tx,gas:'0x'+(estimate*13n/10n).toString(16),chainId:'0x'+chain.toString(16)})
  for(let i=0;i<80;i++){
   const receipt=await request('eth_getTransactionReceipt',hash)
   if(receipt){
    if(+receipt.status!==1||receipt.from.toLowerCase()!==account||receipt.to.toLowerCase()!==to.toLowerCase())throw Error('Receipt mismatch')
    return hash
   }
   await new Promise(resolve=>setTimeout(resolve,1500))
  }
  throw Error('Check pending transaction '+hash)
 }
 const limit=async amount=>{
  if((await read(asset,encode('dd62ed3e',account,book)))[0]<amount)await write(asset,encode('095ea7b3',book,amount))
 }
 const order=(id,block)=>read(book,encode('a85c38ef',id),block)
 async function list(){
  await verify()
  const head=await request('eth_getBlockByNumber','latest',false)
  const count=Number((await read(book,encode('06661abd'),head.number))[0])
  const rows=[]
  for(let i=1;i<=count;i+=8){
   const batch=await Promise.all(Array.from({length:Math.min(8,count-i+1)},(_,j)=>order(i+j,head.number)))
   batch.forEach(([borrower,lender,token,amount,value,tier,expires,start,state],j)=>{
    rows.push({id:i+j,borrower:addr(borrower),lender:addr(lender),token:String(token),amount:Number(amount)/1e18,value:Number(value)/1e18,tier:Number(tier),expires:Number(expires)*1000,start:Number(start)*1000,status:Number(state)})
   })
  }
  const offers=[],n=Number((await read(book,encode('1115c24d'),head.number))[0])
  for(const row of rows)row.aprBps=Number((await read(book,encode('52ae32c7',row.id),head.number))[0])
  for(let i=1;i<=n;i++){
   const [lender,amount,rate,expires,closed]=await read(book,encode('8a72ea6a',i),head.number)
   offers.push({id:i,lender:addr(lender),amount,aprBps:Number(rate),expires:Number(expires)*1000,closed:!!closed})
  }
  return {now:Number(head.timestamp)*1000,rows,offers}
 }
 return {account,list,
  async value(id){
   await verify()
   if((await read(nft,encode('6352211e',id)))[0]!==BigInt(account))throw Error('Not your test NFT')
   return (await read(oracle,encode('fab8e305',nft,id)))[0]
  },
  async lock(id,amount,tier){
   if(amount<=0n||2n*amount>await this.value(id))throw Error('Ineligible')
   if((await read(nft,encode('081812fc',id)))[0]!==BigInt(book))await write(nft,encode('095ea7b3',book,id))
   return write(book,encode('19aeb490',id,amount,tier))
  },
  async offer(amount,extraBps){
   if(amount<=0n||extraBps<0n||extraBps>5200n)throw Error('Invalid terms')
   await limit(amount)
   return write(book,encode('a1920586',amount,extraBps))
  },
  cancelOffer:id=>write(book,encode('ef706adf',id)),
  async take(id,token){
   const [owner,amount,,expires,closed]=await read(book,encode('8a72ea6a',id))
   if(closed||owner===BigInt(account)||!expires||2n*amount>await this.value(token))throw Error('Unavailable')
   if((await read(nft,encode('081812fc',token)))[0]!==BigInt(book))await write(nft,encode('095ea7b3',book,token))
   return write(book,encode('978b7c02',id,token))
  },
  async fund(id){
   const o=await order(id)
   if(o[8]!==1n||o[0]===BigInt(account))throw Error('Unavailable')
   await request('eth_call',{to:book,from:account,data:encode('06661abd')},'latest')
   await limit(o[3])
   return write(book,encode('ca1d209d',id))
  },
  async repay(id){
   const o=await order(id)
   if(o[8]!==2n||o[0]!==BigInt(account)||(await this.auction(id)).reason!==0n)throw Error('Unavailable')
   const [rate]=await read(book,encode('52ae32c7',id))
   await limit(o[3]+o[3]*rate*30n/3650000n)
   return write(book,encode('371fd8e6',id))
  },
  async auction(id){
   await verify()
   const tag=await request('eth_blockNumber')
   const [[reason,value],[threshold],sale]=await Promise.all(['ed684cc6','31eb7a1a','571a26a0'].map(s=>read(book,encode(s,id),tag)))
   return {reason,value,threshold,sale}
  },
  startAuction:id=>write(book,encode('065de74c',id)),
  async bid(id,amount){
   const {sale}=await this.auction(id),o=await order(id)
   if(o[8]!==5n||o[0]===BigInt(account)||amount<=sale[6]||amount<o[3]+sale[3])throw Error('Invalid bid')
   await limit(amount)
   return write(book,encode('598647f8',id,amount))
  },
  refund:()=>write(book,encode('590e1ae3')),
  finish:id=>write(book,encode('d353a1cb',id)),
  release:id=>write(book,encode('37bdc99b',id))
 }
}
if(typeof module!=='undefined')module.exports=testMarket
