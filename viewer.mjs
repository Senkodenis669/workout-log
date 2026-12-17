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
 const geo=mesh.geometry, classify=regions[name]
 if(!classify){
   mesh.userData.ids=[groups[name]]
   return
 }
 const buckets={},point=new Vector3()
 for(let i=0;i<geo.index.count;i+=3){
   const a=geo.index.getX(i)
   point.fromBufferAttribute(geo.attributes.position,a).applyMatrix4(mesh.matrixWorld)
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
export async function show(canvas,colors,select){
 const body=await (model??=loadBody().catch(error=>{model=null;throw error}))
 if(!canvas.isConnected)return
 const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,10)
 const light=new DirectionalLight(0xfff9ea,2.4)
 light.position.set(-2,3,4)
 scene.add(body,new HemisphereLight(0xe4f0ff,0xa0adcc,1.65),light)
 const materials={}
 body.traverse(m=>{
   if(!m.isMesh)return
   const list=m.userData.ids.map(id=>materials[id]??=new MeshStandardMaterial({color:colors[id]||'#535e71'}))
   m.material=list.length===1?list[0]:list
 })
 let angle=0,zoom=1,height=.86,drag,frame
 function draw(){
   frame=0
   const half=.91/zoom,width=half*canvas.clientWidth/canvas.clientHeight
   Object.assign(camera,{left:-width,right:width,top:half,bottom:-half})
   camera.position.set(3*Math.sin(angle),height,3*Math.cos(angle))
   camera.lookAt(0,height,0)
   camera.updateProjectionMatrix()
   renderer.render(scene,camera)
 }
 function update(){
   height=Math.min(1.72-.86/zoom,Math.max(.86/zoom,height))
   if(!frame)frame=requestAnimationFrame(draw)
 }
 const resize=new ResizeObserver(()=>{
   renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
   update()
 })
 resize.observe(canvas)
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,angle,height,moved:false}
 }
 canvas.onpointermove=e=>{
   if(!drag)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>5)drag.moved=true
   if(!drag.moved)return
   angle=drag.angle-dx*.014
   height=drag.height+dy*1.82/(canvas.clientHeight*zoom)
   update()
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
   const tap=drag&&!drag.moved
   drag=null
   if(!tap)return
   const rect=canvas.getBoundingClientRect(),ray=new Raycaster()
   ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
   const hit=ray.intersectObject(body)[0]
   const id=hit?.object.userData.ids[hit.face.materialIndex]
   if(id)select(id)
 }
 canvas.parentElement.querySelector('.controls').onclick=e=>{
   switch(e.target.value){
     case 'front':angle=0;break
     case 'back':angle=Math.PI;break
     case '+':zoom=Math.min(3,zoom+.5);break
     case '-':zoom=Math.max(1,zoom-.5);break
   }
   update()
 }
 canvas.parentElement.querySelector('.loading').hidden=true
 return ()=>{
   resize.disconnect()
   cancelAnimationFrame(frame)
   Object.values(materials).forEach(m=>m.dispose())
   renderer.dispose()
   renderer.forceContextLoss()
 }
}
