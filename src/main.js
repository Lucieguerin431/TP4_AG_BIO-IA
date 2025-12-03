import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import Genetic from './genetique.js';
import { createCreatureFromGenes } from './creature.js';


// Setup Three.js : scène, caméra, lumières, sol

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111); // fond sombre

const camera = new THREE.PerspectiveCamera(45, innerWidth/innerHeight, 0.1, 2000);
camera.position.set(0, 20, 40); // caméra en hauteur, recule pour voir le grid
camera.lookAt(0,0,0);

const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.shadowMap.enabled = true; // activer ombres
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // lissage des mouvements

// lumières
const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.9);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(10,20,10);
dir.castShadow = true;
scene.add(dir);

// sol discret
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200,200),
  new THREE.MeshStandardMaterial({color:0x0f0f0f})
);
ground.rotation.x = -Math.PI/2;
ground.position.y = -6;
ground.receiveShadow = true;
scene.add(ground);



//UI & logique génétique
// récup éléments HTML
const popInput = document.getElementById('pop-size');
const btnNext = document.getElementById('btn-next');
const btnRandom = document.getElementById('btn-random');
const genSpan = document.getElementById('gen');
const selSpan = document.getElementById('sel-count');

// création de l’algorithme génétique
let POP = parseInt(popInput.value, 10) || 24;
const genetic = new Genetic(POP, 10);

// groupe qui contient toutes les créatures
const gridGroup = new THREE.Group();
scene.add(gridGroup);

let creatures = []; // tableau { mesh, index }
const selectionSet = new Set(); // indices sélectionnés

// raycaster pour sélectionner avec la souris
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();


// Fonctions pour placer la population en grille
function clearGrid() {
  gridGroup.children.forEach(c => gridGroup.remove(c));
  creatures = [];
}

function layoutPopulation() {
  clearGrid();
  const n = genetic.individuals.length;
  // calculer dimensions du grid (approximativement carré)
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const spacingX = 6;
  const spacingZ = 6;
  const startX = - (cols-1) * spacingX * 0.5;
  const startZ = - (rows-1) * spacingZ * 0.5;

  // créer et placer chaque créature
  genetic.individuals.forEach((ind, i) => {
    const mesh = createCreatureFromGenes(ind.genes);
    mesh.userData.index = i;
    const col = i % cols;
    const row = Math.floor(i / cols);
    mesh.position.set(startX + col*spacingX, 0, startZ + row*spacingZ);
    mesh.scale.setScalar(1.0);

    mesh.userData.outline = null; // futur highlight si sélection

    gridGroup.add(mesh);
    creatures.push({ mesh, index: i });
  });
  updateSelectionUI();
}

// initial layout
layoutPopulation();


//Gestion de la sélection
function onPointerDown(ev) {
  // coordonnées normalisées de la souris
  pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
  pointer.y = - (ev.clientY / window.innerHeight) * 2 + 1;

  ray.setFromCamera(pointer, camera);
  const intersects = ray.intersectObjects(gridGroup.children, true);
  if (intersects.length > 0) {
    // remonter jusqu’au groupe parent si on clique sur un mesh enfant
    let obj = intersects[0].object;
    while (obj && !obj.userData.index && obj.parent) obj = obj.parent;
    if (!obj) return;

    const idx = obj.userData.index;
    if (ev.ctrlKey || ev.metaKey) {
      // multi-sélection toggle
      if (selectionSet.has(idx)) selectionSet.delete(idx);
      else selectionSet.add(idx);
    } else {
      // sélection unique toggle
      if (selectionSet.has(idx) && selectionSet.size === 1) selectionSet.clear();
      else {
        selectionSet.clear();
        selectionSet.add(idx);
      }
    }
    updateSelectionUI();
  }
}

window.addEventListener('pointerdown', onPointerDown);

// ajouter un petit marker pour montrer la sélection
function updateSelectionUI() {
  // retirer anciens markers
  gridGroup.children.forEach((g) => {
    if (g.userData._marker) {
      g.remove(g.userData._marker);
      g.userData._marker = null;
    }
    g.scale.setScalar(1.0); // reset échelle
  });

  selectionSet.forEach(idx => {
    const g = gridGroup.children.find(c => c.userData.index === idx);
    if (!g) return;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffff00 })
    );
    marker.position.set(0, 2.5, 0); // au-dessus de la créature
    g.add(marker);
    g.userData._marker = marker;

    g.scale.setScalar(1.06); // légèrement agrandir la créature sélectionnée
  });

  selSpan.textContent = selectionSet.size.toString(); // mettre à jour UI
}




// Boutons pour contrôler l’évolution
// génération suivante
btnNext.addEventListener('click', () => {
  const newInds = genetic.nextGeneration(selectionSet);
  layoutPopulation(); // reconstruire scène
  genSpan.textContent = genetic.generation.toString();
  selectionSet.clear(); // reset sélection
  updateSelectionUI();
});

// randomiser population
btnRandom.addEventListener('click', () => {
  genetic.initRandom();
  genetic.generation = 0;
  layoutPopulation();
  genSpan.textContent = genetic.generation.toString();
  selectionSet.clear();
  updateSelectionUI();
});

// changer taille population
popInput.addEventListener('change', (e) => {
  const n = Math.max(6, Math.min(72, parseInt(popInput.value,10) || 24));
  genetic.setPopulationSize(n);
  layoutPopulation();
  selectionSet.clear();
  genSpan.textContent = genetic.generation.toString();
  updateSelectionUI();
});



//Responsive
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});



//Animation
// petite animation pour donner vie aux créatures
function animate(t) {
  requestAnimationFrame(animate);
  gridGroup.children.forEach((g,i) => {
    const bob = Math.sin((t*0.001) + i*0.4) * 0.04; // léger mouvement vertical
    g.position.y = bob;
    g.rotation.y = Math.sin((t*0.0007)+i) * 0.06; // rotation subtile
  });

  controls.update();
  renderer.render(scene, camera);
}
animate();



//Mise à jour initiale de l’UI
genSpan.textContent = genetic.generation.toString();
selSpan.textContent = selectionSet.size.toString();
