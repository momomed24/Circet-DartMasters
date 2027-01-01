// Ciel et éclairage par image, soleil avec ombres, lumière volumétrique, particules GPU.
import * as THREE from 'three';

export const SOLEIL = new THREE.Vector3(.55, .5, .35).normalize();

export function creerCiel(renderer, scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { soleil: { value: SOLEIL } },
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 soleil; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float b(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
      void main(){
        vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(vec3(.62,.72,.85), vec3(.08,.28,.65), pow(y,.55));
        if(v.y<0.) c=mix(c, vec3(.18,.2,.16), min(-v.y*6.,1.));
        vec2 p=v.xz/(y+.18)*2.2;
        float n=b(p)*.55+b(p*2.3)*.3+b(p*5.1)*.15;
        c=mix(c, vec3(1.,.96,.92), smoothstep(.52,.8,n)*smoothstep(.02,.25,v.y));
        float s=max(dot(v,soleil),0.);
        c+=vec3(1.,.75,.45)*(pow(s,900.)*18.+pow(s,24.)*.35);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  ciel.frustumCulled = false;
  scene.add(ciel);
  // Éclairage par image (IBL) : le ciel est pré-filtré et éclaire tous les matériaux
  const pmrem = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(new THREE.Mesh(ciel.geometry, mat));
  scene.environment = pmrem.fromScene(s, 0, 1, 2000).texture;
  scene.environmentIntensity = .65;
  pmrem.dispose();
  scene.fog = new THREE.Fog(0x9fb6d6, 160, 680);
  return ciel;
}

export function creerSoleil(scene, q) {
  const s = new THREE.DirectionalLight(0xffe2b8, 2.8);
  s.castShadow = true;
  s.shadow.mapSize.setScalar(q.ombres);
  const c = s.shadow.camera;
  c.left = c.bottom = -45; c.right = c.top = 45; c.near = 1; c.far = 220;
  s.shadow.bias = -.0004; s.shadow.normalBias = .05;
  scene.add(s, s.target, new THREE.HemisphereLight(0xbcd8ff, 0x4d5b35, .35));
  return s;
}

// Lumière volumétrique : nappes additives alignées sur le soleil, animées et atténuées
export function creerRayons(scene, nombre, temps) {
  const groupe = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { temps },
    vertexShader: `varying vec2 u; varying vec3 m; void main(){ u=uv;
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); m=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float temps; varying vec2 u; varying vec3 m; void main(){
      float bord=pow(sin(u.x*3.14159),3.)*sin(u.y*3.14159);
      float n=.65+.35*sin(u.x*17.+temps*.4+m.x*.15);
      float proche=smoothstep(3.,22.,length(cameraPosition-m));
      gl_FragColor=vec4(vec3(1.,.82,.55)*bord*n*proche*.085,1.);
    }`
  });
  const rayons = new THREE.InstancedMesh(new THREE.PlaneGeometry(4, 34), mat, nombre);
  const d = new THREE.Object3D(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), SOLEIL);
  for (let i = 0; i < nombre; i++) {
    d.position.set((Math.random() - .5) * 60, 9 + Math.random() * 4, (Math.random() - .5) * 60);
    d.quaternion.setFromAxisAngle(SOLEIL, Math.random() * 3.14).multiply(q);
    d.scale.set(.4 + Math.random(), 1, 1);
    d.updateMatrix();
    rayons.setMatrixAt(i, d.matrix);
  }
  rayons.frustumCulled = false;
  groupe.add(rayons);
  scene.add(groupe);
  return groupe;
}

// Particules GPU : la trajectoire est calculée entièrement dans le vertex shader
export class Particules {
  constructor(scene, max, temps) {
    this.max = max; this.i = 0; this.temps = temps;
    const g = new THREE.BufferGeometry();
    const attr = (nom, n) => {
      const a = new THREE.BufferAttribute(new Float32Array(max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(nom, a);
      return a;
    };
    this.p = attr('position', 3); this.v = attr('vitesse', 3); this.c = attr('teinte', 3); this.d = attr('donnees', 4);
    g.drawRange.count = max;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { temps },
      vertexShader: `attribute vec3 vitesse, teinte; attribute vec4 donnees; uniform float temps; varying vec4 c;
        void main(){
          float age=temps-donnees.x, k=age/max(donnees.y,.001);
          if(k<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
          vec3 p=position+vitesse*age; p.y-=.5*donnees.w*age*age;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=min(donnees.z*(1.-k*.6)*300./-mv.z, 90.);
          c=vec4(teinte,1.-k);
        }`,
      fragmentShader: `varying vec4 c; void main(){
        float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
        gl_FragColor=vec4(c.rgb*(1.-d*d)*c.a,1.); }`
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.sale = false;
    scene.add(this.points);
  }

  emettre(pos, couleur, n = 10, { vitesse = 4, vie = .6, taille = .18, gravite = 9, dir = null } = {}) {
    const c = new THREE.Color(couleur);
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.max;
      const r = () => (Math.random() - .5) * 2 * vitesse;
      this.p.setXYZ(i, pos.x, pos.y, pos.z);
      this.v.setXYZ(i, r() + (dir ? dir.x : 0), r() + (dir ? dir.y : 0), r() + (dir ? dir.z : 0));
      this.c.setXYZ(i, c.r, c.g, c.b);
      this.d.setXYZW(i, this.temps.value, vie * (.6 + Math.random() * .6), taille, gravite);
    }
    this.sale = true;
  }

  // envoi groupé au GPU, une fois par image
  maj() {
    if (!this.sale) return;
    this.p.needsUpdate = this.v.needsUpdate = this.c.needsUpdate = this.d.needsUpdate = true;
    this.sale = false;
  }
}

// Mur de tempête émissif
export function creerTempete(temps) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { temps },
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float temps; varying vec2 u; void main(){
      float n=sin(u.x*220.+temps*2.+sin(u.y*18.-temps*3.)*3.)*.5+.5;
      float a=(.14+n*.16)*(1.-smoothstep(.2,1.,u.y));
      gl_FragColor=vec4(mix(vec3(.35,.1,.75),vec3(.85,.45,1.),n*n),a); }`
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 40, 64, 1, true), mat);
  m.position.y = 14;
  return m;
}
