/* Tactical campaign. Workout data is read-only. Special rewards are derived from finished workout history. */
(() => {
'use strict';
const weapons = {
 sword:['Меч',11,'Надёжный удар.'],
 bow:['Лук',10,'Обычные удары пробивают броню.'],
 staff:['Посох',9,'+4 урона ко всем способностям.'],
 edge:['Клинок прогресса',13,'Первый удар в каждом бою наносит ещё +6 урона.','record'],
 starstaff:['Посох созвездий',11,'Способности наносят +4 урона и пробивают броню.','variety']
};
const skills = {
 counter:['Контрудар','Школа рыцаря: удар и 12 щита.'],
 ambush:['Засада','Школа следопыта: пробивает броню и уклоняется от ответного удара.'],
 flame:['Пламя','Школа мага: удар и ожог на два хода.'],
 storm:['Громовой шаг','Высшая школа: удар, уклонение и сохраняет 1 заряд.','sessions'],
 aegis:['Клятва стража','Высшая школа: удар, 18 щита и +8 HP.','balance']
};
const relics = {
 thorn:['Щит терновника','Блок отражает 6 урона, если враг атакует.','habit'],
 banner:['Знамя дозора','Раз в каждом бою спасает от гибели и оставляет 10 HP.','weeks']
};
const goals = {
 habit:['Первый рубеж','3 разных дня с завершёнными тренировками.','Щит терновника',3],
 sessions:['Ветеран зала','12 разных дней с завершёнными тренировками.','Громовой шаг',12],
 weeks:['Верность ритму','Тренировки в 4 разных календарных неделях.','Знамя дозора',4],
 balance:['Сбалансированный атлет','Тренировки всех 4 групп: жим, тяга, ноги и корпус.','Клятва стража',4],
 variety:['Арсенал движений','8 разных упражнений с завершёнными подходами.','Посох созвездий',8],
 record:['Личный прогресс','Улучшить результат в 2 упражнениях: больше вес при тех же повторах или больше повторов с тем же весом в разные дни.','Клинок прогресса',2]
};
const DAY=864e5;
const amount=v=>typeof v==='number'?v:typeof v==='string'&&/^\d+(?:[.,]\d+)?$/.test(v.trim())?Number(v.trim().replace(',','.')):NaN;
function gymProgress(workouts,getExercise,groupOf,now=Date.now()){
 const days=new Set(),weeks=new Set(),groups=new Set(),seen=new Set(),records=new Set(),sets=new Map();
 const today=new Date(now).toISOString().slice(0,10);
 for(const w of workouts||[]){
   const d=typeof w?.date==='string'?w.date.slice(0,10):'',t=Date.parse(d);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d||d>today)continue;
   for(const row of w.exercises||[]){
     const completed=(row.sets||[]).filter(s=>s.done===true);
     if(completed.length===0)continue;
     days.add(d);
     weeks.add(Math.floor((t+3*DAY)/(7*DAY)));
     const ex=getExercise(row.exId), group=groupOf(ex);
     if(group&&['push','pull','legs','core'].includes(group))groups.add(group);
     if(!row.exId||!ex||ex.name==='(удалено)')continue;
     seen.add(row.exId);
     if(ex.type!=='w'||/гравитрон|с помощью|ассист/i.test(ex.gear||''))continue;
     for(const s of completed){
       const w=amount(s.w), r=amount(s.r);
       if(!(w>0)||!Number.isInteger(r)||r<=0)continue;
       if(!sets.has(row.exId))sets.set(row.exId,[]);
       sets.get(row.exId).push({d,w,r});
     }
   }
 }
 for(const [id,rows] of sets){
   rows.sort((a,b)=>a.d.localeCompare(b.d));
   const bestW=new Map(),bestR=new Map();
   let index=0;
   while(index<rows.length){
     let end=index+1;
     while(end<rows.length&&rows[end].d===rows[index].d)end++;
     if(rows.slice(index,end).some(({w,r})=>w>(bestW.get(r)??Infinity)||r>(bestR.get(w)??Infinity))) {records.add(id);break;}
     for(let i=index;i<end;i++){
       const {w,r}=rows[i];bestW.set(r,Math.max(w,bestW.get(r)||0));bestR.set(w,Math.max(r,bestR.get(w)||0));
     }
     index=end;
   }
 }
 return {habit:days.size,sessions:days.size,weeks:weeks.size,balance:groups.size,variety:seen.size,record:records.size};
}
const unlocked=(id,gym)=>!id||(gym[id]||0)>=goals[id][3];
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
function makeHero(loadout, t){
 const max=70+(t.hp||0);
 return {weapon:loadout.weapon,skills:[...loadout.skills],relic:loadout.relic,max,hp:max,base:weapons[loadout.weapon][1]+Math.floor((t.push||0)/5),boost:Math.floor((t.pull||0)/8),
  agility:Math.floor((t.legs||0)/7),ward:Math.floor((t.core||0)/3),potions:2,used:0,gold:0,level:1,
  armor:0,charge:0,poison:0,power:0,saved:false,first:true};
}
function enemy(zone, elite, boss, rand){
 const z=zones[zone], row=boss?null:(elite?z[5][2]:z[5][Math.floor(rand()*2)]);
 const hp=boss?z[6][0]:row[2]; 
 return {name:boss?z[2]:row[0],icon:boss?z[3]:row[1], hp,max:hp,boss,elite,turn:0,
  actions:boss?z[6][1]:row[3],phase2:boss?z[6][2]:null,phase:1,armor:0,burn:0};
}
function intent(e){return e.actions[e.turn%e.actions.length];}
function heroAttack(h, e, act) {
 const log=[]; let damage=0, evade=false, pierce=false; const has=id=>h.relic===id;
 const heal=n=>{const before=h.hp;h.hp=cap(h.hp+n,0,h.max);return h.hp-before;};
 if(act==='hit'){
   damage=h.base+h.power+(h.first&&h.weapon==='edge'?6:0);h.first=false;pierce=h.weapon==='bow';h.charge=Math.min(3,h.charge+1);
 }else if(act==='guard'){
   h.armor+=12+h.agility+Math.floor(h.power/2);h.charge=Math.min(3,h.charge+2);log.push('Защита выставлена.');
 }else if(act.startsWith('skill:')&&h.charge===3&&h.skills.includes(act.slice(6))){
   const id=act.slice(6);
   h.charge=id==='storm'?1:0;damage=h.base*2+h.power+h.boost;
   if(id==='counter'){h.armor+=12;damage+=2;}
   if(id==='ambush'){evade=true;pierce=true;damage+=3;}
   if(id==='flame'){e.burn=2;damage+=5;}
   if(id==='storm'){evade=true;damage+=5;}
   if(id==='aegis'){h.armor+=18;log.push('Клятва стража: +'+heal(8)+' HP.');}
   if(h.weapon==='staff'||h.weapon==='starstaff')damage+=4;
   if(h.weapon==='starstaff')pierce=true;
 }else if(act==='potion'&&h.potions>0){
   h.potions--;h.used++;log.push('Зелье: +'+heal(25)+' HP.');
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
 h.armor=h.ward;h.poison=0;h.charge=0;h.saved=false;h.first=true;
}
function mount(root,getTraining,getGym,{rand=Math.random}={}){
 const loadoutKey='workout-ashen-loadout-v2';
 let loadout={weapon:'sword',skills:['counter','flame'],relic:''};
 try{
   const stored=JSON.parse(localStorage.getItem(loadoutKey)||'null');
   if(stored&&Object.hasOwn(weapons,stored.weapon)&&Array.isArray(stored.skills)&&stored.skills.length===2&&new Set(stored.skills).size===2&&stored.skills.every(k=>Object.hasOwn(skills,k))&&(!stored.relic||Object.hasOwn(relics,stored.relic))){
     loadout={weapon:stored.weapon,skills:stored.skills,relic:stored.relic||''};
   }
 }catch{}
 const saveBuild=()=>{try{localStorage.setItem(loadoutKey,JSON.stringify(loadout));}catch{}};
 let difficulty='normal',zone=0,h,e,training=getTraining(),gym=getGym();
 let mode='menu',log=[],eliteWon=false;
 const html=(tag,s)=>'<'+tag+'>'+s+'</'+tag+'>';
 function begin(elite,boss){
   prepare(h);e=enemy(zone,elite,boss,rand);
   if(difficulty==='hard'){e.hp=e.max=Math.ceil(e.max*1.14);}
   log=[];mode='battle';
 }
 function refresh(){
   training=getTraining();gym=getGym();
   if(!unlocked(weapons[loadout.weapon][3],gym))loadout.weapon='sword';
   if(loadout.relic&&!unlocked(relics[loadout.relic][2],gym))loadout.relic='';
   for(let i=0;i<2;i++){
     if(!unlocked(skills[loadout.skills[i]][2],gym))loadout.skills[i]=Object.keys(skills).find(k=>k!==loadout.skills[1-i]&&!skills[k][2]);
   }
 }
 function start(){
   refresh();h=makeHero(loadout,training);zone=0;eliteWon=false;mode='route';
 }
 function action(act){
   const lines=heroAttack(h,e,act);if(!lines)return;
   log=lines;
   if(h.hp<=0){mode='defeat';return;}
   if(e.hp>0)return;
   h.gold+=e.boss?22:e.elite?20:9;
   if(e.boss){
     mode=zone===3?'victory':'gate';
     h.level++;h.power+=4;h.max+=6;h.hp=Math.min(h.max,h.hp+21);h.potions=Math.min(3,h.potions+1);
   }else{
     eliteWon=e.elite;
     mode='loot';
   }
 }
 const btn=(act,title,desc='',disabled=false,style='')=>'<button type="button" class="quest-btn '+style+'" data-quest="'+act+'"'+(/^(weapon|ability|equip):/.test(act)?' aria-pressed="'+(style==='selected')+'"':'')+(disabled?' disabled':'')+'><b>'+title+'</b>'+(desc?'<small>'+desc+'</small>':'')+'</button>';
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
     const kit=(title,rows)=>'<div class="quest-kicker">'+title+'</div>'+grid(rows.join(''));
     const lockedText=id=>id&&!unlocked(id,gym)?' · Закрыто: '+goals[id][0]:'';
     const ability=(slot)=>Object.entries(skills).map(([id,f])=>btn('ability:'+slot+':'+id,f[0],f[1]+lockedText(f[2]),!unlocked(f[2],gym),loadout.skills[slot]===id?'selected':''));
     body=art(z,'✶')+html('h2','Хроники Пепла')+
     html('p','Ты играешь за одного героя. Собери ему оружие, две способности из любых школ и одну реликвию. Боссы меняют тактику, а особое снаряжение открывается за реальные достижения в зале.')+
     '<div class="quest-row">'+btn('start','Начать поход',weapons[loadout.weapon][0]+' · '+loadout.skills.map(id=>skills[id][0]).join(' · '),false,'power')+'</div>'+
     kit('ОРУЖИЕ',Object.entries(weapons).map(([id,w])=>btn('weapon:'+id,w[0],w[2]+lockedText(w[3]),!unlocked(w[3],gym),loadout.weapon===id?'selected':'')))+
     kit('СПОСОБНОСТЬ I',ability(0))+kit('СПОСОБНОСТЬ II',ability(1))+
     kit('РЕЛИКВИЯ',[btn('equip:','Без реликвии','',false,!loadout.relic?'selected':''),...Object.entries(relics).map(([id,f])=>btn('equip:'+id,f[0],f[1]+lockedText(f[2]),!unlocked(f[2],gym),loadout.relic===id?'selected':''))])+
     '<div class="quest-row">'+btn('difficulty',difficulty==='hard'?'Сложность: Герой':'Сложность: Обычная',difficulty==='hard'?'У врагов на 14% больше здоровья.':'Нажми, чтобы усложнить поход.')+'</div>'+
     '<details class="quest-details" open><summary>Достижения в зале и награды</summary>'+
     '<p>Засчитываются уже записанные тренировки. Прогресс берётся из дневника, включая старые записи, и совпадает на устройствах с одной историей. Игра ничего не записывает в дневник.</p>'+
     '<ul>'+Object.entries(goals).map(([k,v])=>'<li><b>'+(unlocked(k,gym)?'✓ ': '○ ')+v[0]+' · '+Math.min(gym[k]||0,v[3])+'/'+v[3]+'</b>: '+v[1]+' <strong>→ '+v[2]+'</strong></li>').join('')+'</ul></details>'+
     '<p class="quest-caption">Дневник за 28 дней: '+(training.days||0)+' дн. · Выносливость +'+(training.hp||0)+' HP · Бонусы ограничены. Не нужно повышать вес ради игры.</p>';
   }else if(mode==='route'){
     body=art(z,z[1])+html('h2',z[0])+html('p','Выбери дорогу. После неё предстоит бой с боссом в этой земле.')+
     grid(btn('path:normal','Главная тропа','Обычный противник. После победы: отдых или усиление на этот поход.')+
          btn('path:elite','Охота на элиту','Более сильный противник. После победы: более сильное временное усиление или отдых.'));
   }else if(mode==='battle'){
     const [label,pain,kind]=intent(e);
     body=art(z,e.icon,e.boss)+html('h2',e.name)+(e.boss?'<div class="quest-kicker">БОСС · ФАЗА '+(e.phase===1?'I':'II')+'</div>':'')+
     '<div class="quest-meter"><label for="quest-enemy-hp">Враг: '+e.hp+' / '+e.max+' HP'+(e.armor?' · Броня '+e.armor:'')+(e.burn?' · Горит':'')+'</label><progress id="quest-enemy-hp" value="'+e.hp+'" max="'+e.max+'"></progress></div>'+
     '<p class="quest-intent"><b>Следующий ход:</b> '+label+(pain?' · '+pain+' урона':'')+({armor:' · 12 брони',poison:' · отрава при попадании',pierce:' · частично пробивает блок',drain:' · лечит врага при попадании',charge:' · подготовка'}[kind]||'')+'</p>'+
     grid(btn('hit','Удар','+'+1+' заряд')+btn('guard','Блок','Щит на ход · +2 заряда')+
        h.skills.map(id=>btn('skill:'+id,skills[id][0],h.charge+'/3 · '+skills[id][1],h.charge<3,'power')).join('')+
        btn('potion','Зелье · '+h.potions,'Лечение за ход',h.potions<=0))+
     '<p class="quest-log" aria-live="polite">'+(log.length?log.join(' '):'Смотри на следующий ход врага перед выбором действия.')+'</p>';
   }else if(mode==='loot'){
     body=html('h2',eliteWon?'Элита повержена':'Победа на тропе')+
     html('p','Перед боссом выбери передышку или временно усили оружие. Особые реликвии открываются только за тренировки.')+
     grid(btn('sharpen','Заточить оружие','+'+(eliteWon?3:2)+' урона до конца похода.')+btn('rest','Передышка','+'+(eliteWon?31:24)+' HP.'));
   }else if(mode==='camp'){
     body=html('h2','У костра перед боссом')+html('p','Тебя ждёт '+z[2]+'.')+
     grid(btn('buy','Зелье у алхимика','18 золота',h.gold<18||h.potions>=3)+btn('boss','Войти к боссу','Следующий бой начнётся сразу.',false,'power'));
   }else if(mode==='gate'){
     body=art(z,z[3],true)+html('h2','Победа: '+z[2])+html('p','Уровень '+h.level+'. +4 к урону, +6 к запасу здоровья, +21 HP и зелье (до трёх).')+
     btn('next','В следующую землю →',zones[zone+1][0],false,'power');
   }else{
     body=art(z,mode==='victory'?'✶':'☾')+html('h2',mode==='victory'?'Пепел рассеялся':'Поход окончен')+
     html('p',mode==='victory'?'Астраэль повержен. Все четыре земли освобождены.':'Ты дошёл до земли «'+z[0]+'».')+
     html('p','Усиления похода сбросятся. Награды за тренировки остаются доступны из дневника.')+btn('menu','В лагерь','Начать новый поход или изменить билд.');
   }
   const hero=h?'<div class="quest-status"><div class="quest-meter"><label for="quest-hero-hp">'+'Герой · '+h.hp+' / '+h.max+' HP'+(h.poison?' · Отрава':'')+(h.armor?' · Щит '+h.armor:'')+'</label><progress id="quest-hero-hp" value="'+h.hp+'" max="'+h.max+'"></progress></div><small>Ур. '+h.level+' · '+h.gold+' золота · '+h.potions+' зел.</small></div>':'';
   root.innerHTML='<div class="quest-main"><div class="quest-kicker">WORKOUT LOG / ТАКТИЧЕСКИЙ РОГАЛИК</div>'+
     (h?'<div class="quest-road">'+glyph.map((g,i)=>'<span class="'+(i===zone?'current':i<zone?'passed':'')+'" title="'+zones[i][0]+'">'+g+' '+(i+1)+'</span>').join('')+'</div>':'')+
     hero+body+
     (h?'<details class="quest-details"><summary>Билд: '+weapons[h.weapon][0]+'</summary><ul>'+h.skills.map(k=>'<li>'+skills[k][0]+': '+skills[k][1]+'</li>').join('')+(h.relic?'<li>'+relics[h.relic][0]+': '+relics[h.relic][1]+'</li>':'')+'</ul></details>':'')+
     (h&&mode!=='victory'&&mode!=='defeat'?'<details class="quest-details"><summary>Покинуть поход</summary><p>Текущий поход будет потерян. Награды за тренировки останутся.</p>'+btn('menu','Вернуться в лагерь')+'</details>':'')+'</div>';
 }
 const onClick=ev=>{
   const button=ev.target.closest('[data-quest]');
   if(!button||button.disabled||!root.contains(button))return;
   const [act,param,id]=button.dataset.quest.split(':');
   if(act==='start'&&mode==='menu')start();
   else if(act==='weapon'&&mode==='menu'&&Object.hasOwn(weapons,param)&&unlocked(weapons[param][3],gym))loadout.weapon=param;
   else if(act==='ability'&&mode==='menu'&&(param==='0'||param==='1')&&Object.hasOwn(skills,id)&&unlocked(skills[id][2],gym)){
     const slot=Number(param),old=loadout.skills[slot];
     loadout.skills[slot]=id;
     if(loadout.skills[1-slot]===id)loadout.skills[1-slot]=old;
   }
   else if(act==='equip'&&mode==='menu'&&(!param||(Object.hasOwn(relics,param)&&unlocked(relics[param][2],gym))))loadout.relic=param;
   else if(act==='difficulty'&&mode==='menu')difficulty=difficulty==='normal'?'hard':'normal';
   else if(act==='path'&&mode==='route')begin(param==='elite',false);
   else if(['hit','guard','skill','potion'].includes(act)&&mode==='battle')action(act==='skill'?'skill:'+param:act);
   else if(act==='sharpen'&&mode==='loot'){h.power+=eliteWon?3:2;mode='camp';}
   else if(act==='rest'&&mode==='loot'){h.hp=Math.min(h.max,h.hp+(eliteWon?31:24));mode='camp';}
   else if(act==='buy'&&mode==='camp'&&h.gold>=18&&h.potions<3){h.gold-=18;h.potions++;}
   else if(act==='boss'&&mode==='camp')begin(false,true);
   else if(act==='next'&&mode==='gate'){zone++;mode='route';}
   else if(act==='menu'){h=null;zone=0;mode='menu';}
   else return;
   if(['weapon','ability','equip'].includes(act))saveBuild();
   render();
   const focus=[...root.querySelectorAll('[data-quest]:not([disabled])')].find(x=>x.dataset.quest===button.dataset.quest);
   if(focus)focus.focus({preventScroll:true});
   else if(ev.detail===0)root.querySelector(':scope button:not([disabled])')?.focus({preventScroll:true});
 };
 refresh();render();root.addEventListener('click',onClick);
 const dispose=()=>root.removeEventListener('click',onClick);
 dispose.refresh=()=>{if(mode==='menu'){refresh();render();}};
 return dispose;
}
if(typeof module!=='undefined')module.exports={weapons,skills,relics,zones,goals,makeHero,enemy,intent,heroAttack,prepare,gymProgress,unlocked};
else window.WorkoutQuest={mount,gymProgress};
})();
