import * as THREE from 'three';

/*
  Ici on définit comment les gènes vont contrôler la créature.
  Il y a 10 genes :
  - largeur du corps
  - hauteur du corps
  - profondeur du corps
  - taille de la tête
  - longueur des jambes
  - épaisseur des jambes
  - nombre de jambes
  - longueur des antennes
  - couleur
  - inclinaison / posture du corps
*/

// petite fonction pratique pour faire un lerp (interp. linéaire)
const lerp = (a,b,t) => a + (b-a)*t;

// fonction pour créer un tableau de gènes aléatoires
export function genesDefault() {
  const g = [];
  for(let i=0;i<10;i++) g.push(Math.random()); // chaque gène = un nombre entre 0 et 1
  return g;
}

// crée une créature à partir d'un tableau de gènes
export function createCreatureFromGenes(genes) {
  const group = new THREE.Group(); // on met tout dans un groupe pour bouger/scale facilement
  group.userData.genes = genes.slice(); // on garde une copie des gènes pour référence

  // map des gènes vers les vrais paramètres
  const bodyW = lerp(0.5, 3.0, genes[0]); // largeur du corps
  const bodyH = lerp(0.5, 3.0, genes[1]); // hauteur du corps
  const bodyD = lerp(0.5, 3.0, genes[2]); // profondeur du corps
  const headScale = lerp(0.3, 1.5, genes[3]); // taille de la tête
  const legLength = lerp(0.2, 2.5, genes[4]); // longueur des jambes
  const legThick = lerp(0.05, 0.5, genes[5]); // épaisseur des jambes
  const legCount = Math.max(2, Math.round(lerp(2, 8, genes[6]))); // nb de jambes, min 2
  const antennaLen = lerp(0, 2.0, genes[7]); // longueur antennes
  const hue = genes[8]; // couleur
  const tilt = lerp(-0.6, 0.6, genes[9]); // inclinaison du corps

  // création d'une couleur à partir de la teinte
  const color = new THREE.Color().setHSL(hue, 0.6, 0.5);

  // --------------------
  // Corps de la créature
  // --------------------
  const bodyGeo = new THREE.SphereGeometry(bodyW, bodyH, bodyD); // sphère pour le corps
  const bodyMat = new THREE.MeshStandardMaterial({
    color, metalness: 0.2, roughness: 0.6
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;   // le corps projette une ombre
  body.receiveShadow = true; // et reçoit l'ombre des autres objets
  group.add(body); // on ajoute le corps au groupe

  // --------------------
  // Tête
  // --------------------
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(Math.min(bodyW, bodyH) * headScale * 0.45, 16, 12),
    new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.6 })
  );
  head.position.set(
    0,
    bodyH*0.5 + (head.geometry.parameters.radius || 0.4)*0.9, // au-dessus du corps
    0
  );
  group.add(head);

  // --------------------
  // Jambes
  // --------------------
  const legsGroup = new THREE.Group(); // groupe pour les jambes
  const spacing = bodyW / (legCount+1); // écart entre les jambes
  for (let i=0;i<legCount;i++) {
    const x = -bodyW*0.5 + spacing*(i+1); // position horizontale le long du corps
    const legGeo = new THREE.CylinderGeometry(legThick, legThick, legLength, 10);
    const legMat = new THREE.MeshStandardMaterial({ color, metalness:0.1, roughness:0.7 });
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(x, -bodyH*0.5 - legLength*0.5, bodyD*0.25); // sous le corps
    leg.rotation.z = Math.PI/2 * 0.06 * (i%2?1:-1); // léger décalage pour pas que ce soit trop rigide
    legsGroup.add(leg);

    // jambe miroir de l'autre côté du corps pour faire paire
    const leg2 = leg.clone();
    leg2.position.z = -bodyD*0.25;
    legsGroup.add(leg2);
  }
  group.add(legsGroup);

  // --------------------
  // Antennes
  // --------------------
  if (antennaLen > 0.05) { // si gène > seuil
    const antMat = new THREE.MeshStandardMaterial({ color, metalness:0.1, roughness:0.7 });
    const antGeom = new THREE.CylinderGeometry(0.03, 0.03, antennaLen, 8);
    const a1 = new THREE.Mesh(antGeom, antMat);
    const a2 = a1.clone();
    a1.position.set(bodyW*0.2, bodyH*0.5 + antennaLen*0.5, bodyD*0.15);
    a2.position.set(-bodyW*0.2, bodyH*0.5 + antennaLen*0.5, bodyD*0.15);
    a1.rotation.x = -0.3; // léger penché
    a2.rotation.x = -0.3;
    group.add(a1, a2);
  }

  // --------------------
  // Yeux
  // --------------------
  const eyeGeom = new THREE.SphereGeometry(Math.max(0.03, Math.min(0.12, headScale*0.06)), 8, 6);
  const eyeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.05,0.05,0.05), metalness:0.1 });
  const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
  const rightEye = leftEye.clone();
  const eyeOff = (bodyW * 0.12) + headScale*0.02; // écart des yeux
  leftEye.position.set(-eyeOff, head.position.y, head.geometry.parameters.radius*0.4);
  rightEye.position.set(eyeOff, head.position.y, head.geometry.parameters.radius*0.4);
  group.add(leftEye, rightEye);

  // --------------------
  // posture
  // --------------------
  group.rotation.x = tilt; // inclinaison globale

  // --------------------
  // Scale global
  // --------------------
  const overallScale = 0.9; // pas trop gros
  group.scale.setScalar(overallScale);

  // --------------------
  // Calculer boundingSphere pour picking
  // --------------------
  group.traverse((m) => { 
    if (m.isMesh) { 
      m.geometry.computeBoundingSphere(); // utile si on veut cliquer ou sélectionner la créature
    }
  });

  return group; 
}
