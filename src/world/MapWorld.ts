import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTerrain } from './terrain';
import { createLandmark, createCityStyle, createVehicle } from './models';
import { project } from './projection';
import { modeColors, type Place, type Route, type Mode } from '../types';

const major = new Set(['nagoya','kyoto','osaka','kobe','hiroshima','fukuoka','nagasaki','kumamoto','kagoshima','naha','kanazawa','niigata','sendai','aomori','hakodate','sapporo','asahikawa','tokyo','yokohama','matsuyama','takamatsu','kochi']);
export class MapWorld {
  scene = new THREE.Scene();
  camera:THREE.OrthographicCamera;
  renderer:THREE.WebGLRenderer;
  controls:OrbitControls;
  places:Place[];
  routes:Route[];
  selected = 'nagoya';
  onSelect:(id:string)=>void = ()=>{};
  onPreviewEnd:()=>void = ()=>{};
  private routeObjects = new Map<string,THREE.Group>();
  private curves = new Map<string,THREE.CatmullRomCurve3>();
  private models = new Map<string,THREE.Group>();
  private labels:{place:Place;el:HTMLButtonElement}[]=[];
  private pickables:THREE.Object3D[]=[];
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private vehicle:THREE.Group|null = null;
  private journey:{ids:string[];index:number;t:number}|null=null;
  private ring:THREE.Mesh;
  private destination:THREE.Vector3|null=null;
  private targetSpan=0;
  private backgroundRoutes=new Map<Mode,THREE.LineSegments>();
  private quality: 'low'|'high';
  private activeModes = new Set<string>(Object.keys(modeColors));
  private activeRouteIds = new Set<string>();
  private labelsOn=true;
  private landmarksOn=true;
  private started=performance.now();
  private lastFrame=performance.now();
  private farCities:THREE.InstancedMesh|null=null;
  private farSights:THREE.InstancedMesh|null=null;
  private disposed=false;
  private resizeObserver:ResizeObserver;
  private anim=0;

  constructor(private container:HTMLElement,places:Place[],routes:Route[]){
    this.places=places;this.routes=routes;
    this.quality=window.innerWidth<760?'low':'high';
    const w=container.clientWidth,h=container.clientHeight;
    this.camera=new THREE.OrthographicCamera(-95*w/h,95*w/h,95,-95,.1,900);
    this.camera.position.set(0,190,125);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:this.quality==='low'?'low-power':'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.quality==='low'?1.5:2));
    this.renderer.setSize(w,h);this.renderer.setClearColor('#b7dce3');
    this.renderer.shadowMap.enabled=this.quality==='high';this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
    this.renderer.domElement.setAttribute('aria-label','日本全国の2.5Dマップ。ドラッグで移動、ホイールやピンチで拡大縮小');
    this.renderer.domElement.setAttribute('role','img');
    container.prepend(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.enableRotate=false;this.controls.enableDamping=true;this.controls.dampingFactor=.12;
    this.controls.screenSpacePanning=false;this.controls.minZoom=.28;this.controls.maxZoom=24;
    this.controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};
    this.controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_PAN};
    this.controls.addEventListener('start',()=>{this.destination=null;});
    this.scene.add(new THREE.HemisphereLight('#fff9db','#8bafab',1.9));
    const sun=new THREE.DirectionalLight('#fff3d6',2.1);sun.position.set(-60,120,65);
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=110;sun.shadow.camera.bottom=-110;sun.shadow.camera.far=350;sun.shadow.bias=-.001;this.scene.add(sun);
    this.scene.add(createTerrain(this.quality));
    this.addOcean();this.addPlaces();this.addRoutes();
    this.ring=new THREE.Mesh(new THREE.RingGeometry(.9,1.08,48),new THREE.MeshBasicMaterial({color:'#f16e62',side:THREE.DoubleSide,transparent:true,opacity:.9}));this.ring.rotation.x=-Math.PI/2;this.scene.add(this.ring);
    this.select('nagoya');
    let down={x:0,y:0};
    this.renderer.domElement.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
    this.renderer.domElement.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;const rect=container.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const hits=this.ray.intersectObjects(this.pickables,true);if(hits[0]){let ob:THREE.Object3D|null=hits[0].object;while(ob&&!ob.userData.placeId)ob=ob.parent;if(ob)this.onSelect(ob.userData.placeId);}});
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.overview(false);this.loop();
  }
  private addOcean(){
    const seabed=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:'#a9d3dc',roughness:1}));seabed.rotation.x=-Math.PI/2;seabed.position.y=-1.8;seabed.receiveShadow=true;this.scene.add(seabed);
    // Sparse cartographic meridians gently anchor the miniature world.
    const material=new THREE.LineBasicMaterial({color:'#87bbc9',transparent:true,opacity:.19});
    for(let lon=120;lon<153;lon+=2){const a=project(lon,20),b=project(lon,49);a.y=b.y=-1.7;this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),material));}
    for(let lat=20;lat<49;lat+=2){const a=project(120,lat),b=project(153,lat);a.y=b.y=-1.7;this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),material));}
  }
  private addPlaces(){
    const markerGeo=new THREE.CylinderGeometry(.23,.23,.18,12);
    const markerMat=new THREE.MeshStandardMaterial({color:'#fff8e9',roughness:1});
    const cities:THREE.Vector3[]=[],sights:THREE.Vector3[]=[];
    const landmarkKinds=new Set(['castle','temple','torii','tower','skytree','factory','church','mountain','forest','island','village','dome','museum','tomb','mine','clock','onsen','city']);
    for(const p of this.places){
      const position=project(p.lon,p.lat);position.y=.72;
      const group=new THREE.Group();group.position.copy(position);group.userData.placeId=p.id;
      const isLandmark=!!p.model && p.category!=='city' && landmarkKinds.has(p.model);
      if(isLandmark){group.userData.createDetail=()=>{const model=createLandmark(p.model!);model.scale.setScalar(p.model==='mountain'?1.2:.65);group.add(model);};sights.push(position.clone());}
      else if(p.category==='city'){group.userData.createDetail=()=>{const city=createCityStyle(p.id, this.hash(p.id));city.scale.setScalar(.65);group.add(city);};cities.push(position.clone());}
      else {const dot=new THREE.Mesh(markerGeo,markerMat);dot.position.y=.2;group.add(dot);if(p.category==='airport'||p.category==='port'){const v=createVehicle(p.category==='airport'?'air':'ferry');v.scale.setScalar(.5);v.position.y=.2;group.add(v);}}
      group.userData.detailed=isLandmark||p.category==='city';group.userData.landmark=isLandmark;
      this.scene.add(group);this.models.set(p.id,group);this.pickables.push(group);
      const label=document.createElement('button');label.type='button';label.className=`map-label ${isLandmark?'landmark-label':''} ${major.has(p.id)?'major-label':''}`;
      label.dataset.place=p.id;label.innerHTML=`${p.id==='nagoya'?'<i class="start-dot"></i>':''}${p.id==='tokyo'?'<i class="goal-dot"></i>':''}<span></span>`;label.querySelector('span')!.textContent=p.name;
      label.addEventListener('click',()=>this.onSelect(p.id));this.container.append(label);this.labels.push({place:p,el:label});
    }
    const occupied=this.places.filter(p=>p.category==='city').map(p=>this.models.get(p.id)!.position.clone());
    for(const p of this.places){const g=this.models.get(p.id)!;if(!g.userData.landmark)continue;const base=g.position.clone();let candidate=base.clone();for(let attempt=0;attempt<20&&occupied.some(v=>v.distanceTo(candidate)<1.25);attempt++){const angle=attempt*2.399;const radius=.65+attempt*.09;candidate=base.clone().add(new THREE.Vector3(Math.cos(angle)*radius,0,Math.sin(angle)*radius));}g.position.copy(candidate);occupied.push(candidate);}
    for(const l of this.labels)l.el.dataset.landmark=String(!!this.models.get(l.place.id)!.userData.landmark);
    this.farCities=this.makeFarModels(cities,new THREE.BoxGeometry(.4,.46,.4),'#e2c394');
    this.farSights=this.makeFarModels(sights,new THREE.ConeGeometry(.4,.8,5),'#587a53');
  }
  private makeFarModels(positions:THREE.Vector3[],geometry:THREE.BufferGeometry,color:string){
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,roughness:1}),positions.length);
    const dummy=new THREE.Object3D();positions.forEach((p,i)=>{dummy.position.copy(p);dummy.position.y+=.23;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});this.scene.add(mesh);return mesh;
  }
  private addRoutes(){
    const batches=new Map<Mode,{positions:number[];distances:number[]}>();
    for(const route of this.routes){
      const from=this.places.find(p=>p.id===route.from),to=this.places.find(p=>p.id===route.to);if(!from||!to)continue;
      const coords=route.coordinates?.length?route.coordinates:[[from.lon,from.lat],[to.lon,to.lat]];
      const pts=coords.map((c,i)=>{const v=project(c[0],c[1]);v.y=route.mode==='air'?1.5+Math.sin(i/(coords.length-1)*Math.PI)*5:1.02;return v;});
      if(route.mode==='air'&&pts.length===2){const mid=pts[0].clone().lerp(pts[1],.5);mid.y=Math.min(16,pts[0].distanceTo(pts[1])*.16);pts.splice(1,0,mid);}
      const startPosition=this.models.get(route.from)?.position,endPosition=this.models.get(route.to)?.position;if(startPosition){pts[0].x=startPosition.x;pts[0].z=startPosition.z;}if(endPosition){pts[pts.length-1].x=endPosition.x;pts[pts.length-1].z=endPosition.z;}
      const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal');this.curves.set(route.id,curve);
      const group=new THREE.Group();
      const dashed=['air','ferry','walk','ropeway'].includes(route.mode);
      const material = dashed?new THREE.LineDashedMaterial({color:modeColors[route.mode],dashSize:route.mode==='air'?.8:.3,gapSize:route.mode==='air'?.5:.18,transparent:true,opacity:.7}):new THREE.LineBasicMaterial({color:modeColors[route.mode],transparent:true,opacity:.55});
      const sampled=curve.getPoints(Math.max(12,pts.length*6));
      const batch=batches.get(route.mode)||{positions:[],distances:[]};let distance=0;for(let i=1;i<sampled.length;i++){batch.positions.push(...sampled[i-1].toArray(),...sampled[i].toArray());const length=sampled[i].distanceTo(sampled[i-1]);batch.distances.push(distance,distance+length);distance+=length;}batches.set(route.mode,batch);
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(sampled),material);line.computeLineDistances();group.add(line);
      group.userData.mode=route.mode;this.routeObjects.set(route.id,group);this.scene.add(group);group.visible=false;
    }
    for(const [mode,batch] of batches){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));geometry.setAttribute('lineDistance',new THREE.Float32BufferAttribute(batch.distances,1));const material=['air','ferry','walk','ropeway'].includes(mode)?new THREE.LineDashedMaterial({color:modeColors[mode],transparent:true,opacity:.55,dashSize:mode==='air'?.8:.3,gapSize:mode==='air'?.5:.18}):new THREE.LineBasicMaterial({color:modeColors[mode],transparent:true,opacity:.55});const lines=new THREE.LineSegments(geometry,material);this.scene.add(lines);this.backgroundRoutes.set(mode,lines);}
  }
  private hash(s:string){return [...s].reduce((a,c)=>a*31+c.charCodeAt(0),7)>>>0;}
  select(id:string){this.selected=id;const p=this.places.find(p=>p.id===id);if(!p)return;this.ring?.position.copy(this.models.get(id)!.position).setY(1.12);for(const l of this.labels)l.el.classList.toggle('selected',l.place.id===id);}
  fitRoute(ids:string[]){
    const points=ids.flatMap(id=>this.curves.get(id)?.getPoints(10)||[]);if(!points.length)return;
    const box=new THREE.Box3().setFromPoints(points),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());center.y=0;
    this.destination=center;const aspect=this.container.clientWidth/this.container.clientHeight;
    this.targetSpan=Math.max(6,size.z*.58+size.y*.5+5,(size.x+7)/Math.max(.5,aspect)/2);
  }
  focus(id:string){const p=this.places.find(p=>p.id===id);if(!p)return;this.destination=this.models.get(id)!.position.clone().setY(0);this.targetSpan=4.6;}
  focusRegion(id:string){
    const views:Record<string,[number,number,number]>={sapporo:[142.2,43.3,22],sendai:[140.6,39.2,18],tokyo:[139.5,36.3,15],nagoya:[137.7,35.8,20],kanazawa:[137.3,37.1,16],kyoto:[135.4,34.6,13],hiroshima:[133.1,34.8,17],matsuyama:[133.5,33.8,11],fukuoka:[130.8,32.4,20],naha:[126.8,26.4,25]};const v=views[id];if(!v){this.focus(id);return;}this.destination=project(v[0],v[1]);this.targetSpan=Math.max(v[2],v[2]/(this.container.clientWidth/this.container.clientHeight));
  }
  overview(smooth=true){this.destination=project(138.5,33.4);this.targetSpan=Math.max(90,112/(this.container.clientWidth/this.container.clientHeight));if(!smooth){const delta=this.destination.clone().sub(this.controls.target);this.camera.position.add(delta);this.controls.target.copy(this.destination);this.camera.zoom=95/this.targetSpan;this.destination=null;this.controls.update();}}
  zoom(factor:number){this.destination=null;this.camera.zoom=THREE.MathUtils.clamp(this.camera.zoom*factor,.28,24);this.camera.updateProjectionMatrix();}
  setLabels(value:boolean){this.labelsOn=value;}
  setLandmarks(value:boolean){this.landmarksOn=value;for(const p of this.places)if(p.model&&p.category!=='city')this.models.get(p.id)!.visible=value;}
  setModes(modes:string[]){this.activeModes=new Set(modes);this.updateRoutes();}
  highlight(ids:string[]){this.activeRouteIds=new Set(ids);this.updateRoutes();}
  private updateRoutes(){for(const [mode,line] of this.backgroundRoutes){line.visible=this.activeModes.has(mode);(line.material as THREE.LineBasicMaterial).opacity=this.activeRouteIds.size?.25:.65;}for(const [id,group] of this.routeObjects){const selected=this.activeRouteIds.has(id);group.visible=selected&&this.activeModes.has(group.userData.mode);const line=group.children[0] as THREE.Line;const mat=line.material as THREE.LineBasicMaterial;mat.opacity=selected?1:this.activeRouteIds.size?.18:.55;mat.color.set(selected?'#ef6c58':modeColors[group.userData.mode as Mode]);if(group.children.length>1){const old=group.children.pop()!;if(old instanceof THREE.Mesh){old.geometry.dispose();(old.material as THREE.Material).dispose();}}if(selected){const c=this.curves.get(id)!;const tube=new THREE.Mesh(new THREE.TubeGeometry(c,40,.035,5,false),new THREE.MeshBasicMaterial({color:'#ef7059'}));group.add(tube);}}}
  preview(ids:string[]){this.stop();if(!ids.length)return;this.journey={ids:ids.filter(id=>this.curves.has(id)),index:0,t:0};if(!this.journey.ids.length){this.stop();return;}this.highlight(ids);this.makeVehicle();}
  private makeVehicle(){if(this.vehicle)this.scene.remove(this.vehicle);const route=this.routes.find(r=>r.id===this.journey!.ids[this.journey!.index])!;this.vehicle=createVehicle(route.mode);this.vehicle.scale.setScalar(1.3);this.scene.add(this.vehicle);}
  stop(){this.journey=null;if(this.vehicle){this.scene.remove(this.vehicle);this.vehicle.traverse(ob=>{if(ob instanceof THREE.Mesh){/* Shared model resources live with the scene. */}});this.vehicle=null;}}
  getState(){return {selected:this.selected,highlightedRoutes:[...this.activeRouteIds],zoom:this.camera.zoom,previewing:!!this.journey,modes:[...this.activeModes],drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,quality:this.quality};}
  private resize(){const w=this.container.clientWidth,h=this.container.clientHeight;this.camera.left=-95*w/h;this.camera.right=95*w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);}
  private loop=()=>{
    if(this.disposed)return;this.anim=requestAnimationFrame(this.loop);
    const frameNow=performance.now(),dt=(frameNow-this.lastFrame)/1000;this.lastFrame=frameNow;const lerp=1-Math.exp(-dt*5);
    if(this.destination){const delta=this.destination.clone().sub(this.controls.target).multiplyScalar(lerp);this.camera.position.add(delta);this.controls.target.add(delta);const desired=95/this.targetSpan;this.camera.zoom=THREE.MathUtils.lerp(this.camera.zoom,desired,lerp);this.camera.updateProjectionMatrix();if(delta.length()<.002&&Math.abs(this.camera.zoom-desired)<.002)this.destination=null;}
    this.controls.update();const time=(performance.now()-this.started)/1000;
    this.ring.scale.setScalar(1+Math.sin(time*2)*.09);
    if(this.journey&&this.vehicle){const j=this.journey;const curve=this.curves.get(j.ids[j.index])!;j.t+=dt/3.5;const v=curve.getPoint(Math.min(1,j.t));this.vehicle.position.copy(v).add(new THREE.Vector3(0,.45,0));const tangent=curve.getTangent(Math.min(1,j.t));this.vehicle.rotation.y=Math.atan2(tangent.x,tangent.z);if(j.t>=1){j.index++;j.t=0;if(j.index>=j.ids.length){this.stop();this.onPreviewEnd();}else this.makeVehicle();}}
    const w=this.container.clientWidth,h=this.container.clientHeight;const zoom=this.camera.zoom;
    for(const [id,model] of this.models){const p=this.places.find(p=>p.id===id)!;const v=model.position.clone().project(this.camera);const visible=Math.abs(v.x)<1.12&&Math.abs(v.y)<1.15;model.visible=visible&&(!model.userData.detailed||zoom>=2.5||id===this.selected)&&(!model.userData.landmark||this.landmarksOn);if(model.visible&&model.userData.createDetail){model.userData.createDetail();delete model.userData.createDetail;}}
    if(this.farCities)this.farCities.visible=zoom<2.5;if(this.farSights)this.farSights.visible=zoom<2.5&&this.landmarksOn;
    const candidates=this.labels.map(l=>{const p=this.models.get(l.place.id)!.position.clone();p.y=2;const v=p.project(this.camera);return {...l,x:(v.x*.5+.5)*w,y:(-v.y*.5+.5)*h,z:v.z,rank:l.place.id===this.selected?0:major.has(l.place.id)?1:l.place.model?2:3};}).sort((a,b)=>a.rank-b.rank);
    const occupied:{x:number;y:number;width:number}[]=[];
    for(const l of candidates){const eligible=this.labelsOn&&l.x>15&&l.x<w-15&&l.y>15&&l.y<h-15&&l.z>-1&&l.z<1&&(l.rank<2||zoom>3)&&(l.rank<3||zoom>6);const width=l.place.name.length*12+20;const overlaps=occupied.some(o=>Math.abs(o.x-l.x)<(o.width+width)*.5&&Math.abs(o.y-l.y)<25);const show=eligible&&(!overlaps||l.rank===0);l.el.hidden=!show;if(show){l.el.style.transform=`translate(${l.x}px,${l.y}px) translate(-50%, -125%)`;occupied.push({x:l.x,y:l.y,width});}}
    this.renderer.render(this.scene,this.camera);
  };
  dispose(){this.disposed=true;cancelAnimationFrame(this.anim);this.resizeObserver.disconnect();this.controls.dispose();this.renderer.dispose();}
}
