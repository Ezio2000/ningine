// 用 OGL 把 sim 里的物体画出来：每个部位点画成一个盒子或球。
// 每帧从 SimView 读变换，同步到网格上；不修改 sim。
//
// 场景图的结构：每个物体一个节点，跟着物体的变换走；物体的每个点是挂在它下面的一个网格，
// 位置和朝向是点在物体里的局部变换（创建后不变）。物体拆开时，分出去的点改挂到新物体的节点下。
// 目前一个点画一次，没有合批。

import type { Camera, OGLRenderingContext } from 'ogl';
import { Box, Mesh, Program, Renderer, Sphere, Transform } from 'ogl';
import { MATERIALS } from '../data/materials';
import type { SimView } from '../sim';

// 用 GLSL ES 1.00 写，WebGL1 和 WebGL2 都能跑
const VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec3 normal;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
varying vec3 vNormal;
void main() {
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
varying vec3 vNormal;
void main() {
  vec3 lightDirection = normalize(vec3(0.3, 1.0, 0.6));
  float light = 0.35 + 0.65 * max(dot(normalize(vNormal), lightDirection), 0.0);
  gl_FragColor = vec4(uColor * light, 1.0);
}
`;

const BACKGROUND: readonly [number, number, number] = [0.11, 0.12, 0.14];

// 每个物体 7 个数：位置 xyz + 旋转四元数 xyzw（和 sim 的 TRANSFORM_STRIDE 一致）
const STRIDE = 7;

export interface SceneRenderer {
  readonly gl: OGLRenderingContext;
  resize(width: number, height: number, pixelRatio: number): void;
  render(camera: Camera): void;
}

export function createSceneRenderer(canvas: HTMLCanvasElement, sim: SimView): SceneRenderer {
  const renderer = new Renderer({ canvas, antialias: true });
  const gl = renderer.gl;
  gl.clearColor(BACKGROUND[0], BACKGROUND[1], BACKGROUND[2], 1);

  const scene = new Transform();
  const color = { value: [1, 1, 1] as number[] };
  const program = new Program(gl, { vertex: VERTEX, fragment: FRAGMENT, uniforms: { uColor: color } });
  // 单位尺寸的几何体，靠网格的缩放得到实际大小
  const boxGeometry = new Box(gl, { width: 1, height: 1, depth: 1 });
  const sphereGeometry = new Sphere(gl, { radius: 1, widthSegments: 24, heightSegments: 16 });

  // 下标是物体编号
  const objectNodes: Transform[] = [];
  // 下标是点编号
  const meshes: Mesh[] = [];
  /** 每个点的网格现在挂在哪个物体的节点下 */
  const meshOwner: number[] = [];
  const local = [0, 0, 0, 0, 0, 0, 1];

  function addObjectNode(): void {
    const node = new Transform();
    node.setParent(scene);
    objectNodes.push(node);
  }

  function addMesh(point: number): void {
    const shape = sim.pointShape(point);
    const mesh = new Mesh(gl, { geometry: shape.kind === 'box' ? boxGeometry : sphereGeometry, program });
    if (shape.kind === 'box') mesh.scale.set(shape.hx * 2, shape.hy * 2, shape.hz * 2);
    else mesh.scale.set(shape.radius, shape.radius, shape.radius);
    sim.pointLocalTransform(point, local);
    mesh.position.set(local[0]!, local[1]!, local[2]!);
    mesh.quaternion.set(local[3]!, local[4]!, local[5]!, local[6]!);
    mesh.onBeforeRender(() => {
      // 颜色取点当前的材料（材料会被规律改掉，所以每帧现查）
      const meshColor = MATERIALS[sim.pointMaterial[point]!]!.debugColor;
      color.value[0] = meshColor[0];
      color.value[1] = meshColor[1];
      color.value[2] = meshColor[2];
    });
    const owner = sim.pointObject[point]!;
    mesh.setParent(objectNodes[owner]!);
    meshes.push(mesh);
    meshOwner.push(owner);
  }

  return {
    gl,

    resize(width, height, pixelRatio) {
      renderer.dpr = pixelRatio;
      renderer.setSize(width, height);
    },

    render(camera) {
      // sim 里新出现的物体（生成或拆分出来的）和点，在这里补上节点和网格
      while (objectNodes.length < sim.objectCount) addObjectNode();
      while (meshes.length < sim.pointCount) addMesh(meshes.length);

      const t = sim.transforms;
      for (let i = 0; i < objectNodes.length; i++) {
        if (!sim.objectAlive(i)) continue; // 已移除的物体下面没有可见的网格了
        const node = objectNodes[i]!;
        const o = i * STRIDE;
        node.position.set(t[o]!, t[o + 1]!, t[o + 2]!);
        node.quaternion.set(t[o + 3]!, t[o + 4]!, t[o + 5]!, t[o + 6]!);
      }

      const alive = sim.pointAlive;
      const owners = sim.pointObject;
      for (let point = 0; point < meshes.length; point++) {
        const mesh = meshes[point]!;
        // 已移除的点不画
        mesh.visible = alive[point] === 1;
        if (!mesh.visible) continue;
        const owner = owners[point]!;
        if (owner !== meshOwner[point]) {
          // 物体拆开了，这个点归了新物体
          mesh.setParent(objectNodes[owner]!);
          meshOwner[point] = owner;
        }
      }
      renderer.render({ scene, camera });
    },
  };
}
