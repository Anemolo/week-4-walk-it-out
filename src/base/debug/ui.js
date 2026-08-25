import * as THREE from "three"

const MAX_LINES = 100;
const VERTICES_PER_LINE = 6;

// Each line is a non-indexed rectangle:
// 6 vertices × 3 components × 100 lines.
const positions = new Float32Array(
  MAX_LINES * VERTICES_PER_LINE * 3
);

const otherPositions = new Float32Array(
  MAX_LINES * VERTICES_PER_LINE * 3
);

// -1 or +1 determines which side of the line each vertex occupies.
const sides = new Float32Array(
  MAX_LINES * VERTICES_PER_LINE
);

const geometry = new THREE.BufferGeometry();

const positionAttribute = new THREE.BufferAttribute(positions, 3);
const otherPositionAttribute = new THREE.BufferAttribute(otherPositions, 3);
const sideAttribute = new THREE.BufferAttribute(sides, 1);

positionAttribute.setUsage(THREE.DynamicDrawUsage);
otherPositionAttribute.setUsage(THREE.DynamicDrawUsage);
sideAttribute.setUsage(THREE.DynamicDrawUsage);

geometry.setAttribute("position", positionAttribute);
geometry.setAttribute("otherPosition", otherPositionAttribute);
geometry.setAttribute("side", sideAttribute);

// Start by drawing nothing.
geometry.setDrawRange(0, 0);

const lineMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: {
      value: new THREE.Vector2(1, 1),
    },

    // Pixels in screen-space mode, world units in world-space mode.
    uLineWidth: {
      value: 4,
    },

    // 0 = screen-space, 1 = world-space.
    uWidthMode: {
      value: 0,
    },

    uColor: {
      value: new THREE.Color(0xff0000),
    },
  },

  vertexShader: /* glsl */ `
    uniform vec2 uResolution;
    uniform float uLineWidth;
    uniform float uWidthMode;

    attribute vec3 otherPosition;
    attribute float side;

    void main() {
      vec4 currentView = modelViewMatrix * vec4(position, 1.0);
      vec4 otherView = modelViewMatrix * vec4(otherPosition, 1.0);

      vec4 currentClip = projectionMatrix * currentView;
      vec4 otherClip = projectionMatrix * otherView;

      if (uWidthMode < 0.5) {
        /*
         * SCREEN-SPACE WIDTH
         *
         * Convert both points from clip space to pixel space,
         * find a pixel-space perpendicular, and move the vertex
         * by half the requested pixel width.
         */

        vec2 currentNdc = currentClip.xy / currentClip.w;
        vec2 otherNdc = otherClip.xy / otherClip.w;

        vec2 currentPixel = currentNdc * uResolution * 0.5;
        vec2 otherPixel = otherNdc * uResolution * 0.5;

        vec2 direction = otherPixel - currentPixel;
        float directionLength = length(direction);

        // Prevent NaNs for zero-length lines.
        if (directionLength < 0.0001) {
          direction = vec2(1.0, 0.0);
        } else {
          direction /= directionLength;
        }

        vec2 perpendicular = vec2(
          -direction.y,
           direction.x
        );

        vec2 pixelOffset =
          perpendicular *
          side *
          uLineWidth *
          0.5;

        // Convert the pixel offset back into NDC.
        vec2 ndcOffset =
          pixelOffset *
          2.0 /
          uResolution;

        // Convert NDC offset back into clip-space offset.
        currentClip.xy += ndcOffset * currentClip.w;

        gl_Position = currentClip;
      } else {
        /*
         * WORLD-SPACE WIDTH
         *
         * Expand in view space so the rectangle remains
         * camera-facing, but measure the width in world units.
         */

        vec2 direction = otherView.xy - currentView.xy;
        float directionLength = length(direction);

        if (directionLength < 0.0001) {
          direction = vec2(1.0, 0.0);
        } else {
          direction /= directionLength;
        }

        vec2 perpendicular = vec2(
          -direction.y,
           direction.x
        );

        currentView.xy +=
          perpendicular *
          side *
          uLineWidth *
          0.5;

        gl_Position = projectionMatrix * currentView;
      }
    }
  `,

  fragmentShader: /* glsl */ `
    uniform vec3 uColor;

    void main() {
      gl_FragColor = vec4(uColor, 1.0);
    }
  `,

  side: THREE.DoubleSide,
  transparent: true,
  depthTest: false,
  depthWrite: false,
});

// This automatic rendering setup
// makes it so things like tooltips
// need these special setups
// to actually render on top

 const lineMesh = new THREE.Mesh(geometry, lineMaterial);
lineMesh.renderOrder = 1000;

lineMesh.frustumCulled = false;

// Keep this mesh untransformed when doLine() receives world-space points.


let lineCount = 0;

export function doLine(a, b) {

  if (lineCount >= MAX_LINES) {

    console.warn(`Maximum line count of ${MAX_LINES} exceeded.`);

    return;

  }

  const vertexOffset = lineCount * VERTICES_PER_LINE;

  /*

   * Two triangles:

   *

   * A- ---- B-

   * |     / |

   * |   /   |

   * | /     |

   * A+ ---- B+

   *

   * Triangle 1: A-, A+, B-

   * Triangle 2: B-, A+, B+

   */

  // Even though its a line, you still need the triangles.
writeVertex(vertexOffset + 0, a, b, -1); // A-

  writeVertex(vertexOffset + 1, a, b,  1); // A+

  writeVertex(vertexOffset + 2, b, a,  1); // B-

  // Triangle 2

  writeVertex(vertexOffset + 3, b, a,  1); // B-

  writeVertex(vertexOffset + 4, a, b,  1); // A+

  writeVertex(vertexOffset + 5, b, a, -1); // B+
  lineCount++;

}

function writeVertex(index, point, otherPoint, side) {

  const i3 = index * 3;

  positions[i3 + 0] = point.x;

  positions[i3 + 1] = point.y;

  positions[i3 + 2] = point.z;

  otherPositions[i3 + 0] = otherPoint.x;

  otherPositions[i3 + 1] = otherPoint.y;

  otherPositions[i3 + 2] = otherPoint.z;

  sides[index] = side;

}



const MAX_CIRCLES = 100;
const VERTICES_PER_CIRCLE = 6;

const circlePositions = new Float32Array(
  MAX_CIRCLES * VERTICES_PER_CIRCLE * 3
);

// Position inside the billboard quad: -1 to +1.
const corners = new Float32Array(
  MAX_CIRCLES * VERTICES_PER_CIRCLE * 2
);

const radii = new Float32Array(
  MAX_CIRCLES * VERTICES_PER_CIRCLE
);

const strokes = new Float32Array(
  MAX_CIRCLES * VERTICES_PER_CIRCLE
);

const circleGeometry = new THREE.BufferGeometry();

const circlePositionAttribute = new THREE.BufferAttribute(circlePositions, 3);
const cornerAttribute = new THREE.BufferAttribute(corners, 2);
const radiusAttribute = new THREE.BufferAttribute(radii, 1);
const strokeAttribute = new THREE.BufferAttribute(strokes, 1);

circlePositionAttribute.setUsage(THREE.StreamDrawUsage);
cornerAttribute.setUsage(THREE.StreamDrawUsage);
radiusAttribute.setUsage(THREE.StreamDrawUsage);
strokeAttribute.setUsage(THREE.StreamDrawUsage);

circleGeometry.setAttribute("position",circlePositionAttribute);
circleGeometry.setAttribute("corner", cornerAttribute);
circleGeometry.setAttribute("radius", radiusAttribute);
circleGeometry.setAttribute("stroke", strokeAttribute);

circleGeometry.setDrawRange(0, 0);

const circleMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: {
      value: new THREE.Vector2(),
    },

    uStroke: {
      value: new THREE.Color(0xffffff),
    },
    uFill: {
      value: new THREE.Color(0xfC9E00),
    },
  },

  vertexShader: /* glsl */ `
    uniform vec2 uResolution;

    attribute vec2 corner;
    attribute float radius;
    attribute float stroke;

    varying vec2 vCorner;
    varying float vRadius;
    varying float vStroke;

    void main() {
      vec4 clipPosition =
        projectionMatrix *
        modelViewMatrix *
        vec4(position, 1.0);

      /*
       * The quad must include both the circle radius and enough
       * space for half of the stroke outside the radius.
       */
      float quadRadius = radius + stroke * 0.5;

      vec2 pixelOffset = corner * quadRadius;

      vec2 ndcOffset =
        pixelOffset *
        2.0 /
        uResolution;

      clipPosition.xy += ndcOffset * clipPosition.w;

      gl_Position = clipPosition;

      vCorner = corner;
      vRadius = radius;
      vStroke = stroke;
    }
  `,

  fragmentShader: /* glsl */ `
    uniform vec3 uFill;
    uniform vec3 uStroke;

    varying vec2 vCorner;
    varying float vRadius;
    varying float vStroke;

    void main() {
      float quadRadius = vRadius + vStroke * 0.5;

      // Convert the interpolated quad coordinate into pixels.
      float distanceFromCenter =
        length(vCorner) *
        quadRadius;

      float innerRadius = vRadius - vStroke * 0.5;
      float outerRadius = vRadius + vStroke * 0.5;

      /*
       * fwidth gives antialiasing based on the rate at which the
       * distance changes across neighboring fragments.
       */
      float aa = fwidth(distanceFromCenter);

      float outerMask =
        1.0 - smoothstep(
          outerRadius - aa,
          outerRadius + aa,
          distanceFromCenter
        );

      float innerMask =
        smoothstep(
          innerRadius - aa,
          innerRadius + aa,
          distanceFromCenter
        );

      float alpha = outerMask;

      if (alpha <= 0.0) {
        discard;
      }

      vec3 color = mix(uFill, uStroke, innerMask);

      gl_FragColor = vec4(color, alpha);
    }
  `,

  transparent: true,
  depthTest: false,
  depthWrite: false,
});

const circleMesh = new THREE.Mesh(
  circleGeometry,
  circleMaterial
);
circleMesh.renderOrder = 10000;

circleMesh.frustumCulled = false;

let circleCount = 0;

const MESH = new THREE.Object3D();
MESH.add(lineMesh);
MESH.add(circleMesh);
export const mesh = MESH;

export function doCircle(center, radius = 8, stroke = 2) {
  if (circleCount >= MAX_CIRCLES) {
    console.warn(
      `Maximum circle count of ${MAX_CIRCLES} exceeded.`
    );

    return;
  }

  const vertexOffset =
    circleCount * VERTICES_PER_CIRCLE;

  /*
   * Quad corners:
   *
   * (-1, 1) -------- (1, 1)
   *    |              / |
   *    |            /   |
   *    |          /     |
   *    |        /       |
   * (-1,-1) -------- (1,-1)
   */

  writeCircleVertex(
    vertexOffset + 0,
    center,
    -1,
    -1,
    radius,
    stroke
  );

  writeCircleVertex(
    vertexOffset + 1,
    center,
     1,
    -1,
    radius,
    stroke
  );

  writeCircleVertex(
    vertexOffset + 2,
    center,
    -1,
     1,
    radius,
    stroke
  );

  writeCircleVertex(
    vertexOffset + 3,
    center,
    -1,
     1,
    radius,
    stroke
  );

  writeCircleVertex(
    vertexOffset + 4,
    center,
     1,
    -1,
    radius,
    stroke
  );

  writeCircleVertex(
    vertexOffset + 5,
    center,
     1,
     1,
    radius,
    stroke
  );

  circleCount++;
}

export function writeCircleVertex(
  index,
  center,
  cornerX,
  cornerY,
  radius,
  stroke
) {
  const positionIndex = index * 3;
  const cornerIndex = index * 2;

  circlePositions[positionIndex + 0] = center.x;
  circlePositions[positionIndex + 1] = center.y;
  circlePositions[positionIndex + 2] = center.z;

  corners[cornerIndex + 0] = cornerX;
  corners[cornerIndex + 1] = cornerY;

  radii[index] = radius;
  strokes[index] = stroke;
}

const debugResolution = new THREE.Vector2();

export function debugBegin(renderer) {
  lineCount = 0;
  circleCount = 0;

  renderer.getDrawingBufferSize(debugResolution);

  lineMaterial.uniforms.uResolution.value.copy(debugResolution);
  circleMaterial.uniforms.uResolution.value.copy(debugResolution);
}

export function debugEnd() {
  // Lines
  const usedLineVertices =
    lineCount * VERTICES_PER_LINE;

  geometry.setDrawRange(0, usedLineVertices);

  if (lineCount > 0) {
    positionAttribute.needsUpdate = true;
    otherPositionAttribute.needsUpdate = true;
    sideAttribute.needsUpdate = true;
  }

  // Circles
  const usedCircleVertices =
    circleCount * VERTICES_PER_CIRCLE;

  circleGeometry.setDrawRange(
    0,
    usedCircleVertices
  );

  if (circleCount > 0) {
    circlePositionAttribute.needsUpdate = true;
    cornerAttribute.needsUpdate = true;
    radiusAttribute.needsUpdate = true;
    strokeAttribute.needsUpdate = true;
  }
}
