// 模拟的固定节拍。改这里任何一个数，确定性校验码都会变。

/** 物理每秒步数 */
export const PHYSICS_HZ = 60;
/** 每多少个物理步跑一次规律步（60 / 6 = 每秒 10 次） */
export const PHYSICS_STEPS_PER_RULE_STEP = 6;
/** 规律每秒步数 */
export const RULE_HZ = PHYSICS_HZ / PHYSICS_STEPS_PER_RULE_STEP;

/** 一个物理步的时长（秒） */
export const PHYSICS_DT = 1 / PHYSICS_HZ;
/** 一个规律步的时长（秒） */
export const RULE_DT = 1 / RULE_HZ;

/** 重力加速度，沿 Y 轴（Y 向上） */
export const GRAVITY_Y = -9.81;
