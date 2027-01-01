// Île, végétation, bâtiments, eau réfléchissante et collisions.
import * as THREE from 'three';
import { Reflector } from '../vendor/Reflector.js';
import { alea, bruit } from './textures.js';

export const TAILLE = 320, DEMI = TAILLE / 2;
const SITES = [
  [0, 0, 'Bourg-Central'], [-70, -55, 'Les Cabanes'], [75, -40, 'Port-Ambre'],
  [55, 70, 'Les Ruines'], [-65, 65, 'Pinède']
];

function hauteurBrute(x, z) {
  const d = Math.hypot(x, z) / DEMI;
  const relief = bruit(x * .018 + 31, z * .018 + 7) * 15 + bruit(x * .06, z * .06) * 3.5;
  return relief - 5 - Math.pow(Math.max(0, d - .55) * 2.4, 2) * 9;
}
const PLATS = SITES.map(([x, z]) => [x, z, Math.max(1.6, hauteurBrute(x, z))]);
export function hauteurTerrain(x, z) {
  let h = hauteurBrute(x, z);
  for (const [px, pz, ph] of PLATS) {
    const k = THREE.MathUtils.smoothstep(Math.hypot(x - px, z - pz), 14, 28);
    h = ph + (h - ph) * k;
  }
  return h;
}

export class Monde {
  constructor(scene, tex, q) {
    this.scene = scene; this.tex = tex;
    this.boites = [];    // {min,max,piece?} alignées sur les axes
    this.cylindres = []; // {x,z,r,y0,y1,type,pv,retirer}
    this.coffres = [];
    this.rampes = [];
    this.sites = SITES;
    const mat = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, ...extra });
    this.mats = {
      bois: mat(tex.bois), pierre: mat(tex.pierre), brique: mat(tex.brique),
      toit: mat(tex.bois, { color: 0x7d3b32 }),
      fenetre: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc46b, emissiveIntensity: 2.2, roughness: .2 })
    };
    this.terrain(mat, q);
    this.eau(q);
    this.batiments(alea(5));
    this.vegetation(alea(9), q);
    this.vehicules(alea(3));
  }

  terrain(mat, q) {
    const n = q.terrain, g = new THREE.PlaneGeometry(TAILLE * 1.2, TAILLE * 1.2, n, n).rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = hauteurTerrain(x, z);
      p.setY(i, h);
      uv.setXY(i, x / 7, z / 7);
      if (h < .9) c.setHex(0xe2cd93);
      else if (h > 11) c.setHex(0x8f897d);
      else c.setHex(0x5f9440).lerp(new THREE.Color(0x9aa64c), bruit(x * .08, z * .08));
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const sol = new THREE.Mesh(g, mat(this.tex.sol, { vertexColors: true }));
    sol.receiveShadow = true;
    this.scene.add(sol);
  }

  // Réflexion planaire : la scène est re-rendue en miroir puis déformée par des vaguelettes
  eau(q) {
    const geo = new THREE.PlaneGeometry(1400, 1400);
    this.temps = { value: 0 };

    if (!q.reflet) {
      const n = this.tex.eau.normalMap; n.repeat.set(90, 90);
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
              c = mix(c, vec3(.55,.68,.82), smoothstep(140.,420.,dist));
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
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    let boite = null;
    if (solide) {
      boite = { min: { x: x - l / 2, y: y - h / 2, z: z - p / 2 }, max: { x: x + l / 2, y: y + h / 2, z: z + p / 2 } };
      this.boites.push(boite);
    }
    return { mesh: m, boite };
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
    this.bloc(x, y + h + .15, z, l + .8, .3, p + .8, M.toit);
    for (const cx of [-l / 2, l / 2]) this.bloc(x + cx, y + 2, z, e + .06, 1.1, 1.8, M.fenetre, false);
    this.bloc(x, y + 2, z - p / 2, 2, 1.1, e + .06, M.fenetre, false);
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
    SITES.forEach(([sx, sz], i) => {
      if (i === 3) {
        for (let k = 0; k < 16; k++) {
          const x = sx + (r() - .5) * 26, z = sz + (r() - .5) * 26, h = 1.5 + r() * 4;
          this.bloc(x, hauteurTerrain(x, z) + h / 2 - .3, z, r() > .5 ? 5 : .8, h, 1 + r() * .5, this.mats.pierre);
        }
        for (let k = 0; k < 4; k++) { const x = sx + (r() - .5) * 20, z = sz + (r() - .5) * 20; this.coffre(x, hauteurTerrain(x, z), z); }
        return;
      }
      for (const [dx, dz] of [[-9, -8], [9, -7], [-1, 10]]) this.maison(sx + dx, sz + dz, murs[(i + dx + 9) % 3], r);
    });
    for (let k = 0; k < 18; k++) {
      const x = (r() - .5) * 200, z = (r() - .5) * 200, y = hauteurTerrain(x, z);
      if (y > 1.2) this.coffre(x, y, z);
    }
  }

  vegetation(r, q) {
    const libre = (x, z) => hauteurTerrain(x, z) > 1.3 && hauteurTerrain(x, z) < 11 && SITES.every(([a, b]) => Math.hypot(x - a, z - b) > 19);
    const places = (n) => {
      const res = [];
      for (let essais = 0; res.length < n && essais < n * 20; essais++) {
        const x = (r() - .5) * 260, z = (r() - .5) * 260;
        if (libre(x, z)) res.push([x, hauteurTerrain(x, z), z]);
      }
      return res;
    };
    const d = new THREE.Object3D();
    const inst = (geo, mat, n, ombre = true) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.castShadow = m.receiveShadow = ombre;
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    const poser = (m, i, x, y, z, s, ry = 0, rx = 0) => {
      d.position.set(x, y, z); d.scale.setScalar(s); d.rotation.set(rx, ry, 0); d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    };

    // Arbres : tronc PBR + cartes de feuillage découpées par alphaMap
    const arbres = places(q.arbres), parArbre = 9;
    const troncs = inst(new THREE.CylinderGeometry(.28, .45, 5, 7).translate(0, 2.5, 0), this.mats.bois, arbres.length);
    const feuillage = inst(new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x4f8a35, alphaMap: this.tex.feuilles, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 }), arbres.length * parArbre);
    arbres.forEach(([x, y, z], i) => {
      const s = .8 + r() * .6;
      poser(troncs, i, x, y - .2, z, s);
      for (let k = 0; k < parArbre; k++)
        poser(feuillage, i * parArbre + k, x + (r() - .5) * 2.4 * s, y + (3.8 + r() * 2.8) * s, z + (r() - .5) * 2.4 * s, s, r() * 7, (r() - .5) * 2);
      this.cylindres.push({
        x, z, r: .45 * s, y0: y - 1, y1: y + 6 * s, type: 'bois', pv: 100,
        retirer: () => {
          d.scale.setScalar(0); d.updateMatrix();
          troncs.setMatrixAt(i, d.matrix);
          for (let k = 0; k < parArbre; k++) feuillage.setMatrixAt(i * parArbre + k, d.matrix);
          troncs.instanceMatrix.needsUpdate = feuillage.instanceMatrix.needsUpdate = true;
        }
      });
    });

    const rochers = places(45);
    const roc = inst(new THREE.IcosahedronGeometry(1.3, 1), this.mats.pierre, rochers.length);
    rochers.forEach(([x, y, z], i) => {
      const s = .6 + r() * 1.1;
      poser(roc, i, x, y + .2, z, s, r() * 7, r());
      this.cylindres.push({
        x, z, r: 1.1 * s, y0: y - 2, y1: y + 1.4 * s, type: 'pierre', pv: 150,
        retirer: () => { d.scale.setScalar(0); d.updateMatrix(); roc.setMatrixAt(i, d.matrix); roc.instanceMatrix.needsUpdate = true; }
      });
    });

    const touffes = places(q.herbe);
    const matHerbe = new THREE.MeshStandardMaterial({ color: 0x8cbc4a, alphaMap: this.tex.herbe, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 });
    matHerbe.onBeforeCompile = s => {
      s.uniforms.temps = this.temps;
      s.vertexShader = 'uniform float temps;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.x += sin(temps*1.7+instanceMatrix[3].x*.3+instanceMatrix[3].z*.2)*.18*uv.y;');
    };
    const herbe = inst(new THREE.PlaneGeometry(1.3, .9).translate(0, .4, 0), matHerbe, touffes.length, false);
    herbe.receiveShadow = true;
    touffes.forEach(([x, y, z], i) => poser(herbe, i, x, y, z, .7 + r() * .7, r() * 7));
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
          const roue = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .3, 14).rotateZ(Math.PI / 2), pneu);
          roue.position.set(x + a * 1, y + .42, z + b);
          roue.castShadow = true;
          this.scene.add(roue);
        }
        this.bloc(x + a * .65, y + .82, z + 2.02, .35, .18, .06, phare, false);
      }
    });
  }

  // Hauteur du sol sous un point, en tenant compte des plateformes et rampes atteignables
  sol(x, z, y, marge = .6) {
    let h = hauteurTerrain(x, z);
    for (const b of this.boites)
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
    for (const b of this.boites) {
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
    for (const c of this.cylindres) {
      const dx = pos.x - c.x, dz = pos.z - c.z, m = rayon + c.r;
      if (Math.abs(dx) > m || Math.abs(dz) > m || pos.y > c.y1) continue;
      const d = Math.hypot(dx, dz);
      if (d < m && d > 1e-4) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; }
    }
  }

  // Premier obstacle le long d'un rayon (direction normalisée)
  rayon(o, d, max) {
    let t = max, objet = null;
    for (const b of this.boites) {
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
    for (const c of this.cylindres) {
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
    this.cylindres.splice(this.cylindres.indexOf(c), 1);
  }
}
