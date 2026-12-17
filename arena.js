/* Arcade game. The diary is read-only: no records, sessions or settings are written. */
(() => {
  'use strict';
  const DAYS=28, DAY=864e5, W=720, H=475;
  const labels={push:'Сила',pull:'Перезарядка',legs:'Скорость',core:'Щит'};
  const muscleGroups={push:['chest','delts','triceps'],pull:['lats','traps','biceps','forearms','lowerback'],legs:['quads','hamstrings','glutes','calves','adductors','shin','hipflex'],core:['abs','obliques']};
  function groupOf(e) {
    const n=(e?.name||'').toLowerCase();
    if(/пресс|скручив|планк|ног в висе/.test(n)) return 'core';
    if(/ногами|присед|сгибание ног|разгибание ног|выпад|икр|камбал|становая|носки/.test(n)) return 'legs';
    if(/трицепс|жим|бабочк|брусь|разводк|плечи/.test(n)) return 'push';
    if(/тяг|спин|бицеп|молотк|предплеч|подтяг|гиперэкстенз/.test(n)) return 'pull';
    return Object.keys(muscleGroups).find(k=>(e?.p||[]).some(m=>muscleGroups[k].includes(m)));
  }
  function bonuses(workouts, getExercise, now=Date.now()) {
    const days=new Map(), buckets={};
    for (const w of workouts||[]) {
      const t=Date.parse(w.date);
      if(!Number.isFinite(t)||t<now-DAYS*DAY||t>now)continue;
      for(const row of w.exercises||[]){
        const g=groupOf(getExercise(row.exId));
        const count=(row.sets||[]).filter(s=>s.done).length;
        if(!count)continue;
        const d=new Date(t), key=[d.getFullYear(),d.getMonth(),d.getDate()].join('-');
        if(!days.has(key))days.set(key,{});
        const entry=days.get(key);
        if(g)entry[g]=Math.min(5,(entry[g]||0)+count);
      }
    }
    for(const g of Object.keys(labels)){
      const sets=[...days.values()].reduce((s,d)=>s+(d[g]||0),0);
      buckets[g]=Math.min(20,Math.floor(sets*1.35));
    }
    return {days:days.size,...buckets,hp:Math.min(18,days.size*3)};
  }
  const upgrades=[
    ['Ионный усилитель','Урон +32%',p=>p.damage*=1.32],
    ['Ускоритель импульса','Пауза между выстрелами −20%',p=>p.cool*=.8],
    ['Силовое поле','+18 к пределу щита и восстановление 24 HP',p=>{p.max+=18;p.hp=Math.min(p.max,p.hp+24)}],
    ['Свободный шаг','Скорость +17%',p=>p.speed*=1.17],
    ['Раздвоение','Дополнительный снаряд за выстрел',p=>p.extra=Math.min(5,p.extra+1)],
    ['Гравитационный пояс','Собирает энергию с большего расстояния',p=>p.magnet+=34]
  ];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const title='ПУЛЬС / АРЕНА';
  function mount(root,readTraining,getExercise) {
    const cv=root.querySelector('canvas'), ctx=cv.getContext('2d');
    const overlay=root.querySelector('[data-arena-overlay]');
    const hud=root.querySelector('[data-arena-hud]');
    const stats=root.querySelector('[data-arena-stats]');
    const abort=new AbortController(), signal=abort.signal;
    let training=bonuses(readTraining(),getExercise), raf=0, prev=0, lastHUD=-1;
    let mode='intro', beforePause='playing', p, run, mouseId=null, touch=null;
    const keys=new Set();
    function statsView(){
      stats.innerHTML=Object.entries(labels).map(([k,label])=>'<div><small>'+label+'</small><strong>+'+training[k]+'%</strong></div>').join('');
      root.querySelector('[data-arena-days]').textContent=training.days+' дн. с тренировками за последние 28 дней · +'+training.hp+' к стартовому здоровью';
    }
    const panel=(name,body,act,btn)=>{overlay.hidden=false;overlay.innerHTML='<div class="arena-panel"><span>WORKOUT LOG / АРЕНА</span><h2>'+name+'</h2><p>'+body+'</p><button class="btn primary" data-arena="'+act+'">'+btn+'</button></div>';};
    function start(){
      training=bonuses(readTraining(),getExercise);statsView();
      const max=100+training.hp, shield=Math.round(training.core*.9);
      p={x:W/2,y:H/2,hp:max,max,shield,speed:210*(1+training.legs/100),damage:24*(1+training.push/100),
         cool:0.55*(1-training.pull/100),extra:0,magnet:56,aim:0,inv:0,shot:0,xp:0,level:1,kills:0};
      run={t:0,spawn:.4,nextId:1,foes:[],bolts:[],gems:[],bursts:[],bossSpawned:false,bossDefeated:false};
      mode='playing';lastHUD=-1;keys.clear();touch=null;mouseId=null;overlay.hidden=true;
      cv.focus({preventScroll:true});
    }
    function enemy(boss=false) {
      const side=Math.floor(Math.random()*4), a=Math.random(), w=run.t;
      const x=side===0?-20:side===1?W+20:a*W, y=side===2?-20:side===3?H+20:a*H;
      const kind=boss?3:w>40&&a>.72?2:w>14&&a>.49?1:0;
      const hp=boss?800:kind===2?76+w*.42:kind===1?26+w*.2:34+w*.29;
      run.foes.push({x,y,hp,max:hp,id:run.nextId++,kind,r:[12,9,16,30][kind],speed:[62,110,48,74][kind]+Math.min(33,w*.21),hit:0});
    }
    function upgrade(){
      mode='upgrade';keys.clear();touch=null;mouseId=null;overlay.hidden=false;
      const list=upgrades.map((_,i)=>i);
      for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
      overlay.innerHTML='<div class="arena-panel"><span>УРОВЕНЬ '+p.level+'</span><h2>Выбери усиление</h2><div class="arena-picks">'+list.slice(0,3).map(i=>'<button class="btn" data-arena="up:'+i+'"><b>'+upgrades[i][0]+'</b><small>'+upgrades[i][1]+'</small></button>').join('')+'</div></div>';
      overlay.querySelector('button').focus({preventScroll:true});
    }
    function stop(win) {
      mode='end';keys.clear();touch=null;mouseId=null;
      panel(win?'Ядро уничтожено!':'Забег окончен',
        'Время: '+Math.floor(run.t)+' сек. · Уровень: '+p.level+' · Дронов: '+p.kills+'. Усиления забега сброшены, бонусы тренировок останутся.','start','Новый забег');
      overlay.querySelector('button').focus({preventScroll:true});
    }
    function pause() {
      if(mode==='playing'){beforePause=mode;mode='pause';keys.clear();touch=null;mouseId=null;panel('Пауза','Арена подождёт.','pause','Продолжить');overlay.querySelector('button').focus({preventScroll:true});}
      else if(mode==='pause'){mode=beforePause;overlay.hidden=true;cv.focus({preventScroll:true});}
    }
    function step(dt) {
      run.t+=dt;
      let dx=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      let dy=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      if(touch){dx=(touch.x-touch.ox)/40;dy=(touch.y-touch.oy)/40}
      const mag=Math.max(1,Math.hypot(dx,dy));
      p.x=clamp(p.x+dx/mag*p.speed*dt,15,W-15);p.y=clamp(p.y+dy/mag*p.speed*dt,15,H-15);
      p.inv=Math.max(0,p.inv-dt);p.shot-=dt;
      run.spawn-=dt;
      if(run.spawn<=0 && run.foes.length<75){enemy();run.spawn=Math.max(.35,1.21-run.t*.008);}
      if(run.t>=105&&!run.bossSpawned){enemy(true);run.bossSpawned=true;}
      let nearest=null,best=Infinity;
      for(const e of run.foes){
        if(e.hp<=0)continue;
        const d=dist(e,p);if(d<best){nearest=e;best=d;}
        if(d>1){e.x+=(p.x-e.x)/d*e.speed*dt;e.y+=(p.y-e.y)/d*e.speed*dt}
        e.hit-=dt;
        if(d<e.r+12&&p.inv<=0){const pain=[12,10,19,30][e.kind],shieldUsed=Math.min(p.shield,pain);p.shield-=shieldUsed;p.hp-=pain-shieldUsed;p.inv=.75;}
      }
      if(p.hp<=0){stop(false);return}
      if(nearest){
        p.aim=Math.atan2(nearest.y-p.y,nearest.x-p.x);
        if(p.shot<=0){
          p.shot=p.cool;
          for(let i=0;i<=p.extra;i++){
            const angle=p.aim+(i-p.extra/2)*.13;
            run.bolts.push({x:p.x+Math.cos(angle)*15,y:p.y+Math.sin(angle)*15,dx:Math.cos(angle)*450,dy:Math.sin(angle)*450,life:1.75});
          }
        }
      }
      for(const b of run.bolts){
        b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;
        for(const e of run.foes)if(b.life>0&&e.hp>0&&dist(b,e)<e.r+4){
          e.hp-=p.damage;e.hit=.12;b.life=0;
          if(e.hp<=0){p.kills++;run.bursts.push({x:e.x,y:e.y,t:.3});
            if(e.kind===3)run.bossDefeated=true;
            else if(run.gems.length<150)run.gems.push({x:clamp(e.x,18,W-18),y:clamp(e.y,18,H-18),amount:e.kind===2?3:2});
          }
        }
      }
      run.foes=run.foes.filter(e=>e.hp>0);run.bolts=run.bolts.filter(b=>b.life>0);
      if(run.bossDefeated){stop(true);return}
      run.gems=run.gems.filter(g=>{
        const d=dist(g,p);
        if(d<16){p.xp+=g.amount;return false}
        if(d<p.magnet){const s=Math.min(d,dt*Math.max(75,260-d*1.15));g.x+=(p.x-g.x)/d*s;g.y+=(p.y-g.y)/d*s;}
        return true;
      });
      run.bursts=run.bursts.filter(z=>(z.t-=dt)>0);
      const limit=5+p.level*3;
      if(p.xp>=limit){p.xp-=limit;p.level++;upgrade();}
    }
    const circle=(x,y,r,fill)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()};
    function draw(){
      ctx.fillStyle='#070e14';ctx.fillRect(0,0,W,H);
      const grd=ctx.createRadialGradient(W/2,H/2,40,W/2,H/2,W*.62);
      grd.addColorStop(0,'#1c3440');grd.addColorStop(1,'#080e15');
      ctx.fillStyle=grd;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='#253b49';ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<W;x+=30){ctx.moveTo(x,0);ctx.lineTo(x,H)}
      for(let y=0;y<H;y+=30){ctx.moveTo(0,y);ctx.lineTo(W,y)}
      ctx.stroke();
      ctx.strokeStyle='#4b6455';ctx.strokeRect(12,12,W-24,H-24);
      if(!p||!run)return;
      for(const a of run.bursts){ctx.globalAlpha=a.t/.3;circle(a.x,a.y,22*(1-a.t/.4),'#f18a7e');ctx.globalAlpha=1}
      for(const g of run.gems){ctx.save();ctx.translate(g.x,g.y);ctx.rotate(Math.PI/4);ctx.fillStyle='#5ce3b9';ctx.fillRect(-3,-3,6,6);ctx.restore()}
      for(const b of run.bolts){ctx.strokeStyle='#f7eea5';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-b.dx*.025,b.y-b.dy*.025);ctx.stroke()}
      for(const e of run.foes){
        ctx.save();ctx.translate(e.x,e.y);ctx.rotate(run.t*(e.kind===0?1:-1)+e.id);
        const t=e.kind===3?8:e.kind===1?3:6;
        ctx.beginPath();
        for(let i=0;i<t;i++){const a=i/t*Math.PI*2;if(i)ctx.lineTo(Math.cos(a)*e.r,Math.sin(a)*e.r);else ctx.moveTo(Math.cos(a)*e.r,Math.sin(a)*e.r)}
        ctx.closePath();ctx.lineWidth=2;ctx.strokeStyle=['#f7898d','#ffbf69','#d591ff','#ff678b'][e.kind];ctx.fillStyle=e.hit>0?'#fff': ['#522938','#694722','#422c61','#662447'][e.kind];ctx.fill();ctx.stroke();ctx.restore();
        if(e.kind===3){ctx.fillStyle='#341b2b';ctx.fillRect(e.x-30,e.y-42,60,4);ctx.fillStyle='#ff678b';ctx.fillRect(e.x-30,e.y-42,60*(e.hp/e.max),4)}
      }
      if(p.shield>0){ctx.strokeStyle='#69d9eb';ctx.beginPath();ctx.arc(p.x,p.y,18,0,Math.PI*2);ctx.stroke()}
      if(p.inv>0)ctx.globalAlpha=.52+.45*Math.sin(run.t*36)**2;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.aim);
      ctx.shadowBlur=15;ctx.shadowColor='#bff86d';ctx.fillStyle='#d5ff81';
      ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(-8,-10);ctx.lineTo(-5,0);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore();ctx.globalAlpha=1;
      if(touch){
        ctx.strokeStyle='#d5ff8177';ctx.beginPath();ctx.arc(touch.ox,touch.oy,29,0,Math.PI*2);ctx.stroke();
        circle(touch.ox+clamp(touch.x-touch.ox,-26,26),touch.oy+clamp(touch.y-touch.oy,-26,26),9,'#d5ff8199');
      }
    }
    function tick(time){
      const dt=prev?Math.min(.035,(time-prev)/1000):0;prev=time;
      if(mode==='playing')step(dt);
      draw();
      if(p&&run){
        const h=Math.floor(run.t*8);
        if(h!==lastHUD||mode==='end'){
          lastHUD=h;const secs=Math.floor(run.t);
          hud.textContent='HP '+Math.max(0,Math.ceil(p.hp))+'/'+p.max+(p.shield?' · Щит '+p.shield:'')+
            ' · Ур. '+p.level+' · '+p.kills+' дронов · '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
          root.querySelector('progress').value=100*p.xp/(5+p.level*3);
        }
      }
      raf=requestAnimationFrame(tick);
    }
    const point=e=>{const b=cv.getBoundingClientRect();return {x:(e.clientX-b.left)*W/b.width,y:(e.clientY-b.top)*H/b.height}};
    cv.addEventListener('pointerdown',e=>{if(mode!=='playing'||mouseId!==null)return;cv.setPointerCapture(e.pointerId);mouseId=e.pointerId;const a=point(e);touch={...a,ox:a.x,oy:a.y}},{signal});
    cv.addEventListener('pointermove',e=>{if(mouseId===e.pointerId&&touch)Object.assign(touch,point(e))},{signal});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,e=>{if(mouseId===e.pointerId){touch=null;mouseId=null}},{signal});
    root.addEventListener('click',e=>{const act=e.target.closest('[data-arena]')?.dataset.arena;if(act==='start')start();else if(act==='pause')pause();else if(act?.startsWith('up:')&&mode==='upgrade'){const u=upgrades[Number(act.slice(3))];if(u){u[2](p);mode='playing';overlay.hidden=true;cv.focus({preventScroll:true});}}},{signal});
    addEventListener('keydown',e=>{if(e.code==='Escape'&&(mode==='playing'||mode==='pause')){pause();return}if(mode==='playing'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){keys.add(e.code);e.preventDefault()}},{signal});
    addEventListener('keyup',e=>keys.delete(e.code),{signal});
    addEventListener('blur',()=>{if(mode==='playing')pause()},{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause()},{signal});
    panel(title,'Выживи до появления Ядра и победи его. Перемещайся, а герой сам стреляет по ближайшему дрону.','start','Начать забег');
    statsView();raf=requestAnimationFrame(tick);
    return ()=>{abort.abort();cancelAnimationFrame(raf)};
  }
  if(typeof module!=='undefined')module.exports={bonuses,groupOf};
  else window.WorkoutArena={mount,bonuses,groupOf};
})();
