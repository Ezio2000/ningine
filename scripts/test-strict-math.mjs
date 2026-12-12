// Sun fdlibm 5.3, IEEE entry points, clang -O0 -fno-builtin -fno-strict-aliasing -ffp-contract=off.
// Lines contain function, binary64 argument(s) and reference result, most significant byte first.
import { readFileSync } from 'node:fs';
import { StrictMath } from '../dist/test/core.mjs';

const input = hex => Buffer.from(hex, 'hex').readDoubleBE();
const lines = readFileSync(new URL('../tests/strictMath.txt', import.meta.url), 'utf8').trim().split('\n');
const bits = Buffer.alloc(8);
for (const line of lines) {
  const [name, ...args] = line.split(' ');
  const expected = args.pop();
  const result = StrictMath[name](...args.map(input));
  bits.writeDoubleBE(result);
  const actual = Number.isNaN(result) ? '7ff8000000000000' : bits.toString('hex');
  if (actual !== expected) throw new Error(`${name}(${args}) expected ${expected}, got ${actual}`);
}
console.log('StrictMath ✓', lines.length);
