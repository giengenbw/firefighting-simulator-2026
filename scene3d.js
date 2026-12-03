import * as THREE from './vendor/three.module.js';

const canvas = document.getElementById('world3d');
const getState = () => window.__FS26_RENDER_STATE__?.() || {};
const S = 0.12;
const WX = x => x * S;
const WZ = y => -y * S;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance',
    preserveDrawingBuffer: new URLSearchParams(location.search).has('harness')
  });
} catch (error) {
  window.FS26_3D_ERROR = String(error);
  document.getElementById('world').style.opacity = '1';
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9c5d0');
scene.fog = new THREE.FogExp2('#b3c2b9', 0.0015);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 800);
const hemi = new THREE.HemisphereLight('#e5f2ff', '#58644a', 1.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d6', 3.2);
sun.position.set(-65, 110, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -110; sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110; sun.shadow.camera.bottom = -110;
sun.shadow.bias = -0.0002;
scene.add(sun);

const mat = (color, roughness = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const mats = {
  grass: mat('#66804b'), grass2: mat('#718b52'), road: mat('#343a3c', 0.96), roadEdge: mat('#50504a'),
  line: mat('#e9ddb5', 0.8), kerb: mat('#b3ad98'), red: mat('#d52024', 0.48), redDark: mat('#8d161c'),
  white: mat('#ece8dc', 0.44), rubber: mat('#171a1b', 0.97), metal: mat('#78817e', 0.5, { metalness: 0.62 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#253c43', roughness: 0.2, metalness: 0.18, transparent: true, opacity: 0.86 }),
  window: new THREE.MeshStandardMaterial({ color: '#283b40', emissive: '#314b50', emissiveIntensity: 0.18, roughness: 0.22 }),
  cabInterior: mat('#202829', 0.92), seat: mat('#383e3c', 0.9),
  yellow: mat('#f3c62e', 0.55), blue: new THREE.MeshStandardMaterial({ color: '#24a8ff', emissive: '#148cff', emissiveIntensity: 3 }),
  beaconRed: new THREE.MeshStandardMaterial({ color: '#ff3b32', emissive: '#ff1a11', emissiveIntensity: 2.6 }),
  concrete: mat('#aaa48e'), roof: mat('#514c45'), roofRed: mat('#8e2522'), bark: mat('#62503c'), leaf: mat('#345b37'),
  leaf2: mat('#537848'), factory: mat('#777c77'), factoryRoof: mat('#4c5451'), water: new THREE.MeshPhysicalMaterial({ color: '#3c8d9a', roughness: 0.17, metalness: 0.16, transparent: true, opacity: 0.88 })
};

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function box(parent, name, size, pos, material, cast = true, receive = true) {
  const m = new THREE.Mesh(boxGeo, material);
  m.name = name; m.scale.set(...size); m.position.set(...pos);
  m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
}
function cylinder(parent, name, radiusTop, radiusBottom, height, pos, material, radial = 18, rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), material);
  m.name = name; m.position.set(...pos); m.rotation.set(...rotation); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function labelTexture(top, bottom = '') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144;
  const x = c.getContext('2d'); x.fillStyle = '#d71920'; x.fillRect(0, 0, 512, 144);
  x.fillStyle = '#f8f2dc'; x.font = '800 48px Arial'; x.textAlign = 'center'; x.fillText(top, 256, 63);
  x.font = '700 31px Arial'; x.fillText(bottom, 256, 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const logoMat = new THREE.MeshBasicMaterial({ map: labelTexture('FEUERWEHR', 'NORDSTADT · 112'), side: THREE.DoubleSide });
const modelLabelMat = new THREE.MeshBasicMaterial({ map: labelTexture('HLF 20', 'HILFELEISTUNG'), side: THREE.DoubleSide });

function heightAt(x, z) {
  const hill = (cx, cz, rx, rz, h) => h * Math.exp(-(((x-cx)/rx)**2 + ((z-cz)/rz)**2));
  const hills = hill(-115, -95, 55, 55, 17) + hill(42, -142, 65, 48, 23) + hill(245, -90, 72, 62, 18) + hill(-184, 12, 45, 80, 14);
  const undulation = Math.sin(x*.022 + z*.009)*1.5 + Math.sin(z*.041-x*.007)*.7;
  const town = Math.exp(-(((x-52)/88)**4 + ((z+37)/38)**4));
  return hills + undulation * (1 - town*.94);
}
function makeTerrain() {
  const nx = 180, nz = 110, x0 = -185, x1 = 330, z0 = -170, z1 = 105;
  const positions = [], colors = [], indices = [];
  const c1 = new THREE.Color('#657f4a'), c2 = new THREE.Color('#566b42'), c3 = new THREE.Color('#777b53');
  for (let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const x=x0+(x1-x0)*i/nx, z=z0+(z1-z0)*j/nz, y=heightAt(x,z);
    positions.push(x,y,z);
    const field = x>188 && z<-48 && z>-115;
    const color = field ? ((Math.floor((x-188)*1.7)%2)?c3:c2) : (y>12?c2:c1);
    const shade = .94 + .06*Math.sin(i*1.7+j*.51); colors.push(color.r*shade,color.g*shade,color.b*shade);
    if(i<nx&&j<nz){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;indices.push(a,c,b,b,c,d)}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const ground=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));ground.name='Süddeutsche Hügellandschaft';ground.receiveShadow=true;scene.add(ground);
}
makeTerrain();

function makeRoad(x,z,width,length,rot=0) {
  const shoulder=new THREE.Mesh(new THREE.PlaneGeometry(width+1.1,length+1.1),mats.roadEdge);shoulder.rotation.x=-Math.PI/2;shoulder.rotation.z=rot;shoulder.position.set(x,heightAt(x,z)+.035,z);shoulder.receiveShadow=true;scene.add(shoulder);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(width,length),mats.road);surface.rotation.x=-Math.PI/2;surface.rotation.z=rot;surface.position.set(x,heightAt(x,z)+.06,z);surface.receiveShadow=true;scene.add(surface);
  const count=Math.floor(length/5);
  for(let i=0;i<count;i++){
    const t=-length/2+i*5+2.5, lx=x+(rot?Math.cos(rot)*t:0), lz=z+(rot?Math.sin(rot)*t:t);
    const dash=box(scene,'road centre marking',[.11,.018,2.1],[lx,heightAt(lx,lz)+.085,lz],mats.line,false,false);
  }
  for(const side of [-1,1]){
    const ex=x+(rot?Math.cos(rot)*side*width*.43:side*width*.43), ez=z+(rot?Math.sin(rot)*side*width*.43:0);
    const edge=new THREE.Mesh(new THREE.PlaneGeometry(.12,length),mats.line);edge.rotation.x=-Math.PI/2;edge.rotation.z=rot;edge.position.set(ex,heightAt(ex,ez)+.08,ez);scene.add(edge);
  }
}
makeRoad(2,WZ(270),8.4,430);
makeRoad(22,WZ(505),8,430);
makeRoad(WX(620),-32,7,230,Math.PI/2);
makeRoad(10,WZ(80),6,430);

// Small German village houses: masonry, tiled gabled roofs, framed windows and doors.
function gableRoof(parent,w,d,y,eave,ridge,material) {
  const verts=[-w/2,y,-d/2,w/2,y,-d/2,0,ridge,-d/2,-w/2,y,d/2,w/2,y,d/2,0,ridge,d/2];
  const idx=[0,2,1,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,0,3,5,0,5,2];
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);
  // Raised tile seams catch light and make the pitched roof legible from the chase camera.
  for(let i=-3;i<=3;i++)if(i!==0){const seam=box(parent,'roof tile seam',[.035,.035,d],[i*w/8,ridge-Math.abs(i*w/8)*(ridge-y)/(w/2),0],mat('#777064'));seam.rotation.z=i<0?.42:-.42;}
}
const homeData=[
 [80,190,94,76,'#d7c6a5'],[80,80,94,76,'#c9b797'],[298,154,105,103,'#c7c7b9'],[499,184,138,89,'#d0c3a5'],[742,154,106,102,'#c8bea5'],[1048,178,140,94,'#c6b99b'],[1350,168,108,96,'#d0c8b3'],
 [193,383,151,105,'#cfbda0'],[457,393,122,91,'#cbb99b'],[739,376,155,106,'#d2c2a8'],[1054,390,127,92,'#cdbb9e'],[1277,388,162,97,'#c6b99f']
];
function addHouse(entry,index) {
  const [gx,gy,gw,gd,color]=entry,w=gw*S,d=gd*S,cx=WX(gx+gw/2),cz=WZ(gy+gd/2),base=heightAt(cx,cz),h=4.4+(index%3)*.35;
  const group=new THREE.Group();group.position.set(cx,base,cz);scene.add(group);
  box(group,'stone foundation',[w+.32,.42,d+.32],[0,.21,0],mat('#756c5b'));
  box(group,'plastered Bavarian facade',[w,h,d],[0,.42+h/2,0],mat(color));
  gableRoof(group,w+.55,d+.42,.42+h,.0, h+2.0,index%3===0?mats.roofRed:mats.roof);
  box(group,'front eave trim',[w+.6,.16,.12],[0,h+.43,d/2],mat('#ded3bc'));
  for(const zside of [-1,1])for(let row=0;row<2;row++)for(let col=0;col<3;col++){
    const wx=-w*.32+col*w*.32,wy=1.35+row*1.55, wz=zside*(d/2+.025);
    box(group,'window stone surround',[.94,1.08,.12],[wx,wy,wz],mat('#e4dac2'));
    box(group,'window glass',[.72,.80,.045],[wx,wy+.03,wz+zside*.075],mats.window);
    box(group,'window centre mullion',[.045,.8,.05],[wx,wy+.03,wz+zside*.105],mat('#d7d0bc'));
    box(group,'window sill',[1.04,.12,.19],[wx,wy-.53,wz+zside*.08],mat('#b9ad92'));
  }
  const frontZ=d/2+.055;
  box(group,'wood entry door',[.92,2.15,.12],[0,1.48,frontZ],mat('#624d38'));
  box(group,'entry transom',[.75,.48,.045],[0,2.95,frontZ+.08],mats.window);
  box(group,'door handle',[.08,.1,.07],[.28,1.5,frontZ+.08],mats.yellow);
  box(group,'gable attic window',[.7,.62,.08],[0,h+1.15,frontZ-.08],mats.window);
  for(const side of [-1,1]){
    const downpipe=box(group,'rain downpipe',[.09,h+.45,.09],[side*(w/2-.16),h/2+.35,d/2+.08],mat('#6a6b63'));
    downpipe.castShadow=false;
  }
}
homeData.forEach(addHouse);

function addFactory(x,y,w,d) {
  const cx=WX(x+w/2),cz=WZ(y+d/2),ww=w*S,dd=d*S,h=8.5,group=new THREE.Group();group.position.set(cx,heightAt(cx,cz),cz);scene.add(group);
  box(group,'warehouse concrete plinth',[ww+.8,.55,dd+.8],[0,.275,0],mat('#626765'));
  box(group,'industrial hall',[ww,h,dd],[0,.55+h/2,0],mats.factory);
  const roof=box(group,'corrugated steel roof',[ww+1,.35,dd+1],[0,.55+h,0],mats.factoryRoof);roof.castShadow=true;
  for(let z=-dd/2+.65;z<dd/2;z+=2.2)box(group,'roof rib',[ww,.06,.055],[0,.78+h,z],mat('#9a9c91'));
  for(let side of [-1,1])for(let i=0;i<4;i++){
    const z=-dd*.34+i*dd*.22;
    box(group,'factory high window',[.055,1.7,1.8],[side*(ww/2+.035),5.5,z],mats.window);
    box(group,'window lintel',[.12,.13,1.9],[side*(ww/2+.08),6.4,z],mats.metal);
  }
  const door=box(group,'roller shutter',[.12,4.2,4.5],[0,2.65,dd/2+.1],mat('#555b59'));
  for(let i=0;i<12;i++)box(group,'shutter slat',[.15,.06,4.5],[0,.75+i*.33,dd/2+.19],mats.metal);
  box(group,'warehouse sign',[.14,.8,4.8],[0,h-1,dd/2+.2],mat('#d1d1c5'));
  const chimney= new THREE.Mesh(new THREE.CylinderGeometry(.65,.78,13,16),mat('#77756d'));chimney.position.set(ww*.34,12,dd*.2);chimney.castShadow=true;group.add(chimney);
}
addFactory(1650,188,250,140);addFactory(1966,197,190,119);addFactory(1705,407,212,119);

// Feuerwehrhaus Nordstadt with three apparatus bays and a forecourt.
function addFireStation(){
  // Keep the station beside the initial turnout position, clear of the road and chase camera.
  const cx=-17,cz=-29,group=new THREE.Group();group.position.set(cx,heightAt(cx,cz),cz);group.rotation.y=Math.PI;scene.add(group);
  box(group,'fire station yard',[20,.25,17],[2,.13,7],mats.concrete);
  box(group,'station main block',[15,5.5,9],[0,2.75,0],mat('#e0d7c3'));
  const roof=box(group,'station roof',[16,.45,10],[0,5.65,0],mats.roofRed);
  box(group,'station red fascia',[15,.56,.16],[0,4.95,4.58],mats.red);
  for(let i=0;i<3;i++){
    const x=-4.9+i*4.9;
    box(group,'apparatus bay frame',[4.3,3.8,.24],[x,2.35,4.65],mat('#b8b2a1'));
    box(group,'bay door',[3.85,3.3,.12],[x,2.28,4.82],mat('#343e40'));
    for(let n=0;n<6;n++)box(group,'glass bay panel',[3.7,.22,.05],[x,3.25+n*.42,4.91],mat(n>3?'#7ea2a8':'#536b70'));
    box(group,'red bay sill',[4.12,.18,.1],[x,.38,4.94],mats.red);
  }
  box(group,'FEUERWEHR sign board',[5.3,.75,.22],[0,5.15,4.95],mat('#faf0db'));
  box(group,'sign red stripe',[5.32,.16,.05],[0,5.35,5.09],mats.red);
  box(group,'residential wing',[5.7,6,9],[9.3,3,0],mat('#c7c2b2'));
  for(let i=0;i<4;i++)box(group,'station windows',[.95,1.2,.07],[7.5+i*1.2,3.8,4.57],mats.window);
}
addFireStation();

// Farmland, access lanes and the timber edge of the forest.
function addField(cx,cz,w,d,color) {
  const g=new THREE.Group();g.position.set(cx,heightAt(cx,cz)+.025,cz);scene.add(g);
  const soil=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(color));soil.rotation.x=-Math.PI/2;soil.receiveShadow=true;g.add(soil);
  for(let i=-Math.floor(w/2);i<Math.floor(w/2);i+=.65){const furrow=box(g,'cultivated crop row',[.035,.035,d*.93],[i,.035,0],mat('#91a364'),false);furrow.castShadow=false;}
}
addField(230,-70,38,26,'#788c4e');addField(275,-75,34,25,'#707e47');addField(-94,-91,30,24,'#74874b');
const treeTrunkGeo=new THREE.CylinderGeometry(.09,.16,2.2,7);
const treeCrownGeo=new THREE.ConeGeometry(1.05,2.6,8);
const forestTrunks=new THREE.InstancedMesh(treeTrunkGeo,mats.bark,260),forestCrowns=new THREE.InstancedMesh(treeCrownGeo,mats.leaf2,260);
forestTrunks.castShadow=true;forestCrowns.castShadow=true;forestTrunks.receiveShadow=true;forestCrowns.receiveShadow=true;
const dummy=new THREE.Object3D();let ti=0;let seed=2026;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
while(ti<260){const x=-166+rand()*120,z=-125+rand()*78;if(x>-62&&z>-68)continue;const y=heightAt(x,z),scale=.8+rand()*.65;dummy.position.set(x,y+1.1*scale,z);dummy.scale.set(scale,scale,scale);dummy.rotation.y=rand()*Math.PI*2;dummy.updateMatrix();forestTrunks.setMatrixAt(ti,dummy.matrix);dummy.position.y=y+2.45*scale;dummy.scale.set(scale,scale,scale);dummy.updateMatrix();forestCrowns.setMatrixAt(ti,dummy.matrix);ti++;}
scene.add(forestTrunks,forestCrowns);
for(let i=0;i<12;i++){
  const x=-155+i*9,z=-127+Math.sin(i*.7)*8,y=heightAt(x,z);
  const fir=new THREE.Mesh(new THREE.ConeGeometry(3.1,10,7),mats.leaf);fir.position.set(x,y+5,z);fir.castShadow=true;scene.add(fir);
}
// Roadside firs frame the turnout road and provide nearby scale cues for the HLF.
for(let side of [-1,1])for(let i=0;i<7;i++){
  const x=2+side*(8.8+(i%2)*1.1),z=-78+i*12,y=heightAt(x,z),scale=.72+(i%3)*.1;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.21,1.8*scale,8),mats.bark);trunk.position.set(x,y+.9*scale,z);trunk.castShadow=true;scene.add(trunk);
  const crown=new THREE.Mesh(new THREE.ConeGeometry(1.9*scale,6.6*scale,9),i%2?mats.leaf:mats.leaf2);crown.position.set(x,y+4.1*scale,z);crown.castShadow=true;scene.add(crown);
}

// River and a two-lane bridge beyond the settlement.
const riverCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(124,0,62),new THREE.Vector3(137,0,38),new THREE.Vector3(130,0,8),new THREE.Vector3(146,0,-18),new THREE.Vector3(139,0,-55),new THREE.Vector3(163,0,-92)]);
const river=new THREE.Mesh(new THREE.TubeGeometry(riverCurve,90,3.5,12,false),mats.water);river.position.y=-.3;scene.add(river);
for(let side of [-1,1]){const bank=new THREE.Mesh(new THREE.TubeGeometry(riverCurve,90,4.4,8,false),mat('#777d57'));bank.position.y=-.5;scene.add(bank)}
const bridge=box(scene,'concrete river bridge',[11,.7,24],[142,3,-23],mat('#777a72'));bridge.receiveShadow=true;
for(let x of [137,147])box(scene,'bridge safety rail',[.18,.75,24],[x,3.8,-23],mats.metal);

function makeHLF20(){
  const root=new THREE.Group();root.name='Schlingmann HLF 20 · custom detailed mesh';
  // Original dimensions/spec cues reconstructed from the user-provided reference metadata.
  root.userData.specs={width:2.6,length:8,height:3.3,mass:12800,power:320,waterLitres:1600};
  // Ladder chassis, axles and six road tyres.
  box(root,'ladder frame',[1.72,.43,7.15],[0,.88,-.15],mat('#252a2b'));
  box(root,'front bumper',[2.72,.36,.48],[0,.72,3.48],mats.white);
  box(root,'front bumper red centre',[1.22,.19,.08],[0,.72,3.75],mats.red);
  box(root,'lower cab / front clip',[2.52,1.28,2.5],[0,1.52,2.12],mats.red);
  box(root,'cab roof cap',[2.48,.18,2.35],[0,3.2,2.08],mats.white);
  box(root,'cab windscreen frame',[2.38,1.15,1.55],[0,2.56,2.16],mats.red);
  box(root,'panoramic windscreen',[2.06,.82,.055],[0,2.63,2.955],mats.glass);
  box(root,'windscreen division',[.055,.84,.07],[0,2.63,3.0],mats.white);
  // Visible cab interior: dashboard, instruments, driver/passenger seats and controls.
  box(root,'instrument dashboard',[2.02,.27,.54],[0,2.02,2.57],mats.cabInterior);
  box(root,'raised instrument binnacle',[.86,.24,.31],[0,2.21,2.63],mat('#30393a'));
  for(let i=0;i<5;i++){
    const dial=new THREE.Mesh(new THREE.CircleGeometry(i===0?.105:.065,20),new THREE.MeshBasicMaterial({color:i===0?'#d9d4c6':'#9ab6ad'}));
    dial.position.set(-.31+i*.155,2.23,2.798);root.add(dial);
    cylinder(root,'instrument needle pivot',.018,.018,.012,[-.31+i*.155,2.23,2.806],mats.red,8,[Math.PI/2,0,0]);
  }
  box(root,'centre radio console',[.35,.42,.3],[0,1.77,2.38],mat('#303839'));
  for(let row=0;row<2;row++)for(let col=0;col<3;col++)box(root,'radio control key',[.055,.045,.025],[-.1+col*.1,1.84-row*.11,2.546],col===0&&row===0?mats.blue:mats.metal,false,false);
  const steeringWheel=new THREE.Mesh(new THREE.TorusGeometry(.245,.035,9,28),mats.rubber);steeringWheel.position.set(.56,2.13,2.42);root.add(steeringWheel);
  box(root,'steering column',[.08,.08,.28],[.56,2.02,2.34],mats.metal).rotation.x=.45;
  for(const x of [-.57,.57]){
    box(root,'crew seat cushion',[.62,.17,.62],[x,1.36,1.32],mats.seat);
    box(root,'crew seat back',[.62,.72,.2],[x,1.79,1.03],mats.seat);
    box(root,'crew seat headrest',[.34,.2,.17],[x,2.24,1.05],mats.seat);
    box(root,'seat reflective release tab',[.08,.12,.08],[x+.23,1.42,1.28],mats.yellow,false,false);
  }
  box(root,'rear crew bench',[1.48,.2,.5],[0,1.35,.28],mats.seat);
  box(root,'rear crew bench back',[1.48,.56,.18],[0,1.72,.05],mats.seat);
  // Two articulated-looking wipers rest at the foot of the panoramic glass.
  for(const side of [-1,1]){const blade=box(root,'windscreen wiper arm',[.72,.035,.035],[side*.49,2.25,3.012],mats.metal);blade.rotation.z=side*.16;}
  for(const side of [-1,1]){
    box(root,'crew cab side window',[.055,.72,1.12],[side*1.265,2.62,1.78],mats.glass);
    box(root,'cab rear quarter glass',[.055,.64,.42],[side*1.265,2.62,.92],mats.glass);
    box(root,'cab door panel',[.06,.92,.78],[side*1.29,1.57,1.74],mats.white);
    box(root,'cab door red lower',[.07,.28,.8],[side*1.31,1.14,1.74],mats.red);
    box(root,'door handle',[.055,.055,.18],[side*1.35,1.72,1.85],mats.metal);
    box(root,'side mirror arm',[.08,.08,.54],[side*1.46,2.37,2.35],mats.metal);
    box(root,'side mirror',[.16,.42,.3],[side*1.5,2.43,2.58],mat('#242d2f'));
    box(root,'mirror glass',[.025,.3,.2],[side*1.59,2.43,2.6],mats.glass);
    for(let i=0;i<4;i++)box(root,'amber side marker',[.08,.12,.18],[side*1.39,1.04,-2.55+i*1.22],new THREE.MeshStandardMaterial({color:'#ffb53d',emissive:'#ff8517',emissiveIntensity:.65}),false,false);
  }
  box(root,'rear equipment pod chassis',[2.55,1.98,4.18],[0,1.73,-.91],mats.red);
  box(root,'equipment roof',[2.7,.19,4.36],[0,2.82,-.91],mats.white);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const z= .34-i*1.25, y=1.83-(i===2?.18:0), height=i===2?1.18:1.32;
      box(root,`roller-shutter frame ${i+1}`,[.065,height,1.13],[side*1.31,y,z],mats.white);
      box(root,`roller-shutter door ${i+1}`,[.075,height-.12,1.0],[side*1.355,y,z],mat('#bdc1b8',.59));
      for(let slat=0;slat<6;slat++)box(root,'roller shutter louvre',[.025,.035,.97],[side*1.401,y-height*.39+slat*.19,z],mats.metal,false,false);
      box(root,'locker latch',[.04,.28,.045],[side*1.43,y,z+.42],mat('#454a48'));
      box(root,'locker handle',[.045,.16,.11],[side*1.44,y+.12,z+.42],mats.yellow);
    }
    box(root,'lower reflective yellow stripe',[.07,.16,4.0],[side*1.4,.91,-.9],mats.yellow);
    for(let i=0;i<3;i++)box(root,'equipment step',[.25,.12,.68],[side*1.37,.48,-2.36+i*.75],mats.metal);
    const decal=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.35),logoMat);decal.position.set(side*1.435,2.53,-.75);decal.rotation.y=side*Math.PI/2;root.add(decal);
    const badge=new THREE.Mesh(new THREE.PlaneGeometry(.94,.28),modelLabelMat);badge.position.set(side*1.435,1.25,.14);badge.rotation.y=side*Math.PI/2;root.add(badge);
  }
  // Rear hose reel and roll-up shutter.
  box(root,'rear pump panel',[2.18,1.62,.12],[0,1.69,-3.04],mats.redDark);
  for(let i=0;i<8;i++)box(root,'rear shutter slat',[2.0,.07,.07],[0,1.02+i*.18,-3.12],mats.metal);
  for(const x of [-.65,.65]){
    cylinder(root,'hose reel rim',.62,.62,.12,[x,1.77,-3.22],mats.metal,28,[Math.PI/2,0,0]);
    cylinder(root,'hose reel core',.47,.47,.14,[x,1.77,-3.31],mat('#d7d6ca'),24,[Math.PI/2,0,0]);
    cylinder(root,'hose reel hub',.12,.12,.2,[x,1.77,-3.41],mats.red,16,[Math.PI/2,0,0]);
  }
  // Front-mounted rescue winch and its fairlead, a signature HLF technical-rescue feature.
  cylinder(root,'electric rescue winch drum',.16,.16,.62,[0,.64,3.79],mats.metal,20,[0,0,Math.PI/2]);
  cylinder(root,'winch cable spool',.105,.105,.48,[0,.64,3.81],mat('#343c3d'),18,[0,0,Math.PI/2]);
  box(root,'winch fairlead',[.86,.12,.12],[0,.58,3.88],mats.metal);
  for(const side of [-1,1])cylinder(root,'winch roller',.06,.06,.12,[side*.34,.58,3.9],mat('#b9beb7'),12,[Math.PI/2,0,0]);
  // Roof rails, ladder, monitor and blue/red emergency lightbar.
  for(const side of [-1,1])box(root,'roof ladder rail',[.075,.11,3.4],[side*.42,3.15,-.88],mats.metal);
  for(let i=0;i<12;i++)box(root,'roof ladder rung',[1.0,.07,.075],[-0.0,3.14,-2.48+i*.29],mats.white);
  cylinder(root,'roof water monitor',.17,.23,.35,[0,3.08,.62],mats.metal,12);
  const monitor=box(root,'monitor nozzle',[.22,.18,.68],[0,3.26,.98],mats.metal);monitor.rotation.x=-.25;
  box(root,'lightbar plinth',[1.65,.12,.34],[0,3.34,2.1],mat('#252b2d'));
  for(const side of [-1,1]){
    const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.28,16),side<0?mats.blue:mats.beaconRed);beacon.position.set(side*.48,3.55,2.1);beacon.name='emergency beacon';beacon.userData.beacon=true;root.add(beacon);
    const led=box(root,'grille headlamp',[.43,.2,.08],[side*.72,1.28,3.39],new THREE.MeshStandardMaterial({color:'#fff4d4',emissive:'#ffe4a0',emissiveIntensity:1.3}));
    box(root,'front grille slat',[.7,.08,.06],[side*0,1.62,3.45],mats.metal);
    box(root,'lower fog lamp',[.24,.15,.07],[side*1.03,.96,3.48],new THREE.MeshStandardMaterial({color:'#fff1d2',emissive:'#ffe0a2',emissiveIntensity:.9}));
  }
  box(root,'front grille',[1.05,.48,.07],[0,1.78,3.42],mat('#252b2c'));
  for(let i=0;i<7;i++)box(root,'grille vertical rib',[.045,.39,.025],[-.42+i*.14,1.78,3.47],mats.metal,false,false);
  box(root,'front nameplate surround',[.72,.22,.04],[0,2.27,3.0],mat('#f3eee1'));
  box(root,'front nameplate red inset',[.58,.12,.025],[0,2.27,3.03],mats.red);
  // Folded roof light mast with twin work lamps; keeps the 3.3 m body-height silhouette.
  box(root,'folded light mast base',[.34,.11,.82],[.86,2.98,-1.7],mats.metal);
  box(root,'folded telescopic light mast',[.16,.12,.72],[.86,3.08,-1.7],mat('#626b69'));
  for(const side of [-1,1]){
    box(root,'roof worklight housing',[.28,.2,.16],[.86+side*.22,3.15,-1.7],mat('#303839'));
    box(root,'roof worklight lens',[.21,.12,.035],[.86+side*.22,3.15,-1.605],new THREE.MeshStandardMaterial({color:'#fff2d6',emissive:'#ffe4a8',emissiveIntensity:1.1}));
  }
  const tyreMat=mats.rubber,hubMat=mat('#aeb5af',.33,{metalness:.65}),wheels=[];
  for(const x of [-1.25,1.25])for(const z of [-2.4,-1.25,2.45]){
    const wheel=new THREE.Group();wheel.name=z>0?'steerable front wheel assembly':'rear wheel assembly';wheel.position.set(x,.56,z);root.add(wheel);wheels.push(wheel);
    cylinder(wheel,'heavy-duty tyre',.456,.456,.305,[0,0,0],tyreMat,32,[0,0,Math.PI/2]);
    cylinder(wheel,'alloy wheel hub',.265,.265,.33,[Math.sign(x)*.012,0,0],hubMat,28,[0,0,Math.PI/2]);
    cylinder(wheel,'hub centre',.10,.10,.35,[Math.sign(x)*.02,0,0],mats.metal,20,[0,0,Math.PI/2]);
    for(let lug=0;lug<10;lug++){const a=lug*Math.PI/5;cylinder(wheel,'wheel lug',.024,.024,.03,[Math.sign(x)*.2,Math.cos(a)*.18,Math.sin(a)*.18],mats.white,8,[0,0,Math.PI/2]);}
  }
  root.userData.wheels=wheels;
  // Alternating rear chevrons.
  for(let i=0;i<8;i++){const c=new THREE.Mesh(new THREE.BoxGeometry(.27,.58,.035),i%2?mats.white:mats.red);c.position.set(-.98+i*.28,.73,-3.26);c.rotation.z=.55;root.add(c)}
  root.userData.beacons=root.children.filter(c=>c.userData.beacon);
  return root;
}

function makeUtilityVehicle(type){
  if(type==='HLF 20')return makeHLF20();
  const g=new THREE.Group();g.name=`${type} utility vehicle`;
  const body=type==='KdoW'?mats.white:mats.red;
  box(g,'chassis',[2.0,.7,6.1],[0,1.0,0],mat('#24292a'));
  box(g,'service body',[2.35,1.75,3.7],[0,2.0,-.8],type==='TLF 3000'?mat('#d51e23'):body);
  box(g,'cab',[2.28,1.85,2.25],[0,2.0,2.25],mats.red);
  box(g,'windscreen',[1.94,.83,.05],[0,2.55,3.4],mats.glass);
  for(const x of [-1,1]){
    box(g,'side windows',[.04,.78,1.0],[x*1.16,2.55,2.35],mats.glass);
    for(const z of [-2.1,2.2])cylinder(g,'wheel',.47,.47,.32,[x*1.1,.55,z],mats.rubber,18,[0,0,Math.PI/2]);
  }
  if(type==='TLF 3000'){
    const tank=cylinder(g,'3000 litre water tank',1.0,1.0,3.8,[0,2.2,-.8],mat('#e9e5d7'),28,[Math.PI/2,0,0]);
    cylinder(g,'tank red band',1.02,1.02,.22,[0,2.2,-.95],mats.red,24,[Math.PI/2,0,0]);
  }
  if(type==='DLK 23-12'){
    const boom=box(g,'turntable ladder boom',[.42,.4,6.2],[0,3.5,-.4],mats.metal);boom.rotation.x=-.12;
    for(let i=0;i<12;i++)box(g,'ladder rung',[.85,.06,.06],[0,3.76,-3.2+i*.5],mats.white);
  }
  if(type==='ELW 1')box(g,'command roof rack',[2.0,.25,2.5],[0,3.2,-.6],mats.metal);
  for(let i=0;i<2;i++)box(g,'reflective stripe',[2.38,.14,.08],[0,1.45-i*.35,-.8],mats.yellow);
  return g;
}
let vehicle=makeUtilityVehicle('HLF 20');scene.add(vehicle);
vehicle.position.set(WX(-8),heightAt(WX(-8),WZ(230)),WZ(230));
let vehicleType='HLF 20';
const vehicleLight=new THREE.PointLight('#ff8c30',0,14,2);scene.add(vehicleLight);

function makePlayer(){
  const g=new THREE.Group();g.name='Einsatzleiter player';
  const jacket=mat('#d88b22'), reflective=mat('#f6d747'), trousers=mat('#263438'), helmet=mat('#f1c52c');
  box(g,'turnout trousers',[.48,.76,.35],[0,.62,0],trousers);
  box(g,'turnout jacket',[.73,.92,.45],[0,1.42,0],jacket);
  box(g,'jacket reflective band',[.75,.12,.47],[0,1.18,0],reflective);
  cylinder(g,'neck',.12,.13,.18,[0,1.94,0],mat('#b58c69'));
  const head=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),mat('#c7a17e'));head.position.set(0,2.22,0);g.add(head);
  cylinder(g,'fire helmet',.29,.34,.18,[0,2.4,0],helmet,16);
  box(g,'helmet visor',[.46,.06,.18],[0,2.34,.16],mat('#252d30'));
  for(const side of [-1,1]){
    const arm=box(g,'jacket sleeve',[.22,.74,.24],[side*.47,1.45,0],jacket);arm.rotation.z=side*.16;
    box(g,'sleeve reflective strip',[.23,.12,.25],[side*.49,1.27,0],reflective);
    box(g,'boot',[.24,.23,.39],[side*.16,.12,.06],mat('#171c1e'));
  }
  return g;
}
const player=makePlayer();scene.add(player);

const fireGroup=new THREE.Group();scene.add(fireGroup);
const flames=[];
for(let i=0;i<8;i++){
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.45+(i%3)*.12,1.45+(i%4)*.38,9),new THREE.MeshStandardMaterial({color:i%2?'#ff6022':'#ffb52e',emissive:i%2?'#fa3e0a':'#ff7b12',emissiveIntensity:2,transparent:true,opacity:.92}));
  flame.position.set(Math.sin(i*2.7)*.8,.78,Math.cos(i*2.7)*.65);flame.castShadow=false;fireGroup.add(flame);flames.push(flame);
}
const smokeMat=new THREE.MeshStandardMaterial({color:'#4c514d',transparent:true,opacity:.35,roughness:1});
const smoke=[];for(let i=0;i<6;i++){const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(.65+i*.12,1),smokeMat);puff.position.set(Math.sin(i*3)*.6,2.2+i*.48,Math.cos(i*2)*.5);fireGroup.add(puff);smoke.push(puff)}
const fireLight=new THREE.PointLight('#ff6d22',0,16,2);fireGroup.add(fireLight);fireGroup.visible=false;

function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
let frame=0,previousType='HLF 20',lastFrameTime=performance.now();
function update(){
  const nowMs=performance.now(),dt=Math.min(.1,(nowMs-lastFrameTime)/1000),now=nowMs/1000;lastFrameTime=nowMs;const st=getState();frame++;
  if(st.selectedVehicle&&st.selectedVehicle!==vehicleType){scene.remove(vehicle);vehicle=makeUtilityVehicle(st.selectedVehicle);scene.add(vehicle);vehicleType=st.selectedVehicle;}
  const px=WX(st.x??-26),pz=WZ(st.y??230),yaw=st.angle??0,vehicleYaw=st.vehicleAngle??yaw;
  const vehicleX=WX(st.mode==='drive'?st.x:(st.vehicleX??-8)),vehicleZ=WZ(st.mode==='drive'?st.y:(st.vehicleY??230));
  vehicle.position.set(vehicleX,heightAt(vehicleX,vehicleZ),vehicleZ);vehicle.rotation.y=vehicleYaw;
  for(const wheel of vehicle.userData.wheels||[]){wheel.rotation.x+=(st.speed||0)*3.1*S/.456*dt;wheel.rotation.y=wheel.position.z>2?(st.steering||0)*.42:0;}
  player.visible=st.mode!=='drive';player.position.set(px,heightAt(px,pz),pz);
  player.rotation.y=yaw;
  const zoom=clamp(st.zoom??1,.65,2.1),dx=Math.sin(yaw),dz=Math.cos(yaw),distance=(st.mode==='drive'?17.5:16.0)/zoom;
  const target=new THREE.Vector3(px+dx*1.2,1.25+heightAt(px,pz),pz+dz*1.4);
  // A shallow three-quarter chase angle keeps the cab, lockers and ladder readable.
  const cameraSide=st.mode==='drive'?1:0;
  camera.position.set(px-dx*distance+Math.cos(yaw)*4.2*cameraSide/zoom,(st.mode==='drive'?5.4:5.0+heightAt(px,pz))/Math.sqrt(zoom),pz-dz*distance+Math.sin(yaw)*4.2*cameraSide/zoom);
  camera.lookAt(target);
  if(st.incident){const fx=WX(st.incident.x),fz=WZ(st.incident.y);fireGroup.visible=true;fireGroup.position.set(fx,heightAt(fx,fz),fz);const intensity=clamp(st.fire??.5,0,1);fireLight.intensity=intensity*(3.5+Math.sin(now*13)*.9);for(let i=0;i<flames.length;i++){flames[i].scale.setScalar(.52+intensity*.78+.12*Math.sin(now*6+i));flames[i].rotation.y=now*.8+i;}for(let i=0;i<smoke.length;i++){smoke[i].position.y=2.1+i*.7+((now*.72+i)%2.4);smoke[i].scale.setScalar(.75+((now+i)%2)*.45);}}else fireGroup.visible=false;
  for(const b of scene.children)if(b.userData.beacons)b.userData.beacons.forEach((v,i)=>{const lit=st.siren&&Math.sin(now*13+i*Math.PI)>.1;v.material.emissiveIntensity=lit?3:.28;});
  const night=st.time>19||st.time<6;sun.intensity=night?.48:st.time>17||st.time<7?2.1:3.2;hemi.intensity=night?.52:1.65;
  scene.background.set(night?'#263b58':st.weather==='小雨'?'#9aa9aa':'#a9c5d0');scene.fog.color.copy(scene.background);scene.fog.density=st.weather==='小雨'?.003:.0015;
  renderer.render(scene,camera);
  if(frame===1){window.FS26_3D_ACTIVE=true;canvas.dataset.ready='true';}
  requestAnimationFrame(update);
}
window.FS26_3D_ACTIVE=true;
window.__FS26_3D__={
  renderer,scene,camera,canvas,
  snapshot(){let vehicleMeshes=0;vehicle.traverse(object=>{if(object.isMesh)vehicleMeshes++});return {ready:canvas.dataset.ready==='true',webgl:renderer.getContext().getParameter(renderer.getContext().VERSION),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,vehicleType,vehicleMeshes,vehicleSpecs:vehicle.userData.specs??null,frontWheelSteer:vehicle.userData.wheels?.find(wheel=>wheel.position.z>2)?.rotation.y??0,buildings:homeData.length+3,playerVisible:player.visible,playerPosition:player.position.toArray(),vehiclePosition:vehicle.position.toArray(),wheelRotation:vehicle.userData.wheels?.[0]?.rotation.x??0,cameraPosition:camera.position.toArray(),frame};}
};
requestAnimationFrame(update);
