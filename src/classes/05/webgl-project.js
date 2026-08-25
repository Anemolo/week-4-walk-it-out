import * as THREE from 'three'
import gsap from 'gsap'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import * as UI from "../../base/debug/ui.js";
import { debugSkeleton } from "../../base/debug/skeleton.js";

// import { WiggleBone } from "wiggle";
import { WiggleBone } from "wiggle/spring";

let uMouse = new THREE.Uniform(new THREE.Vector2());
let controls;
let snakeMesh;
let skeleton;
let bgMesh;
let wiggleBones = []
let rootBone;
let sound;
let analyzer;

export async function load(){

  const loader = new GLTFLoader();
  const textureLoader = new THREE.TextureLoader();
  const audioLoader = new THREE.AudioLoader();

  const modelPromise = loader.loadAsync('/snake-0.1.glb')
  const texturePromise = textureLoader.loadAsync("/background.png");
  const shadowPromise = textureLoader.loadAsync("/shadow.png");
  const musicPromise = audioLoader.loadAsync("/music.mp3");

  const model = await modelPromise;
  const bgTexture = await texturePromise;
  const shadowTexture = await shadowPromise;
  const musicBuffer = await musicPromise;


  return { model, bgTexture, musicBuffer, shadowTexture };

}


export function init(engine, loadData) {

  engine.camera.position.y = 10;
  engine.camera.position.z = 0;
  engine.camera.lookAt(0,0,0)

  controls = new OrbitControls(engine.camera, engine.renderer.domElement);

  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  controls.enableZoom = true;
  controls.enablePan = true;
  controls.enableRotate = true;

  const plane = new THREE.PlaneGeometry();
  const planeMat = new THREE.MeshBasicMaterial({
   map: loadData.bgTexture, depthWrite: false, depthTest: false 
  });
  bgMesh = new THREE.Mesh(plane,planeMat);
  bgMesh.rotation.x = -Math.PI / 2

  engine.scene.add(bgMesh)

  engine.scene.add(loadData.model.scene)

  skeleton = loadData.model.scene.children[0].children[1];
  snakeMesh = loadData.model.scene.children[0].children[0];

  const newMaterial = new THREE.MeshBasicMaterial();
  newMaterial.transparent = true;

  newMaterial.map = snakeMesh.material.map;
  snakeMesh.material = newMaterial;


  let shadowMesh = snakeMesh.clone(true);
  shadowMesh.skeleton = snakeMesh.skeleton;
  shadowMesh.material = shadowMesh.material.clone();

  loadData.shadowTexture.flipY = false
  loadData.shadowTexture.needsUpdate = true;
  shadowMesh.material.map = loadData.shadowTexture;

  shadowMesh.material.opacity = 0.3
  shadowMesh.position.y += -1
  // shadowMesh.bind

  shadowMesh.bindMode = THREE.DetachedBindMode;

  engine.scene.add(shadowMesh);

}

export function resize(engine) {

}


export function tick(engine, time, dt) {


  controls.update();
}


