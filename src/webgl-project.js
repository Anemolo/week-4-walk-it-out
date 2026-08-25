import * as THREE from 'three'
import gsap from 'gsap'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js'
import { noise } from "./shader/noise";
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import * as UI from "./base/debug/ui.js";
import { debugSkeleton } from "./base/debug/skeleton.js";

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

export async function load() {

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
  engine.camera.lookAt(0, 0, 0)

  controls = new OrbitControls(engine.camera, engine.renderer.domElement);

  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  controls.enableZoom = true;
  controls.enablePan = true;
  controls.enableRotate = true;


  const geometry = new THREE.PlaneGeometry(1, 1)
  const material = new THREE.MeshBasicMaterial({ 
    map: loadData.bgTexture,
    depthWrite: false, 
    depthTest: false 
  });
  bgMesh = new THREE.Mesh(geometry, material);
  bgMesh.rotation.x = -Math.PI / 2
  engine.scene.add(bgMesh);


  engine.scene.add(loadData.model.scene)

  skeleton = loadData.model.scene.children[0].children[1];
  snakeMesh = loadData.model.scene.children[0].children[0];

  const newMaterial = new THREE.MeshBasicMaterial();
  newMaterial.transparent = true;

  newMaterial.map = snakeMesh.material.map;
  snakeMesh.material = newMaterial;

  // snakeMesh.visible = false;

  let shadowMesh = snakeMesh.clone(true);
  shadowMesh.skeleton = snakeMesh.skeleton;
  shadowMesh.visible = true
  shadowMesh.material = shadowMesh.material.clone();
  shadowMesh.material.opacity = 0.3
  shadowMesh.material.map = loadData.shadowTexture;
  // shadowMesh.bind

  shadowMesh.bindMode = THREE.DetachedBindMode;
  shadowMesh.position.y += -1
  loadData.shadowTexture.flipY = false
  loadData.shadowTexture.needsUpdate = true;

  engine.scene.add(shadowMesh);

  snakeMesh.skeleton.bones.forEach((bone, i) => {
    if (!bone.parent.isBone) {
      rootBone = bone;
    } else {
      bone.position.y += i * 0.03
      // const wiggleBone = new WiggleBone(bone, {
      //   velocity: 0.5,
      // });

      const wiggleBone = new WiggleBone(bone, {
        stiffness: 100,
        damping: 57,
      });
      wiggleBones.push(wiggleBone);
    }
  })



  const listener = new THREE.AudioListener();

  sound = new THREE.Audio(listener);


  analyzer = new THREE.AudioAnalyser(sound, 256);

  sound.setBuffer(loadData.musicBuffer);
  sound.setLoop(true);
  sound.play();

  window.addEventListener("click", () => {
    if (sound.isPlaying) {
      sound.pause();
    } else {
      sound.play();
    }
  });

  // sound.setBuffer(buffer);

  engine.scene.add(UI.mesh)
}

export function resize(engine) {

  let minSize = Math.min(engine.vp.scene.width, engine.vp.scene.height);
  let maxSize = Math.max(engine.vp.scene.width, engine.vp.scene.height);

  skeleton.position.z = -minSize * 0.55
  skeleton.position.x = -minSize * 0.4

  skeleton.rotation.y = -.56
  if (engine.vp.scene.height > engine.vp.scene.width) {
    skeleton.position.z = + Math.max(0., engine.vp.scene.width * 1.2 - engine.vp.scene.height)
    skeleton.position.x = -minSize * 0.65
    skeleton.rotation.y = Math.PI * 0.2
  }

  bgMesh.scale.setScalar(maxSize * 1.1);
  // snakeMesh.rotation.x = 1
  skeleton.scale.setScalar(minSize / 5);
}


function getFrequencyRange(minHz, maxHz) {
  const data = analyzer.getFrequencyData();

  const sampleRate = sound.context.sampleRate;
  const nyquist = sampleRate / 2;

  const start = Math.floor((minHz / nyquist) * data.length);
  const end = Math.ceil((maxHz / nyquist) * data.length);

  let sum = 0;

  for (let i = start; i < end; i++) {
    sum += data[i];
  }

  return sum / (end - start) / 255; // normalized 0–1
}

let val = 0;
export function tick(engine, time, dt) {

  const bass = getFrequencyRange(60, 250);
  const mids = getFrequencyRange(500, 2000);
  const highs = getFrequencyRange(4000, 8000);

  val += mids;

  UI.debugBegin(engine.renderer)
  // debugSkeleton(snakeMesh.skeleton)
  UI.debugEnd()


  rootBone.rotation.y = Math.sin(val * 0.1) * 0.3 - 0.8 - mids * 0.2 - Math.atan2(engine.interaction.mouse.y, engine.interaction.mouse.x) + Math.PI * 0.25;
  wiggleBones.forEach((wiggleBone) => {
    let targetDamping = sound.isPlaying ? 57 : 100;
    let targetStiffness = sound.isPlaying ? 100 : 700;
    wiggleBone.springX._config.stiffness = targetStiffness;
    wiggleBone.springY._config.stiffness = targetStiffness;
    wiggleBone.springZ._config.stiffness = targetStiffness;
    wiggleBone.springX._config.damping = targetDamping;
    wiggleBone.springY._config.damping = targetDamping;
    wiggleBone.springZ._config.damping = targetDamping;

    wiggleBone.update();
  });


  let y = engine.camera.position.y;
  y += -bass;
  y += (10 - y) * 0.3;
  engine.camera.position.y = y;
  // bgMesh.scale.setScalar(bgScale);


  controls.update();
}
