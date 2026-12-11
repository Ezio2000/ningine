// 状态哈希：用来校验不同设备、不同运行时上的模拟结果逐位一致。

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * 对 values 前 count 个 float32 的二进制位做 FNV-1a（32 位）。
 * 按“数值的位”逐字节处理，不受设备字节序影响。
 */
export function hashFloat32(values: Float32Array, count: number, seed: number = FNV_OFFSET): number {
  const bits = new Uint32Array(values.buffer, values.byteOffset, count);
  let h = seed >>> 0;
  for (let i = 0; i < count; i++) {
    const word = bits[i]!;
    h = Math.imul(h ^ (word & 0xff), FNV_PRIME);
    h = Math.imul(h ^ ((word >>> 8) & 0xff), FNV_PRIME);
    h = Math.imul(h ^ ((word >>> 16) & 0xff), FNV_PRIME);
    h = Math.imul(h ^ (word >>> 24), FNV_PRIME);
  }
  return h >>> 0;
}

/** 8 位十六进制字符串 */
export function hashToHex(hash: number): string {
  return (hash >>> 0).toString(16).padStart(8, '0');
}
