// 压力与确定性测试的固定输入。
export interface MaterialProps {
  /** 可燃性，0 = 不可燃 */
  readonly flammability: number;
  /** 导热 */
  readonly thermalConductivity: number;
  /** 导电 */
  readonly electricConductivity: number;
  /** 吸水 */
  readonly absorbency: number;
}

/** 材料定义。name 和 debugColor 只给人和 view 看，规律读不到。 */
export interface MaterialDef {
  readonly name: string;
  /** 调试渲染颜色，RGB 各 0..1 */
  readonly debugColor: readonly [number, number, number];
  readonly props: MaterialProps;
}

/** 材料编号 = MATERIALS 的下标。部位点上存的是这个编号。 */
export const MaterialId = {
  wood: 0,
  iron: 1,
  stone: 2,
} as const;

export const MATERIALS: readonly MaterialDef[] = [
  {
    name: 'wood',
    debugColor: [0.72, 0.5, 0.28],
    props: { flammability: 1, thermalConductivity: 0.1, electricConductivity: 0, absorbency: 0.5 },
  },
  {
    name: 'iron',
    debugColor: [0.55, 0.6, 0.68],
    props: { flammability: 0, thermalConductivity: 1, electricConductivity: 1, absorbency: 0 },
  },
  {
    // 地面、墙、桥墩用。不可燃、不导电，免得以后有了电的规律时整块地面导电。
    name: 'stone',
    debugColor: [0.34, 0.38, 0.35],
    props: { flammability: 0, thermalConductivity: 0.3, electricConductivity: 0, absorbency: 0.1 },
  },
];

// 夹具使用的四个属性列和一个标签。
export const definitions = {
  attributes: ['heat', 'wetness', 'charge', 'flammability'].map(name => ({ name, default: 0 })),
  tags: ['burning'],
  materials: MATERIALS.map(m => ({
    name: m.name, values: [0, 0, 0, m.props.flammability], tags: [], modifiers: [],
  })),
  modifiers: [],
};
