import {WebGLRenderer,OrthographicCamera,Scene,HemisphereLight,DirectionalLight,
 MeshStandardMaterial,Raycaster,Vector3,GLTFLoader,MeshoptDecoder} from './vendor.mjs'

const groups = {
 chest_muscles:'chest', deltoid:'delts', trapezius:'traps', calf:'calves',
 forearm_muscles:'forearms', gluteal:'glutes', hamstrings:'hamstrings',
 quadriceps:'quads', adductors:'adductors', shin_muscles:'shin',
 rotator_cuff:'cuff', iliopsoas:'hipflex'
}
// The source combines several regions. Partition triangles in body coordinates.
const regions = {
 abdominal_muscles: v=>Math.abs(v.x)<.055?'abs':'obliques',
 back_muscles: v=>v.y<1.17 && Math.abs(v.x)<.065?'lowerback':'lats',
 upper_arm_muscles: v=>v.z>-.02?'biceps':'triceps'
}
function label(mesh){
 const name=mesh.name.replace(/_[lr]$/,'')
 mesh.userData.bone=mesh.parent?.name==='skeleton'
 const geo=mesh.geometry, classify=regions[name]
 if(!classify||!geo.index){
   mesh.userData.ids=[groups[name]]
   return
 }
 const buckets={},point=new Vector3(),vertex=new Vector3()
 for(let i=0;i<geo.index.count;i+=3){
   const a=geo.index.getX(i)
   point.fromBufferAttribute(geo.attributes.position,a)
   point.add(vertex.fromBufferAttribute(geo.attributes.position,geo.index.getX(i+1)))
   point.add(vertex.fromBufferAttribute(geo.attributes.position,geo.index.getX(i+2)))
   point.multiplyScalar(1/3).applyMatrix4(mesh.matrixWorld)
   const id=classify(point)
   ;(buckets[id]??=[]).push(a,geo.index.getX(i+1),geo.index.getX(i+2))
 }
 const indices=[]
 mesh.userData.ids=Object.keys(buckets)
 geo.clearGroups()
 mesh.userData.ids.forEach((key,i)=>{
   geo.addGroup(indices.length,buckets[key].length,i)
   for(const index of buckets[key])indices.push(index)
 })
 geo.setIndex(indices)
}
let model
async function loadBody(){
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./body.glb')
 scene.updateMatrixWorld(true)
 scene.traverse(m=>{if(m.isMesh)label(m)})
 return scene
}
const tissue={
 chest:'#b4524a', delts:'#a64b45', traps:'#9a443e', calves:'#ab4d47',
 forearms:'#b1594c', glutes:'#a24b43', hamstrings:'#ab5448', quads:'#ba594d',
 adductors:'#ab5448', shin:'#b3594e', cuff:'#a96052', hipflex:'#ad6858',
 abs:'#ad4e43', obliques:'#a85145', lats:'#9c4843', lowerback:'#a95c50',
 biceps:'#b35448', triceps:'#a64a42'
}
const directions={chest:[.27,1,.46],lats:[.75,1,.8],obliques:[.85,1,.8],
 traps:[.55,1,.6], delts:[1,.29,.88],biceps:[1,-.28,.6],triceps:[1,-.32,.68],
 forearms:[1,-.32,.88],glutes:[.82,1,.46],abs:[1,.14,.72]}
function skinMaterial(bone,id){
 const m=new MeshStandardMaterial({roughness:bone?.47:.68,metalness:0})
 const dir=directions[id]||[1,.12,.76]
 m.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBodyPoint;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvBodyPoint=(modelMatrix*vec4(position,1.0)).xyz;')
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBodyPoint;')
     .replace('#include <color_fragment>',`#include <color_fragment>
       vec3 atlasP = vec3(abs(vBodyPoint.x), vBodyPoint.yz);
       float atlasGrain = sin(dot(atlasP, vec3(${dir.map(n=>n.toFixed(2)).join(',')})) * ${bone?'395.0':'590.0'} + .70*sin(78.0*atlasP.y + 44.0*atlasP.z));
       float atlasNoise = sin(atlasP.x*113.0 + atlasP.y*84.0 + atlasP.z*163.0) * sin(atlasP.y*157.0 - atlasP.z*74.0);
       diffuseColor.rgb *= ${bone?'1.0 + atlasGrain*.018 + atlasNoise*.033':'1.0 + atlasGrain*.068 + atlasNoise*.048'};
     `)
 }
 m.customProgramCacheKey=()=>`atlas-fiber-v1-${bone}-${dir.join(':')}`
 return m
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export async function show(canvas,colors,select){
 const parent=canvas.parentElement, controls=parent.querySelector('.controls')
 const body=(await (model??=loadBody().catch(error=>{model=null;throw error}))).clone(true)
 if(!canvas.isConnected)return
 const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'default'})
 renderer.setPixelRatio(Math.min(1.75,globalThis.devicePixelRatio||1))
 const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,10)
 const lamp=(color,intensity,x,y,z)=>{
   const l=new DirectionalLight(color,intensity)
   l.position.set(x,y,z)
   return l
 }
 scene.add(body,new HemisphereLight(0xfff1e4,0x645f91,1.1),
   lamp(0xfff0db,2,-2.5,3.8,4),lamp(0xabd5ff,1.75,2,2,-3),lamp(0xcfdfff,.52,3,.6,3))
 const materials=new Map(), breathMeshes=[]
 const exercisePreview=Object.values(colors).includes('#667386')
 let anatomical=!exercisePreview, moving=!matchMedia('(prefers-reduced-motion: reduce)').matches
 function paint(){
   for(const {material,bone,id} of materials.values()){
     const tint=colors[id], neutral=tint?.toLowerCase()==='#aab8ca'
     if(bone)material.color.set(anatomical?'#c3aea3':'#535e71')
     else {
       material.color.set(anatomical ? (tissue[id]||'#aa6a5a') : (tint||'#535e71'))
       if(anatomical&&tint&&!neutral)material.color.lerp(new (material.color.constructor)(tint),.82)
     }
   }
 }
 body.traverse(m=>{
   if(!m.isMesh)return
   if(/^(chest_muscles|ribs|sternum)(?:_[lr])?$/.test(m.name)){
     breathMeshes.push({m,z:m.position.z,y:m.position.y,sz:m.scale.z,
       amp:m.name.startsWith('chest_')?1:.6})
   }
   const bone=m.userData.bone
   const list=m.userData.ids.map(id=>{
     const k=bone?'bone':id||'tissue'
     if(!materials.has(k)) materials.set(k,{material:skinMaterial(bone,id),bone,id})
     return materials.get(k).material
   })
   m.material=list.length===1?list[0]:list
 })
 paint()
 const controller=new AbortController()
 const on=(el,type,fn,opts={})=>el?.addEventListener(type,fn,{...opts,signal:controller.signal})
 const btn=(id)=>controls?.querySelector(`button[value="${id}"]`)
 function labels(){
   const appearance=btn('appearance'), motion=btn('motion')
   if(appearance){appearance.textContent=anatomical?'Анатомия':'Нагрузка';appearance.setAttribute('aria-pressed',String(anatomical))}
   if(motion){motion.textContent=moving?'Пауза':'Оживить';motion.setAttribute('aria-pressed',String(moving))}
 }
 labels()
 let angle=0,target=0,zoom=1,height=.86,drag=null, frame=0,last=0, breath=.0
 let visible=true, disposed=false,idle=performance.now(),aperture=.91, lastPaint=0
 function request(){
   if(!frame&&!disposed&&visible&&!document.hidden)frame=requestAnimationFrame(draw)
 }
 function draw(now){
   frame=0
   const span=Math.min(.05,(now-(last||now))/1000); last=now
   const snap=moving||drag?Math.min(1,span*12):1
   angle+= (target-angle)*(snap||1)
   const calm=moving&&now-idle>1600&&!drag
   if(calm)breath+=span
   if(calm&&Math.abs(target-angle)<.001&&now-lastPaint<30){
     request();return
   }
   lastPaint=now
   const rise=calm?Math.sin(breath*1.52)*.5+.5:0
   for(const {m,z,y,sz,amp} of breathMeshes){
     m.position.z=z+rise*.0028*amp
     m.position.y=y+rise*.0015*amp
     m.scale.z=sz*(1+rise*.018*amp)
   }
   const sway=calm?Math.sin(breath*.76)*.046:0
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const half=aperture/zoom,width=half*w/h
   Object.assign(camera,{left:-width,right:width,top:half,bottom:-half})
   camera.position.set(3*Math.sin(angle+sway),height+.06,3*Math.cos(angle+sway))
   camera.lookAt(0,height,0)
   camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   if(moving||Math.abs(target-angle)>.001)request()
 }
 function constrain(){
   const min=Math.min(.86,.86/zoom)
   height=clamp(height,min,1.72-min)
 }
 function renderSize(){
   if(!canvas.clientWidth||!canvas.clientHeight)return
   renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
   request()
 }
 const resize=new ResizeObserver(renderSize)
 resize.observe(canvas)
 const io=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting
   if(visible){last=0;request()} else {cancelAnimationFrame(frame);frame=0}
 })
 io.observe(canvas)
 on(document,'visibilitychange',()=>{last=0;idle=performance.now();request()})
 function adjustZoom(factor){
   zoom=clamp(zoom*factor,1,3.4)
   constrain()
   idle=performance.now()
   request()
 }
 on(canvas,'pointerdown',e=>{
   if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return
   idle=performance.now()
   canvas.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle,height,moved:false}
   request()
 })
 on(canvas,'pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>5)drag.moved=true
   if(!drag.moved)return
   target=drag.angle-dx*.012
   height=drag.height+dy*(2*aperture)/(canvas.clientHeight*zoom)
   constrain()
   idle=performance.now()
   request()
 })
 on(canvas,'pointercancel',e=>{if(drag?.id===e.pointerId)drag=null})
 on(canvas,'lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null})
 on(canvas,'pointerup',e=>{
   if(!drag||e.pointerId!==drag.id)return
   const tap=!drag.moved
   drag=null
   idle=performance.now()
   if(!tap)return
   const rect=canvas.getBoundingClientRect()
   if(!rect.width||!rect.height)return
   const ray=new Raycaster()
   ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
   const hit=ray.intersectObject(body)[0]
   const id=hit?.object.userData.ids[hit.face.materialIndex]
   if(id)select(id)
 })
 on(canvas,'wheel',e=>{
   if(!e.ctrlKey&&!e.metaKey)return
   e.preventDefault()
   adjustZoom(Math.exp(clamp(-e.deltaY*.008,-.25,.25)))
 },{passive:false})
 const align=base=>target=base+Math.PI*2*Math.round((angle-base)/(Math.PI*2))
 canvas.tabIndex=0
 on(canvas,'keydown',e=>{
   if(e.key==='ArrowLeft')target+=.25
   else if(e.key==='ArrowRight')target-=.25
   else if(e.key==='ArrowUp')height+=.1
   else if(e.key==='ArrowDown')height-=.1
   else if(e.key==='+'||e.key==='=')adjustZoom(1.25)
   else if(e.key==='-')adjustZoom(.8)
   else if(e.key==='Home')align(0)
   else return
   e.preventDefault();idle=performance.now();constrain();request()
 })
 on(controls,'click',e=>{
   switch(e.target.closest('button')?.value){
     case 'front':align(0);break
     case 'back':align(Math.PI);break
     case '+':adjustZoom(1.25);break
     case '-':adjustZoom(.8);break
     case 'appearance':anatomical=!anatomical;paint();labels();break
     case 'motion':moving=!moving;labels();break
   }
   idle=performance.now()
   request()
 })
 const loading=parent.querySelector('.loading')
 if(loading)loading.hidden=true
 renderSize()
 return ()=>{
   disposed=true
   controller.abort()
   resize.disconnect()
   io.disconnect()
   cancelAnimationFrame(frame)
   for(const {material} of materials.values())material.dispose()
   renderer.dispose()
   renderer.forceContextLoss()
 }
}
