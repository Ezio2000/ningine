// 用 OGL 把 sim 里的物体画成盒子和球。
// 每帧从 SimView 读变换，同步到网格上；不修改 sim。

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

const NO_POINT_COLOR: readonly [number, number, number] = [0.32, 0.36, 0.33];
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

  const meshes: Mesh[] = [];

  function colorOf(object: number): readonly [number, number, number] {
    // 物体颜色取第一个部位点当前的材料颜色（材料会被规律改掉，所以每帧现查）
    const point = sim.objectFirstPoint(object);
    if (point < 0) return NO_POINT_COLOR;
    return MATERIALS[sim.pointMaterial[point]!]!.debugColor;
  }

  function addMesh(object: number): void {
    const shape = sim.objectShape(object);
    const mesh = new Mesh(gl, { geometry: shape.kind === 'box' ? boxGeometry : sphereGeometry, program });
    if (shape.kind === 'box') mesh.scale.set(shape.hx * 2, shape.hy * 2, shape.hz * 2);
    else mesh.scale.set(shape.radius, shape.radius, shape.radius);
    mesh.onBeforeRender(() => {
      const meshColor = colorOf(object);
      color.value[0] = meshColor[0];
      color.value[1] = meshColor[1];
      color.value[2] = meshColor[2];
    });
    mesh.setParent(scene);
    meshes.push(mesh);
  }

  return {
    gl,

    resize(width, height, pixelRatio) {
      renderer.dpr = pixelRatio;
      renderer.setSize(width, height);
    },

    render(camera) {
      // sim 里新生成的物体在这里补上网格
      while (meshes.length < sim.objectCount) addMesh(meshes.length);

      const t = sim.transforms;
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i]!;
        // 已移除的物体不画
        mesh.visible = sim.objectAlive(i);
        if (!mesh.visible) continue;
        const o = i * STRIDE;
        mesh.position.set(t[o]!, t[o + 1]!, t[o + 2]!);
        mesh.quaternion.set(t[o + 3]!, t[o + 4]!, t[o + 5]!, t[o + 6]!);
      }
      renderer.render({ scene, camera });
    },
  };
}
