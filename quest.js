/* Tactical campaign. Workout data is read-only. Only game unlock IDs are saved locally. */
(() => {
'use strict';
const classes = {
 knight:['Рыцарь','⚔','Контрудар: урон и щит. Устойчивый боец.',76,10,'Контрудар'],
 rogue:['Следопыт','➶','Засада: пробивает броню и уклоняется от ответа.',62,12,'Засада'],
 mage:['Маг','✧','Пламя: мощный удар и ожог на два хода.',64,9,'Пламя']
};
const relics = {
 thorn:['Щит терновника','Блок отражает 6 урона, если враг атакует.','◇'],
 pact:['Печать демона','Способность даёт +9 урона, но стоит 4 HP.','♢'],
 lens:['Око автомата','Каждая способность пробивает броню и наносит +4 урона.','◉'],
 flask:['Кубок эха','Зелье восстанавливает на 12 HP больше.','❖'],
 moon:['Лунный кинжал','Первый обычный удар в каждом бою наносит +12 урона.','☾'],
 ember:['Сердце кузни','При входе в бой даёт 9 щита на первый ход.','◆'],
 banner:['Знамя дозора','Раз в каждом бою спасает от гибели и оставляет 10 HP.','⚑'],
 crown:['Осколок бога','Начинай каждый бой с полным зарядом способности.','✶'],
 map:['Сапоги тропника','При входе в каждый бой восстанавливает 7 HP.','◈']
};
const trials = {
 hunter:['Чистая победа','Победи Короля клыков, не используя зелье до этой победы.','thorn'],
 abyss:['Через пламя','Победи Вельдара.','pact'],
 iron:['Сбой системы','Победи Архивариуса.','lens'],
 divine:['Сумерки богов','Победи Астраэля.','crown'],
 habit:['Ритм дозора','Отметь завершённые подходы в три разных дня за 28 дней.','banner']
};
const zones = [
 ['Гнилой лес','🌿','Аконт, Король клыков','♜','#7cba7a', [
   ['Гоблин-засадник','🟢',22,[['Ржавый клинок',7],['Наскок',11]]],
   ['Шаман трясины','🟣',25,[['Чары заслона',0,'armor'],['Ядовитая игла',9,'poison']]],
   ['Тролль-мародёр','🪨',35,[['Раскат',4],['Сокрушающий удар',19]]]
 ], [51,[['Королевский рык',0,'charge'],['Костяной таран',23],['Клык',10]],[['Отчаянный наскок',16],['Пробивающий укус',12,'pierce']]]],
 ['Багровая бездна','🔥','Вельдар, Князь пепла','♞','#e78368',[
   ['Бес-костегрыз','👹',31,[['Когти',9],['Искры',11,'poison']]],
   ['Демон-искуситель','🟪',34,[['Кража жизни',11,'drain'],['Пустое обещание',0,'charge'],['Кровавая жатва',17]]],
   ['Адская гончая','🐺',43,[['Взрывной рывок',15],['Клыки',13,'pierce']]]
 ], [76,[['Пылающая кровь',10,'poison'],['Поглощение',12,'drain'],['Адский зов',0,'charge']],[['Пепельная буря',10,'poison'],['Пожирание',18,'drain']]]],
 ['Завод титанов','⚙','Архивариус Ноль','⬡','#75c7cf',[
   ['Латунный страж','🤖',38,[['Бронеплиты',0,'armor'],['Клешня',14]]],
   ['Паук-сборщик','🕷',42,[['Перегрев',9,'poison'],['Сварочный луч',12,'pierce']]],
   ['Медный колосс','⚙',53,[['Экранирование',0,'armor'],['Тройной разряд',22]]]
 ], [95,[['Титановый заслон',0,'armor'],['Режущий луч',17,'pierce'],['Импульс',13]],[['Аварийный экран',0,'armor'],['Аннигилятор',22,'pierce']]]],
 ['Небесный разлом','🌙','Астраэль, Падший бог','☼','#bc9bec',[
   ['Серафим без лица','◈',48,[['Крылья отражения',0,'armor'],['Нимб',16,'pierce']]],
   ['Звёздный оракул','☾',53,[['Открытие врат',0,'charge'],['Звездопад',24],['Распад',12,'poison']]],
   ['Судья затмения','☀',62,[['Лишение света',17,'drain'],['Лезвие луны',19,'pierce']]]
 ], [120,[['Суд звёзд',0,'charge'],['Падение солнца',29],['Венец пустоты',16,'drain']],[['Закон пустоты',21,'pierce'],['Смерть звезды',0,'charge'],['Последний рассвет',29,'poison']]]]
];
const cap=(x,a,b)=>Math.max(a,Math.min(x,b));
function makeHero(type, t, equipped){
 const max=classes[type][3]+(t.hp||0);
 return {type,max,hp:max,base:classes[type][4]+Math.floor((t.push||0)/5),boost:Math.floor((t.pull||0)/8),
  agility:Math.floor((t.legs||0)/7),ward:Math.floor((t.core||0)/3),potions:2,used:0,gold:0,level:1,
  armor:0,charge:0,poison:0,relics:equipped?[equipped]:[],power:0,saved:false,first:true};
}
function enemy(zone, elite, boss, rand){
 const z=zones[zone], row=boss?null:(elite?z[5][2]:z[5][Math.floor(rand()*2)]);
 const hp=boss?z[6][0]:row[2]; 
 return {name:boss?z[2]:row[0],icon:boss?z[3]:row[1], hp,max:hp,boss,elite,turn:0,
  actions:boss?z[6][1]:row[3],phase2:boss?z[6][2]:null,phase:1,armor:0,burn:0};
}
function intent(e){return e.actions[e.turn%e.actions.length];}
function heroAttack(h, e, act) {
 const log=[]; let damage=0, evade=false, pierce=false; const has=id=>h.relics.includes(id);
 const heal=n=>{const before=h.hp;h.hp=cap(h.hp+n,0,h.max);return h.hp-before;};
 if(act==='hit'){
   damage=h.base+h.power+(h.first&&has('moon')?12:0);h.first=false;h.charge=Math.min(3,h.charge+1);
 }else if(act==='guard'){
   h.armor+=12+h.agility+Math.floor(h.power/2);h.charge=Math.min(3,h.charge+2);log.push('Защита выставлена.');
 }else if(act==='skill'&&h.charge===3){
   h.charge=0;damage=h.base*2+h.power+h.boost;
   if(h.type==='knight'){h.armor+=12;damage+=2;}
   if(h.type==='rogue'){evade=true;pierce=true;damage+=3;}
   if(h.type==='mage'){e.burn=2;damage+=5;}
   if(has('pact')){h.hp=Math.max(1,h.hp-4);damage+=9;}
   if(has('lens')){damage+=4;pierce=true;}
 }else if(act==='potion'&&h.potions>0){
   h.potions--;h.used++;log.push('Зелье: +'+heal(25+(has('flask')?12:0))+' HP.');
 }else return null;
 const [label, pain, kind]=intent(e);
 const strike=(n,bypass=false)=>{const blocked=bypass?0:Math.min(e.armor,n);e.armor-=blocked;e.hp=Math.max(0,e.hp-n+blocked);return n-blocked;};
 if(damage>0)log.push('Ты наносишь '+strike(damage,pierce)+' урона.');
 if(e.burn>0&&e.hp>0){e.burn--;log.push('Ожог: '+strike(5,true)+' урона.');}
 if(e.hp>0){
   if(pain>0){
     const absorb=evade?0:Math.min(h.armor,kind==='pierce'?Math.floor(pain/2):pain);
     const dealt=evade?0:pain-absorb;
     h.hp=Math.max(0,h.hp-dealt);log.push(label+': '+(evade?'уклонение':dealt+' HP')+'.');
     if(kind==='poison'&&dealt>0)h.poison=2;
     if(kind==='drain'&&dealt>0)e.hp=cap(e.hp+dealt,0,e.max);
     if(act==='guard'&&absorb>0&&has('thorn')){strike(6,true);log.push('Терновник отражает 6 урона.');}
   }else if(kind==='armor'){e.armor=12;log.push(label+': 12 брони.');}
   else log.push(label+': враг готовит сильный удар.');
   if(h.poison>0){h.poison--;h.hp=Math.max(0,h.hp-3);log.push('Отрава: −3 HP.');}
 }
 h.armor=0;
 if(h.hp<=0&&has('banner')&&!h.saved){h.hp=10;h.saved=true;log.push('Знамя дозора спасает тебя.');}
 e.turn++;
 if(e.phase2&&e.phase===1&&e.hp>0&&e.hp<=e.max/2){
   e.actions=e.phase2;e.phase=2;e.turn=0;log.push('Фаза II: босс меняет тактику!');
 }
 return log;
}
function prepare(h){
 h.armor=h.ward+(h.relics.includes('ember')?9:0);h.poison=0;
 h.charge=h.relics.includes('crown')?3:0;h.saved=false;h.first=true;
 if(h.relics.includes('map'))h.hp=Math.min(h.max,h.hp+7);
}
function pickLoot(h,rand){
 const a=Object.keys(relics).filter(k=>!h.relics.includes(k));
 for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
 return a.slice(0,2);
}
function loadUnlocks(storage) {
 try{const parsed=JSON.parse(storage.getItem('workout-ashen-unlocks-v1')||'[]');return Array.isArray(parsed)?parsed.filter(id=>Object.hasOwn(trials,id)):[];}
 catch{return [];}
}
function mount(root, getTraining, {rand=Math.random, storage=globalThis.localStorage}={}) {
 let unlocked=new Set(loadUnlocks(storage)), chosen='', difficulty='normal', zone=0, h, e, training=getTraining();
 let mode='menu', log=[], options=[], notice='', eliteWon=false;
 const html=(tag,s)=>'<'+tag+'>'+s+'</'+tag+'>';
 function award(id){
   if(unlocked.has(id))return;
   unlocked.add(id);
   try{storage.setItem('workout-ashen-unlocks-v1',JSON.stringify([...unlocked]));}catch{}
   notice='Открыта реликвия: '+relics[trials[id][2]][0]+'! Её можно взять в следующий поход.';
 }
 function begin(elite,boss){
   prepare(h);e=enemy(zone,elite,boss,rand);
   if(difficulty==='hard'){e.hp=e.max=Math.ceil(e.max*1.14);}
   log=[];mode='battle';
 }
 function start(type){
   training=getTraining();
   if(training.days>=3)award('habit');
   h=makeHero(type,training,chosen);zone=0;eliteWon=false;notice='';mode='route';
 }
 function action(act){
   const lines=heroAttack(h,e,act);if(!lines)return;
   log=lines;
   if(h.hp<=0){mode='defeat';return;}
   if(e.hp>0)return;
   h.gold+=e.boss?22:e.elite?20:9;
   if(e.boss){
     if(zone===0&&h.used===0)award('hunter');
     if(zone===1)award('abyss'); if(zone===2)award('iron'); if(zone===3)award('divine');
     mode=zone===3?'victory':'gate';
     h.level++;h.power+=4;h.max+=6;h.hp=Math.min(h.max,h.hp+21);h.potions=Math.min(3,h.potions+1);
   }else{
     eliteWon=e.elite;
     options=pickLoot(h,rand);mode='loot';
   }
 }
 const btn=(act,title,desc='',disabled=false,style='')=>'<button type="button" class="quest-btn '+style+'" data-quest="'+act+'"'+(disabled?' disabled':'')+'><b>'+title+'</b>'+(desc?'<small>'+desc+'</small>':'')+'</button>';
 const rel=(id,act,style)=>btn(act,relics[id][2]+' '+relics[id][0],relics[id][1],false,style);
 const grid=s=>'<div class="quest-grid">'+s+'</div>';
 const glyph=['♜','♞','⬡','☼'];
 const masks=[
  'M36 31 26 10 54 25 80 20 106 25 134 10 124 31 137 47 114 78 99 104 61 104 46 78 23 47Z M43 61 48 90 60 75Z M117 61 112 90 100 75Z',
  'M42 54 19 44 31 13 54 35 71 27 89 27 106 35 129 13 141 44 118 54 112 81 80 109 48 81Z M32 75 13 66 44 104 57 84Z M128 75 147 66 116 104 103 84Z',
  'M16 43 40 30 40 14 120 14 120 30 144 43 144 81 119 92 103 107 57 107 41 92 16 81Z M52 42H108V78H52Z',
  'M80 10 94 33 130 23 119 47 142 62 108 70 95 97 80 110 65 97 52 70 18 62 41 47 30 23 66 33Z M80 29 92 56 80 90 68 56Z'
 ];
 function portrait(i){
  return '<svg class="quest-portrait" viewBox="0 0 160 120"><path d="'+masks[i]+'" fill="#170f20" fill-rule="evenodd" stroke="currentColor" stroke-width="1.7"/><path d="M56 59 72 64 58 67Z M104 59 88 64 102 67Z" fill="currentColor"/></svg>';
 }
 function art(z,icon,boss=false){
   const color=z[4];
   return '<div class="quest-art" aria-hidden="true"><svg viewBox="0 0 640 176" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="quest-sky" x2="0" y2="1"><stop stop-color="#181227"/><stop offset="1" stop-color="'+color+'"/></linearGradient></defs><rect width="640" height="176" fill="url(#quest-sky)"/><circle cx="320" cy="73" r="52" fill="'+color+'" opacity=".32"/><circle cx="320" cy="73" r="39" fill="none" stroke="'+color+'" opacity=".7"/><path fill="#181524" d="M0 94 65 127 129 59 203 139 260 107 320 147 420 75 486 127 548 61 640 121V176H0Z"/><path fill="#12101c" d="M0 143 80 134 134 156 194 140 311 169 367 148 440 165 541 132 640 152V176H0Z"/><path fill="#272232" d="M44 145v-48h18v13h10V97h19v51m459 0v-61h15v12h10V87h16v59M137 149v-30h12v-17h11v18h11v29m302 4v-41h17v-19h12v19h15v42"/></svg>'+(boss?portrait(zones.indexOf(z)):'<span>'+icon+'</span>')+'</div>';
 }
 function render(){
   const z=zones[zone];
   root.style.setProperty('--realm',z[4]);
   let body='';
   if(mode==='menu'){
     const list=[...unlocked].map(id=>trials[id][2]);
     body=art(z,'✶')+html('h2','Хроники Пепла')+
     html('p','Четыре земли. Четыре босса. Выбери героя и собери билд из реликвий. Сражения пошаговые: следующий ход врага виден заранее.')+
     '<div class="quest-kicker">КЛАСС ГЕРОЯ</div>'+grid(Object.entries(classes).map(([k,c])=>btn('start:'+k,c[1]+' '+c[0],c[2])).join(''))+
     '<div class="quest-row">'+btn('difficulty',difficulty==='hard'?'Сложность: Герой':'Сложность: Обычная',difficulty==='hard'?'У врагов на 14% больше здоровья.':'Нажми, чтобы усложнить поход.')+'</div>'+
     '<details class="quest-details" open><summary>Испытания и стартовые реликвии</summary>'+
     '<p>Открытые награды сохраняются в этом браузере. В поход можно взять одну.</p>'+
     (list.length?grid(btn('equip:','Без реликвии','',false,!chosen?'selected':'')+list.map(k=>rel(k,'equip:'+k,chosen===k?'selected':'')).join('')):'')+
     '<ul>'+Object.entries(trials).map(([k,v])=>'<li><b>'+(unlocked.has(k)?'✓ ': '○ ')+v[0]+'</b>: '+v[1]+' <strong>→ '+relics[v[2]][0]+'</strong></li>').join('')+'</ul></details>'+
     '<p class="quest-caption">Дневник за 28 дней: '+(training.days||0)+' дн. · Выносливость +'+(training.hp||0)+' HP · Бонусы групп мышц ограничены, вес поднимать ради игры не нужно.</p>';
   }else if(mode==='route'){
     body=art(z,z[1])+html('h2',z[0])+html('p','Выбери дорогу. После неё предстоит бой с боссом в этой земле.')+
     grid(btn('path:normal','Главная тропа','Обычный противник. После победы: добыча или отдых.')+
          btn('path:elite','Охота на элиту','Более сильный противник. После победы: реликвия и +10 HP.'));
   }else if(mode==='battle'){
     const [label,pain,kind]=intent(e);
     body=art(z,e.icon,e.boss)+html('h2',e.name)+(e.boss?'<div class="quest-kicker">БОСС · ФАЗА '+(e.phase===1?'I':'II')+'</div>':'')+
     '<div class="quest-meter"><label for="quest-enemy-hp">Враг: '+e.hp+' / '+e.max+' HP'+(e.armor?' · Броня '+e.armor:'')+(e.burn?' · Горит':'')+'</label><progress id="quest-enemy-hp" value="'+e.hp+'" max="'+e.max+'"></progress></div>'+
     '<p class="quest-intent"><b>Следующий ход:</b> '+label+(pain?' · '+pain+' урона':'')+({armor:' · 12 брони',poison:' · отрава при попадании',pierce:' · частично пробивает блок',drain:' · лечит врага при попадании',charge:' · подготовка'}[kind]||'')+'</p>'+
     grid(btn('hit','Удар','+'+1+' заряд')+btn('guard','Блок','Щит на ход · +2 заряда')+
        btn('skill',classes[h.type][5],h.charge+'/3 · '+({knight:'урон и щит',rogue:'пробой брони и уклонение',mage:'урон и ожог'}[h.type]),h.charge<3,'power')+
        btn('potion','Зелье · '+h.potions,'Лечение за ход',h.potions<=0))+
     '<p class="quest-log" aria-live="polite">'+(log.length?log.join(' '):'Смотри на следующий ход врага перед выбором действия.')+'</p>';
   }else if(mode==='loot'){
     body=html('h2',eliteWon?'Элита повержена':'Победа на тропе')+
     html('p',eliteWon?'Выбери реликвию. За победу над элитой она даст ещё +10 HP.':'Реликвия усилит билд, а передышка восстановит здоровье.')+
     grid(options.map(id=>rel(id,'loot:'+id)).join('')+btn('rest','Передышка','+24 HP. Можно выбрать вместо реликвии.',eliteWon&&options.length>0))+
     html('p','Золото можно потратить у алхимика. Сначала выбери добычу.');
   }else if(mode==='camp'){
     body=html('h2','У костра перед боссом')+html('p','Тебя ждёт '+z[2]+'.')+
     grid(btn('buy','Зелье у алхимика','18 золота',h.gold<18||h.potions>=3)+btn('boss','Войти к боссу','Следующий бой начнётся сразу.',false,'power'));
   }else if(mode==='gate'){
     body=art(z,z[3],true)+html('h2','Победа: '+z[2])+html('p','Уровень '+h.level+'. +4 к урону, +6 к запасу здоровья, +21 HP и зелье (до трёх).')+
     btn('next','В следующую землю →',zones[zone+1][0],false,'power');
   }else{
     body=art(z,mode==='victory'?'✶':'☾')+html('h2',mode==='victory'?'Пепел рассеялся':'Поход окончен')+
     html('p',mode==='victory'?'Астраэль повержен. Все четыре земли освобождены.':'Ты дошёл до земли «'+z[0]+'».')+
     html('p','Снаряжение и усиления похода сбросятся. Награды за испытания останутся.')+btn('menu','В лагерь','Начать новый поход или сменить класс.');
   }
   const hero=h?'<div class="quest-status"><div class="quest-meter"><label for="quest-hero-hp">'+classes[h.type][0]+' · '+h.hp+' / '+h.max+' HP'+(h.poison?' · Отрава':'')+(h.armor?' · Щит '+h.armor:'')+'</label><progress id="quest-hero-hp" value="'+h.hp+'" max="'+h.max+'"></progress></div><small>Ур. '+h.level+' · '+h.gold+' золота · '+h.potions+' зел.</small></div>':'';
   root.innerHTML='<div class="quest-main"><div class="quest-kicker">WORKOUT LOG / ТАКТИЧЕСКИЙ РОГАЛИК</div>'+
     (h?'<div class="quest-road">'+glyph.map((g,i)=>'<span class="'+(i===zone?'current':i<zone?'passed':'')+'" title="'+zones[i][0]+'">'+g+' '+(i+1)+'</span>').join('')+'</div>':'')+
     hero+(notice?'<p class="quest-award" role="status">'+notice+'</p>':'')+body+
     (h&&h.relics.length?'<details class="quest-details"><summary>Реликвии похода · '+h.relics.length+'</summary><ul>'+h.relics.map(k=>'<li><b>'+relics[k][0]+':</b> '+relics[k][1]+'</li>').join('')+'</ul></details>':'')+
     (h&&mode!=='victory'&&mode!=='defeat'?'<details class="quest-details"><summary>Покинуть поход</summary><p>Текущий поход будет потерян. Открытые реликвии останутся.</p>'+btn('menu','Вернуться в лагерь')+'</details>':'')+'</div>';
 }
 const onClick=ev=>{
   const button=ev.target.closest('[data-quest]');
   if(!button||button.disabled||!root.contains(button))return;
   const [act,param]=button.dataset.quest.split(':');notice='';
   if(act==='start'&&mode==='menu'&&Object.hasOwn(classes,param))start(param);
   else if(act==='equip'&&mode==='menu'&&(!param||[...unlocked].some(k=>trials[k][2]===param)))chosen=param;
   else if(act==='difficulty'&&mode==='menu')difficulty=difficulty==='normal'?'hard':'normal';
   else if(act==='path'&&mode==='route')begin(param==='elite',false);
   else if(['hit','guard','skill','potion'].includes(act)&&mode==='battle')action(act);
   else if(act==='loot'&&mode==='loot'&&options.includes(param)){h.relics.push(param);if(eliteWon)h.hp=Math.min(h.max,h.hp+10);mode='camp';}
   else if(act==='rest'&&mode==='loot'&&(!eliteWon||options.length===0)){h.hp=Math.min(h.max,h.hp+24);mode='camp';}
   else if(act==='buy'&&mode==='camp'&&h.gold>=18&&h.potions<3){h.gold-=18;h.potions++;}
   else if(act==='boss'&&mode==='camp')begin(false,true);
   else if(act==='next'&&mode==='gate'){zone++;mode='route';}
   else if(act==='menu'){h=null;zone=0;mode='menu';}
   else return;
   render();
   const focus=[...root.querySelectorAll('[data-quest]:not([disabled])')].find(x=>x.dataset.quest===button.dataset.quest);
   if(focus)focus.focus({preventScroll:true});
   else if(ev.detail===0)root.querySelector(':scope button:not([disabled])')?.focus({preventScroll:true});
 };
 if(training.days>=3)award('habit');
 render();root.addEventListener('click',onClick);
 const dispose=()=>root.removeEventListener('click',onClick);
 dispose.refresh=()=>{if(mode==='menu'){training=getTraining();if(training.days>=3)award('habit');render();}};
 return dispose;
}
if(typeof module!=='undefined')module.exports={classes,relics,zones,trials,makeHero,enemy,intent,heroAttack,prepare,pickLoot,loadUnlocks};
else window.WorkoutQuest={mount};
})();
