import * as THREE from "three"
import * as UI from "./ui.js"

const start = new THREE.Vector3();
const direction = new THREE.Vector3(0, 1, 0)
const end = new THREE.Vector3();
const temp = new THREE.Vector3();
let quat = new THREE.Quaternion();

export function debugSkeleton(skeleton){

  const bones = skeleton.bones;
  console.log(bones)
    bones.forEach((node, i)=>{
      
    if(i !==0) {
      node.parent.getWorldPosition(end);
      UI.doLine(
        start,
        end,
      );
    } 

          node.getWorldPosition(start);
          UI.doCircle(
            start,
            20, 6
          );

          // node.parent.getWorldPosition(end);
          // UI.doLine(
          //   start,
          //   end,
          // );

          direction.set(0,1,0)
            .applyQuaternion(node.getWorldQuaternion(quat))
            .normalize();
          //
          let len = temp.subVectors(start, end);
          const length =len * 1; // choose any length
          direction.add(start);
          UI.doLine(start, direction);
          //
          // end.copy(start);
    })
}
