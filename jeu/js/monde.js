// Île, végétation, bâtiments, eau réfléchissante et collisions.
import * as THREE from 'three';
import { Reflector } from '../vendor/Reflector.js';
import { alea, bruit } from './textures.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { Grille } from './grille.js';

export const TAILLE = 640, DEMI = TAILLE / 2;
export const SITES = [
  [0, 0, 'Bourg-Central'], [-140, -110, 'Les Cabanes'], [150, -80, 'Port-Ambre'], [110, 140, 'Les Ruines'],
  [-130, 130, 'Pinède'], [20, -180, 'Fort-Nord'], [-200, 10, 'La Ferme'], [200, 50, 'Cap-Corail'], [-10, 180, 'Les Dunes']
];
const ROUTES = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [5, 2], [2, 7], [7, 3], [3, 8], [8, 4], [4, 6], [6, 1]];

function hauteurBrute(x, z) {
  const d = Math.hypot(x, z) / DEMI;
  const montagne = Math.pow(Math.max(0, bruit(x * .0085 + 3, z * .0085 + 11) - .5) * 2, 2) * 30;
  const relief = bruit(x * .018 + 31, z * .018 + 7) * 13 + bruit(x * .06, z * .06) * 3 + montagne;
  return relief - 4 - Math.pow(Math.max(0, d - .62) * 2.6, 2) * 11;
}
const PLATS = SITES.map(([x, z]) => [x, z, THREE.MathUtils.clamp(hauteurBrute(x, z), 1.6, 9)]);
export function hauteurTerrain(x, z) {
  let h = hauteurBrute(x, z);
  for (const [px, pz, ph] of PLATS) {
    if (Math.abs(x - px) > 34 || Math.abs(z - pz) > 34) continue;
    const k = THREE.MathUtils.smoothstep(Math.hypot(x - px, z - pz), 16, 34);
    h = ph + (h - ph) * k;
  }
  return h;
}
function distanceRoute(x, z) {
  let m = 1e9;
  for (const [i, j] of ROUTES) {
    const [ax, az] = SITES[i], [bx, bz] = SITES[j], dx = bx - ax, dz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m;
}

export class Monde {
  constructor(scene, tex, q) {
    this.scene = scene; this.tex = tex;
    this.grilleBoites = new Grille();     // boîtes alignées sur les axes
    this.grilleCylindres = new Grille();  // arbres et rochers
    this.rampes = [];
    this.coffres = [];
    this.lots = new Map();                // géométries fixes à fusionner
    this.herbes = [];
    this.sites = SITES;
    const mat = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, ...extra });
    this.mats = {
      bois: mat(tex.bois), pierre: mat(tex.pierre), brique: mat(tex.brique),
      toit: mat(tex.brique, { color: 0x8a6a62, side: THREE.DoubleSide }),
      cadre: new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: .6 }),
      fenetre: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc46b, emissiveIntensity: 2.2, roughness: .2 })
    };
    this.terrain(mat, q);
    this.eau(q);
    this.batiments(alea(5));
    this.vegetation(alea(9), q);
    this.vehicules(alea(3));
    this.routes();
    this.finaliser();
  }

  ajouterBoite(b) { this.grilleBoites.ajouter(b, b.min.x, b.max.x, b.min.z, b.max.z); }
  retirerBoite(b) { this.grilleBoites.retirer(b); }

  // géométrie fixe : rangée par secteur et par matière, puis fusionnée
  poserFixe(geo, mat, x, z, ombre = true) {
    const cle = [Math.floor(x / 80), Math.floor(z / 80), mat.uuid, ombre].join();
    if (!this.lots.has(cle)) this.lots.set(cle, { mat, ombre, geos: [] });
    this.lots.get(cle).geos.push(geo.index ? geo.toNonIndexed() : geo);
  }
  finaliser() {
    for (const { mat, ombre, geos } of this.lots.values()) {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = ombre; m.receiveShadow = true;
      this.scene.add(m);
    }
    this.lots.clear();
  }

  routes() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x5b5a57, map: this.tex.sol.map, normalMap: this.tex.sol.normalMap, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [i, j] of ROUTES) {
      const [ax, az] = SITES[i], [bx, bz] = SITES[j], long = Math.hypot(bx - ax, bz - az), n = Math.ceil(long / 2.5);
      const px = -(bz - az) / long * 2.4, pz = (bx - ax) / long * 2.4;
      const pos = [], uv = [], ind = [];
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        for (const c of [-1, 0, 1]) {
          const u = x + px * c, v = z + pz * c;
          pos.push(u, Math.max(hauteurTerrain(u, v), .25) + .22, v);
          uv.push(c * .6, k * .4);
        }
        if (k < n) for (const c of [0, 1]) { const a = k * 3 + c; ind.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ind);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  terrain(mat, q) {
    const n = q.terrain, g = new THREE.PlaneGeometry(TAILLE * 1.2, TAILLE * 1.2, n, n).rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const teinte2 = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = hauteurTerrain(x, z);
      p.setY(i, h);
      uv.setXY(i, x / 6, z / 6);
    }
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = p.getY(i), tache = bruit(x * .045, z * .045), grain = bruit(x * .31, z * .31);
      c.setHex(0x4f7f33).lerp(teinte2.setHex(0x93994a), tache);
      c.lerp(teinte2.setHex(0x7a6441), THREE.MathUtils.smoothstep(bruit(x * .02 + 9, z * .02), .62, .8));
      c.lerp(teinte2.setHex(0x77726a), Math.max(THREE.MathUtils.smoothstep(1 - nor.getY(i), .14, .32), THREE.MathUtils.smoothstep(h, 20, 27)));
      c.lerp(teinte2.setHex(0xf2f5f8), THREE.MathUtils.smoothstep(h + tache * 6, 29, 34));
      c.lerp(teinte2.setHex(0xd9c48e), 1 - THREE.MathUtils.smoothstep(h, .6, 1.5));
      if (distanceRoute(x, z) < 5) c.lerp(teinte2.setHex(0x8a7556), .55);
      c.multiplyScalar(.88 + grain * .24).toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const sol = new THREE.Mesh(g, mat(this.tex.sol, { vertexColors: true }));
    sol.receiveShadow = true;
    this.scene.add(sol);
  }

  // Réflexion planaire : la scène est re-rendue en miroir puis déformée par des vaguelettes
  eau(q) {
    const geo = new THREE.PlaneGeometry(3600, 3600);
    this.temps = { value: 0 };

    if (!q.reflet) {
      const n = this.tex.eau.normalMap; n.repeat.set(230, 230);
      this.mer = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x1d6f8f, roughness: .12, metalness: .1, clearcoat: 1, normalMap: n }));
    } else {
      this.mer = new Reflector(geo, {
        textureWidth: q.reflet, textureHeight: q.reflet,
        shader: {
          name: 'Eau',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, temps: { value: 0 }, vagues: { value: null } },
          vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vMonde;
            void main(){ vUv = textureMatrix*vec4(position,1.); vMonde=(modelMatrix*vec4(position,1.)).xyz;
              gl_Position = projectionMatrix*viewMatrix*vec4(vMonde,1.); }`,
          fragmentShader: `uniform sampler2D tDiffuse, vagues; uniform vec3 color; uniform float temps; varying vec4 vUv; varying vec3 vMonde;
            void main(){
              vec2 p = vMonde.xz*.045;
              vec3 n = texture2D(vagues, p+temps*.013).xyz + texture2D(vagues, p*1.7-temps*.019).xyz - 1.;
              vec4 uv = vUv; uv.xy += n.xy*.035*uv.w;
              vec3 reflet = texture2DProj(tDiffuse, uv).rgb;
              vec3 vue = normalize(cameraPosition-vMonde);
              float fresnel = .15 + .85*pow(1.-max(vue.y,0.),3.);
              vec3 c = mix(color, reflet, fresnel);
              c += vec3(1.,.85,.6)*pow(max(dot(reflect(-vue, normalize(vec3(n.x,3.,n.y))), normalize(vec3(.55,.5,.35))),0.),90.);
              float dist = length(cameraPosition-vMonde);
              c = mix(c, vec3(.55,.68,.82), smoothstep(220.,800.,dist));
              gl_FragColor = vec4(c,1.);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`
        }
      });
      const u = this.mer.material.uniforms;
      u.color.value = new THREE.Color(0x12556e);
      u.vagues.value = this.tex.eau.normalMap;
      u.temps = this.temps;
    }
    this.mer.rotation.x = -Math.PI / 2;
    this.mer.position.y = 0;
    this.scene.add(this.mer);
  }

  bloc(x, y, z, l, h, p, mat, solide = true) {
    const g = new THREE.BoxGeometry(l, h, p), uv = g.attributes.uv;
    const tailles = [[p, h], [p, h], [l, p], [l, p], [l, h], [l, h]];
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = tailles[i >> 2];
      uv.setXY(i, uv.getX(i) * a / 4, uv.getY(i) * b / 4);
    }
    g.translate(x, y, z);
    this.poserFixe(g, mat, x, z);
    let boite = null;
    if (solide) {
      boite = { min: { x: x - l / 2, y: y - h / 2, z: z - p / 2 }, max: { x: x + l / 2, y: y + h / 2, z: z + p / 2 } };
      this.ajouterBoite(boite);
    }
    return boite;
  }

  // toit à deux pans (décor), posé sur le plafond solide
  toit(x, y, z, l, p, haut) {
    const a = l / 2 + .6, b = p / 2 + .6;
    const pts = [[-a, 0, -b], [a, 0, -b], [0, haut, -b], [-a, 0, b], [a, 0, b], [0, haut, b]];
    const faces = [[0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 2, 1], [3, 4, 5]];
    const pos = [], uv = [];
    for (const f of faces) for (const i of f) {
      pos.push(x + pts[i][0], y + pts[i][1], z + pts[i][2]);
      uv.push((pts[i][2] + pts[i][0]) / 3, (pts[i][1] * 2 + Math.abs(pts[i][0])) / 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.poserFixe(g, this.mats.toit, x, z);
    for (const [k, h] of [[.62, .3], [.3, .65]])
      this.ajouterBoite({ min: { x: x - a * k, y: y, z: z - b }, max: { x: x + a * k, y: y + haut * h, z: z + b } });
  }

  maison(x, z, mur, r) {
    const y = hauteurTerrain(x, z), l = 9, p = 8, h = 3.6, e = .35, M = this.mats;
    this.bloc(x, y - .35, z, l, 1, p, M.bois);
    this.bloc(x - l / 2, y + h / 2, z, e, h, p, mur);
    this.bloc(x + l / 2, y + h / 2, z, e, h, p, mur);
    this.bloc(x, y + h / 2, z - p / 2, l, h, e, mur);
    this.bloc(x - 3, y + h / 2, z + p / 2, 3, h, e, mur);
    this.bloc(x + 3, y + h / 2, z + p / 2, 3, h, e, mur);
    this.bloc(x, y + h - .35, z + p / 2, 3, .7, e, mur);
    this.bloc(x, y + h + .1, z, l + .5, .2, p + .5, M.bois);
    this.toit(x, y + h + .2, z, l, p, 2.6);
    this.bloc(x - 2.6, y + h + 2, z - 1.5, .8, 2.2, .8, M.brique, false);
    // fenêtres avec encadrement, embrasure de porte, perron
    const fenetre = (fx, fz, lx, lz) => {
      this.bloc(fx, y + 2, fz, lx, 1.1, lz, M.fenetre, false);
      const large = Math.max(lx, lz) + .25, surX = lx > lz;
      for (const dy of [.62, -.62]) this.bloc(fx, y + 2 + dy, fz, surX ? large : lx + .06, .14, surX ? lz + .06 : large, M.cadre, false);
      this.bloc(fx, y + 2, fz, surX ? .08 : lx + .03, 1.1, surX ? lz + .03 : .08, M.cadre, false);
    };
    for (const c of [-1, 1]) {
      fenetre(x + c * l / 2, z, e + .06, 1.8);
      fenetre(x + c * 3, z + p / 2, 1.4, e + .06);
      this.bloc(x + c * 1.56, y + 1.45, z + p / 2, .14, 2.9, e + .1, M.cadre, false);
      for (const d of [-1, 1]) this.bloc(x + c * l / 2, y + h / 2, z + d * p / 2, .5, h, .5, M.cadre, false);
    }
    fenetre(x, z - p / 2, 2, e + .06);
    this.bloc(x, y - .3, z + p / 2 + .8, 3.2, .6, 1.6, M.pierre);
    this.coffre(x + (r() - .5) * 5, y + .15, z - 1.8);
  }

  coffre(x, y, z) {
    const g = new THREE.Group();
    const corps = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, .8), this.mats.bois);
    const bande = new THREE.Mesh(new THREE.BoxGeometry(1.25, .12, .85), new THREE.MeshStandardMaterial({ color: 0x332200, emissive: 0xffc21a, emissiveIntensity: 3 }));
    corps.position.y = .35; bande.position.y = .55;
    corps.castShadow = true;
    const rayon = new THREE.Mesh(
      new THREE.CylinderGeometry(.16, .55, 6, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    rayon.position.y = 3.4;
    g.add(corps, bande, rayon);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.coffres.push({ x, y, z, objet: g, ouvert: false });
  }

  batiments(r) {
    const murs = [this.mats.brique, this.mats.bois, this.mats.pierre];
    SITES.forEach(([sx, sz, nom], i) => {
      if (nom === 'Les Ruines' || nom === 'Fort-Nord') {
        for (let k = 0; k < 20; k++) {
          const x = sx + (r() - .5) * 30, z = sz + (r() - .5) * 30, h = 1.5 + r() * 4.5;
          this.bloc(x, hauteurTerrain(x, z) + h / 2 - .3, z, r() > .5 ? 5 : .8, h, 1 + r() * .5, this.mats.pierre);
        }
        for (let k = 0; k < 5; k++) { const x = sx + (r() - .5) * 22, z = sz + (r() - .5) * 22; this.coffre(x, hauteurTerrain(x, z), z); }
        return;
      }
      const places = [[-10, -9], [10, -8], [-1, 11], [13, 10]];
      places.slice(0, i === 0 ? 4 : 3).forEach(([dx, dz], k) => this.maison(sx + dx, sz + dz, murs[(i + k) % 3], r));
    });
    for (let k = 0; k < 45; k++) {
      const x = (r() - .5) * 440, z = (r() - .5) * 440, y = hauteurTerrain(x, z);
      if (y > 1.2 && y < 20) this.coffre(x, y, z);
    }
  }

  vegetation(r, q) {
    const libre = (x, z) => {
      const h = hauteurTerrain(x, z);
      return h > 1.3 && h < 24 && distanceRoute(x, z) > 4 && SITES.every(([a, b]) => Math.hypot(x - a, z - b) > 22);
    };
    const places = (n) => {
      const res = [];
      for (let essais = 0; res.length < n && essais < n * 20; essais++) {
        const x = (r() - .5) * 540, z = (r() - .5) * 540;
        if (libre(x, z)) res.push([x, hauteurTerrain(x, z), z]);
      }
      return res;
    };
    // un InstancedMesh par secteur : seuls les secteurs visibles sont dessinés
    const secteurs = liste => {
      const m = new Map();
      for (const p of liste) {
        const cle = Math.floor(p[0] / 80) + ',' + Math.floor(p[2] / 80);
        if (!m.has(cle)) m.set(cle, []);
        m.get(cle).push(p);
      }
      return [...m.values()];
    };
    const d = new THREE.Object3D(), teinte = new THREE.Color();
    const inst = (geo, mat, n, ombre = true) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.castShadow = m.receiveShadow = ombre;
      this.scene.add(m);
      return m;
    };
    const poser = (m, i, x, y, z, s, ry = 0, rx = 0, sy = s) => {
      d.position.set(x, y, z); d.scale.set(s, sy, s); d.rotation.set(rx, ry, 0); d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    };
    const vide = new THREE.Matrix4().makeScale(0, 0, 0);
    const retirer = (meshes) => () => {
      for (const [m, debut, n] of meshes) {
        for (let k = 0; k < n; k++) m.setMatrixAt(debut + k, vide);
        m.instanceMatrix.needsUpdate = true;
      }
    };
    const solide = (x, y, z, rayon, haut, type, pv, fn) =>
      this.grilleCylindres.ajouter({ x, z, r: rayon, y0: y - 2, y1: y + haut, type, pv, retirer: fn }, x - rayon, x + rayon, z - rayon, z + rayon);

    const feuilles = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: this.tex.feuilles, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 });
    const ecorce = new THREE.MeshStandardMaterial({ map: this.tex.bois.map, normalMap: this.tex.bois.normalMap, color: 0x9a8573, roughness: .95 });
    const tronc = new THREE.CylinderGeometry(.24, .48, 5.4, 8).translate(0, 2.7, 0);
    const carte = new THREE.PlaneGeometry(3, 3);
    // sapin : étages de branches en cônes découpés par la carte de transparence
    const etages = [];
    for (let k = 0; k < 5; k++)
      etages.push(new THREE.ConeGeometry(2.5 - k * .42, 2.4, 11, 1, true).translate(0, 2.6 + k * 1.15, 0));
    const sapin = mergeGeometries(etages);
    const aiguilles = feuilles.clone();
    aiguilles.alphaTest = .25;
    aiguilles.alphaMap = this.tex.feuilles.clone();
    aiguilles.alphaMap.repeat.set(5, 1.6);
    aiguilles.alphaMap.needsUpdate = true;

    const tous = places(q.arbres);
    const estSapin = ([x, y, z]) => y > 12 || bruit(x * .012 + 50, z * .012) > .58;
    for (const lot of secteurs(tous.filter(p => !estSapin(p)))) {
      const N = 14, troncs = inst(tronc, ecorce, lot.length), feu = inst(carte, feuilles, lot.length * N);
      lot.forEach(([x, y, z], i) => {
        const s = .85 + r() * .7;
        poser(troncs, i, x, y - .2, z, s);
        teinte.setHSL(.24 + r() * .07, .45 + r() * .15, .24 + r() * .09);
        for (let k = 0; k < N; k++) {
          const a = r() * 7, ray = Math.sqrt(r()) * 2.2 * s, h = 4 + r() * 3.4;
          poser(feu, i * N + k, x + Math.cos(a) * ray, y + h * s, z + Math.sin(a) * ray, s * (.75 + r() * .4), r() * 7, (r() - .5) * 2.4);
          feu.setColorAt(i * N + k, teinte.clone().multiplyScalar(.75 + (h - 4) * .14));
        }
        solide(x, y, z, .45 * s, 6 * s, 'bois', 100, retirer([[troncs, i, 1], [feu, i * N, N]]));
      });
      troncs.computeBoundingSphere(); feu.computeBoundingSphere();
    }
    for (const lot of secteurs(tous.filter(estSapin))) {
      const troncs = inst(tronc, ecorce, lot.length), cimes = inst(sapin, aiguilles, lot.length);
      lot.forEach(([x, y, z], i) => {
        const s = .8 + r() * .8;
        poser(troncs, i, x, y - .2, z, s * .75, 0, 0, s);
        poser(cimes, i, x, y, z, s, r() * 7);
        cimes.setColorAt(i, teinte.setHSL(.3 + r() * .05, .35, .17 + r() * .07));
        solide(x, y, z, .4 * s, 7 * s, 'bois', 100, retirer([[troncs, i, 1], [cimes, i, 1]]));
      });
      troncs.computeBoundingSphere(); cimes.computeBoundingSphere();
    }

    // rochers aux formes irrégulières
    const caillou = new THREE.IcosahedronGeometry(1.3, 2), pc = caillou.attributes.position;
    for (let i = 0; i < pc.count; i++) {
      const k = .72 + bruit(pc.getX(i) * 2.3 + pc.getZ(i) * 1.7, pc.getY(i) * 2.3) * .6;
      pc.setXYZ(i, pc.getX(i) * k, pc.getY(i) * k * .8, pc.getZ(i) * k);
    }
    caillou.computeVertexNormals();
    for (const lot of secteurs(places(170))) {
      const roc = inst(caillou, this.mats.pierre, lot.length);
      lot.forEach(([x, y, z], i) => {
        const s = .6 + r() * 1.4;
        poser(roc, i, x, y + .2, z, s, r() * 7, r() * .5);
        solide(x, y, z, 1.05 * s, 1.2 * s, 'pierre', 150, retirer([[roc, i, 1]]));
      });
      roc.computeBoundingSphere();
    }

    const matHerbe = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: this.tex.herbe, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 });
    matHerbe.onBeforeCompile = s => {
      s.uniforms.temps = this.temps;
      s.vertexShader = 'uniform float temps;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.x += sin(temps*1.7+instanceMatrix[3].x*.3+instanceMatrix[3].z*.2)*.18*uv.y;');
    };
    const touffe = new THREE.PlaneGeometry(1.2, .85).translate(0, .38, 0);
    for (const lot of secteurs(places(q.herbe))) {
      const herbe = inst(touffe, matHerbe, lot.length, false);
      herbe.receiveShadow = true;
      lot.forEach(([x, y, z], i) => {
        poser(herbe, i, x, y, z, .6 + r() * .8, r() * 7);
        herbe.setColorAt(i, teinte.setHSL(.2 + r() * .08, .45, .33 + r() * .15));
      });
      herbe.computeBoundingSphere();
      this.herbes.push(herbe);
    }
  }

  // n'affiche l'herbe et les coffres qu'à proximité
  visibilite(p) {
    for (const h of this.herbes) h.visible = h.boundingSphere.center.distanceTo(p) - h.boundingSphere.radius < 70;
    for (const c of this.coffres) if (!c.ouvert) c.objet.visible = Math.hypot(c.x - p.x, c.z - p.z) < 170;
  }

  // Voitures abandonnées : peinture vernie (clearcoat)
  vehicules(r) {
    const verre = new THREE.MeshPhysicalMaterial({ color: 0x223344, metalness: .6, roughness: .05, clearcoat: 1 });
    const pneu = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .85 });
    const phare = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xfff0b0, emissiveIntensity: 2.5 });
    [0xd6232f, 0x1769d1, 0xf2b90f, 0x14a06a, 0x7b2fbe].forEach((couleur, i) => {
      const [sx, sz] = SITES[i], x = sx + 3 + r() * 2, z = sz - 1, y = hauteurTerrain(x, z);
      const vernis = new THREE.MeshPhysicalMaterial({ color: couleur, metalness: .55, roughness: .35, clearcoat: 1, clearcoatRoughness: .04 });
      this.bloc(x, y + .75, z, 2, .7, 4, vernis);
      this.bloc(x, y + 1.38, z - .3, 1.8, .6, 2, verre);
      this.bloc(x, y + 1.72, z - .3, 1.85, .1, 2.05, vernis, false);
      for (const a of [-1, 1]) {
        for (const b of [-1.35, 1.35]) {
          const roue = new THREE.CylinderGeometry(.42, .42, .3, 14).rotateZ(Math.PI / 2).translate(x + a, y + .42, z + b);
          this.poserFixe(roue, pneu, x, z);
        }
        this.bloc(x + a * .65, y + .82, z + 2.02, .35, .18, .06, phare, false);
      }
    });
  }

  // Hauteur du sol sous un point, en tenant compte des plateformes et rampes atteignables
  sol(x, z, y, marge = .6) {
    let h = hauteurTerrain(x, z);
    for (const b of this.grilleBoites.autour(x, z))
      if (x > b.min.x - .3 && x < b.max.x + .3 && z > b.min.z - .3 && z < b.max.z + .3 && b.max.y <= y + marge && b.max.y > h) h = b.max.y;
    for (const p of this.rampes) {
      const dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx) > 2 || Math.abs(dz) > 2) continue;
      const t = (dx * p.dx + dz * p.dz + 2) / 4, hr = p.y + t * 3.5;
      if (hr <= y + 1 && hr > h) h = hr;
    }
    return h;
  }

  // Repousse un personnage hors des obstacles
  collision(pos, rayon = .45) {
    for (const b of this.grilleBoites.autour(pos.x, pos.z)) {
      if (pos.y + 1.7 < b.min.y || pos.y + .55 > b.max.y) continue;
      const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x), cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
      let dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
      if (d >= rayon) continue;
      if (d > 1e-4) { pos.x = cx + dx / d * rayon; pos.z = cz + dz / d * rayon; }
      else {
        const sorties = [[b.min.x - rayon - pos.x, 0], [b.max.x + rayon - pos.x, 0], [0, b.min.z - rayon - pos.z], [0, b.max.z + rayon - pos.z]];
        [dx, dz] = sorties.reduce((a, c) => Math.abs(c[0] + c[1]) < Math.abs(a[0] + a[1]) ? c : a);
        pos.x += dx; pos.z += dz;
      }
    }
    for (const c of this.grilleCylindres.autour(pos.x, pos.z)) {
      const dx = pos.x - c.x, dz = pos.z - c.z, m = rayon + c.r;
      if (Math.abs(dx) > m || Math.abs(dz) > m || pos.y > c.y1) continue;
      const d = Math.hypot(dx, dz);
      if (d < m && d > 1e-4) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; }
    }
  }

  // Premier obstacle le long d'un rayon (direction normalisée)
  rayon(o, d, max) {
    let t = max, objet = null;
    for (const b of this.grilleBoites.leLong(o, d, max)) {
      let t0 = 0, t1 = t;
      for (const a of ['x', 'y', 'z']) {
        const inv = 1 / (d[a] || 1e-9);
        let u = (b.min[a] - o[a]) * inv, v = (b.max[a] - o[a]) * inv;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v);
        if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 > 0 && t0 < t) { t = t0; objet = b; }
    }
    const a = d.x * d.x + d.z * d.z || 1e-9;
    for (const c of this.grilleCylindres.leLong(o, d, max)) {
      const ox = o.x - c.x, oz = o.z - c.z, b = ox * d.x + oz * d.z, delta = b * b - a * (ox * ox + oz * oz - c.r * c.r);
      if (delta < 0) continue;
      const u = (-b - Math.sqrt(delta)) / a, y = o.y + d.y * u;
      if (u > 0 && u < t && y > c.y0 && y < c.y1) { t = u; objet = c; }
    }
    for (let u = 1; u < t; u += 1.5) {
      if (o.y + d.y * u < hauteurTerrain(o.x + d.x * u, o.z + d.z * u)) { t = u; objet = null; break; }
    }
    return { t, objet };
  }

  retirerCylindre(c) {
    c.retirer();
    this.grilleCylindres.retirer(c);
  }
}
