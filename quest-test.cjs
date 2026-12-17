const assert=require('node:assert/strict');
const {weapons,skills,relics,goals,makeHero,enemy,intent,heroAttack,prepare,gymProgress,unlocked}=require('./quest.js');
const {groupOf}=require('./arena.js');
const catalog={a:{name:'Жим',type:'w'},b:{name:'Присед',type:'w'},c:{name:'Тяга',type:'w'},d:{name:'Планка',type:'t'},e:{name:'Подтягивания',type:'w',gear:'Гравитрон'}};
const row=(exId,w,r,done=true)=>({exId,sets:[{w,r,done}]});
const session=(date,...exercises)=>({date,exercises});
const source=[
 session('2025-01-03',row('a','20,5',10),row('b',40,8),row('e',38,10)),
 session('2025-01-03',row('a',100,6),row('c',30,8,false)),
 session('2025-01-10',row('a',21,10),row('b',40,9),row('e',39,10),row('d',0,40)),
 session('2025-01-17',row('a',20,10),row('c',40,9)),
 session('2025-01-24',row('d',0,42)),
 session('2026-02-31',row('c',100,8)),
 session('2027-01-01',row('c',100,9))
];
const original=JSON.stringify(source);
const get=id=>catalog[id]||{name:'(удалено)'};
const now=Date.parse('2026-03-01T10:00:00Z');
const results=gymProgress(source,get,groupOf,now);
assert.deepEqual(results,{habit:4,sessions:4,weeks:4,balance:4,variety:5,record:2});
assert.equal(gymProgress(source.slice(0,2),get,groupOf,now).record,0,'different sets on the same day are not separate records');
assert.equal(JSON.stringify(source),original);
assert.equal(unlocked('habit',results),true);
assert.equal(unlocked('record',results),true);
assert.equal(unlocked('sessions',results),false);
const h=makeHero({weapon:'starstaff',skills:['counter','ambush'],relic:'thorn'},{hp:6,push:10,legs:10,core:10,pull:10});
assert.equal(h.max,76);assert.equal(h.base,13);assert.equal(h.ward,3);
const e=enemy(2,false,true,()=>0);prepare(h);
assert.equal(heroAttack(h,e,'skill:flame'),null);
heroAttack(h,e,'guard');assert.equal(e.armor,12);
assert.equal(intent(e)[2],'pierce');heroAttack(h,e,'guard');assert.equal(h.charge,3);
e.hp=60;const hp=h.hp;
heroAttack(h,e,'skill:ambush');assert.equal(h.hp,hp);assert.equal(e.phase,2);assert.equal(e.armor,12);
const blocked=makeHero({weapon:'bow',skills:['counter','flame'],relic:'thorn'},{}), f=enemy(0,false,false,()=>0);
prepare(blocked);heroAttack(blocked,f,'guard');assert.equal(f.hp,16);
f.armor=12;heroAttack(blocked,f,'hit');assert.equal(f.hp,6);assert.equal(f.armor,12);
for(const [id,d] of Object.entries(weapons))if(d[3])assert.ok(goals[d[3]],id);
for(const [id,d] of Object.entries(skills))if(d[2])assert.ok(goals[d[2]],id);
for(const [id,d] of Object.entries(relics))assert.ok(goals[d[2]],id);
for(const weapon of ['bow','sword','staff']){
 const p=makeHero({weapon,skills:['counter','ambush'],relic:''},{});
 for(let zone=0;zone<4;zone++)for(const boss of [false,true]){
   const foe=enemy(zone,false,boss,()=>0);
   prepare(p);
   for(let turn=0;foe.hp>0&&p.hp>0&&turn<30;turn++){
    const [_,pain,kind]=intent(foe),hit=p.base+p.power;
    const def=12+p.agility+Math.floor(p.power/2);
    const act=(foe.hp+foe.armor<=hit)?'hit':p.charge===3?(pain>11?'skill:ambush':'skill:counter'):p.hp<33&&p.potions&&pain<17?'potion':pain>=Math.min(def,13)&&kind!=='pierce'?'guard':'hit';
    heroAttack(p,foe,act);
   }
   assert.equal(foe.hp,0,weapon+' zone '+zone+' boss='+boss);
   assert.ok(p.hp>0);
   if(boss){p.level++;p.power+=4;p.max+=6;p.hp=Math.min(p.max,p.hp+21);p.potions=Math.min(3,p.potions+1);}
   else p.hp=Math.min(p.max,p.hp+24);
 }
}
console.log('Quest: one hero with mixed skills, all four bosses with each starter weapon, gym goals only, comparable performance and no diary writes.');
