// 编译器和模拟内核的边界。只含可 JSON 往返的数据，所有引用已解析成下标。
import type { ObjectDesc, SceneData } from './sceneTypes';

export interface Attribute {
  name: string;
  default: number;
  min?: number;
  max?: number;
}

export interface Binding {
  values: readonly number[];
  tags: readonly number[];
  modifiers: readonly number[];
}

export type Operand = number | { self: number } | { target: number };
export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { tag: number; exists: boolean }
  | { attribute: number; op: '<' | '<=' | '==' | '!=' | '>' | '>='; value: Operand };

export type Effect =
  | { type: 'RemovePoint' }
  | { type: 'AddTag' | 'RemoveTag'; tag: number }
  | { type: 'SetAttribute' | 'AddAttribute' | 'SubtractAttribute'; attribute: number; value: Operand; perSecond: boolean };

export interface Modifier {
  target: 'Self' | 'Connected' | { radius: number };
  requirements: Condition[];
  targetRequirements: Condition[];
  effects: Effect[];
}

export interface Definitions {
  attributes: readonly Attribute[];
  tags: readonly string[];
  materials: readonly (Binding & { name: string })[];
  modifiers: readonly Modifier[];
}

export interface CompiledProject {
  version: 1;
  definitions: Definitions;
  prefabs: Record<string, ObjectDesc>;
  scenes: SceneData[];
  presentation: {
    colors: string[];
    styles: { condition: Condition; color: string }[];
  };
}
