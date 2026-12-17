const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=readFileSync('workout-cloud.js','utf8').replace(/import\(\s*'https:[^']+'\s*\)/,'Promise.resolve(sdk)');
const blank=()=>({workouts:[],active:null,templates:[],customEx:[],soreness:[]});
let remote=null;
function device(guest=blank(), configured=true){
  const mem=new Map();
  let user=null, callback, timer, state=structuredClone(guest);
  const mk=()=>({listeners:{},addEventListener(k,f){this.listeners[k]=f}});
  const buttons=['sync','adopt','logout','restore'].map(cloud=>({...mk(),dataset:{cloud}}));
  const form={...mk(),elements:{email:{value:'x@y.test'},password:{value:'pw'}},querySelector:()=>({})};
  const status={};
  const box={querySelector:s=>s==='form'?form:status,querySelectorAll:()=>buttons};
  const client={auth:{
    onAuthStateChange(f){callback=f},
    getSession:async()=>({data:{session:user&&{user}}}),
    signInWithPassword:async()=>({data:{session:{user:(user={id:'owner'})}}}),
    signOut:async()=>{user=null;return{}}
  },from(){
    let mode='read', values, revision;
    return {select(){return this},eq(k,v){if(k==='revision')revision=v;return this},
      insert(v){mode='insert';values=v;return this},update(v){mode='update';values=v;return this},
      async maybeSingle(){
        if(mode==='read')return {data:structuredClone(remote)};
        if(mode==='insert'&&remote)return {error:{code:'23505'}};
        if(mode==='update'&&remote?.revision!==revision)return {data:null};
        remote=structuredClone(values);return{data:{revision:remote.revision}};
      }};
  }};
  const document={getElementById:()=>box,addEventListener(){}};
  const window={WORKOUT_CLOUD:configured?{url:'https://abc.supabase.co',publishableKey:'sb_publishable_fake'}:{},addEventListener(){}};
  const context={window,document,sdk:{createClient:()=>client},confirm:()=>true,
    localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},
    setTimeout:(f,n)=>{timer=f;return 1},clearTimeout:()=>{timer=null}};
  vm.runInNewContext(source,context);
  const it=window.initWorkoutCloud({loadGuest:()=>structuredClone(guest),getState:()=>state,setState:s=>state=s,defaults:blank});
  return {state:()=>state,status,buttons:Object.fromEntries(buttons.map(b=>[b.dataset.cloud,b])),
    async login(){await form.listeners.submit({preventDefault(){}});await new Promise(setImmediate);},
    save(){return it.save()},async tick(){await timer?.()},mern:mem};
}
(async()=>{
  const past={...blank(),workouts:[{id:'jan'}]};
  const disabled=device(past,false);
  assert.equal(disabled.save(),false);
  assert.equal(disabled.state().workouts[0].id,'jan');
  const phone=device(past);await phone.login();
  assert.equal(remote,null);assert.equal(phone.buttons.adopt.hidden,false);
  phone.buttons.adopt.onclick();await phone.tick();
  assert.equal(remote.payload.workouts[0].id,'jan');assert.equal(remote.revision,1);
  const pc=device();await pc.login();assert.equal(pc.state().workouts[0].id,'jan');
  phone.state().workouts.push({id:'phone'});phone.save();await phone.tick();
  pc.state().workouts.push({id:'pc'});pc.save();await pc.tick();
  assert.equal(remote.payload.workouts[1].id,'phone');
  assert.equal(pc.state().workouts[1].id,'pc');assert.match(pc.status.textContent,/не затёрта/);
  await pc.buttons.restore.onclick();
  assert.equal(pc.state().workouts[1].id,'phone');
  assert.equal(JSON.parse(pc.mern.get('trenlog.cloud.v1.owner.before-restore')).workouts[1].id,'pc');
  await phone.buttons.logout.onclick();
  assert.equal(phone.state().workouts.length,1);
  console.log('Mock sync: disabled, guest migration, second device, conflict, restore, logout passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
