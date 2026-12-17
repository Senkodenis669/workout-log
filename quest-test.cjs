const assert=require('node:assert/strict');
const {classes,relics,trials,makeHero,enemy,intent,heroAttack,prepare,pickLoot,loadUnlocks}=require('./quest.js');
const fake={hp:6,push:10,legs:10,core:10,pull:10,days:3};
Object.freeze(fake);
const h=makeHero('rogue',fake,'lens');
assert.equal(h.max,68);
assert.equal(h.base,14);
assert.equal(h.agility,1);
assert.equal(h.ward,3);
const e=enemy(2,false,true,()=>0);
assert.equal(e.name,'Архивариус Ноль');
prepare(h);
assert.equal(h.armor,3);
assert.equal(heroAttack(h,e,'skill'),null);
heroAttack(h,e,'guard');
assert.equal(e.armor,12);
assert.equal(h.charge,2);
assert.equal(intent(e)[2],'pierce');
heroAttack(h,e,'guard');
assert.equal(h.charge,3);
assert.ok(h.hp<h.max);
e.hp=60;e.armor=12;
const hp=h.hp;
heroAttack(h,e,'skill');
assert.equal(h.hp,hp);
assert.equal(e.armor,12);
assert.equal(e.phase,2);
assert.equal(e.hp,24);
const w=makeHero('knight',{},'thorn'), f=enemy(0,false,false,()=>0);
prepare(w);
heroAttack(w,f,'guard');
assert.equal(f.hp,16);
assert.equal(w.hp,w.max);
w.hp=15;
heroAttack(w,f,'potion');
assert.equal(w.potions,1);
assert.equal(w.used,1);
const saved=makeHero('mage',{},'banner');saved.hp=1;prepare(saved);heroAttack(saved,enemy(0,false,false,()=>0),'hit');assert.equal(saved.hp,10);
assert.deepEqual(loadUnlocks({getItem:()=>JSON.stringify(['habit','iron','__proto__'])}),['habit','iron']);
assert.equal(pickLoot(h,()=>0).includes('lens'),false);
for(const [_,__,reward] of Object.values(trials))assert.ok(relics[reward]);
for(const [classId] of Object.entries(classes)){
 const p=makeHero(classId,{});
 for(let zone=0;zone<4;zone++){
  for(const boss of [false,true]){
   const foe=enemy(zone,false,boss,()=>0);
   prepare(p);
   for(let turn=0;foe.hp>0&&p.hp>0&&turn<30;turn++){
    const [_,pain,kind]=intent(foe),hit=p.base+p.power;
    const def=12+p.agility+Math.floor(p.power/2);
    const act=(foe.hp+foe.armor<=hit)?'hit':p.charge===3?'skill':p.hp<33&&p.potions&&pain<17?'potion':pain>=Math.min(def,13)&&kind!=='pierce'?'guard':'hit';
    heroAttack(p,foe,act);
   }
   assert.equal(foe.hp,0,classId+' zone '+zone+' boss='+boss);
   assert.ok(p.hp>0);
   if(boss){p.level++;p.power+=4;p.max+=6;p.hp=Math.min(p.max,p.hp+21);p.potions=Math.min(3,p.potions+1);}
   else p.hp=Math.min(p.max,p.hp+24);
  }
 }
}
console.log('Quest: all classes clear four bosses without training bonuses, hero logic, relics, armor, phase II and rewards verified.');
