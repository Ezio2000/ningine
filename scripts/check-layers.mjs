// 分层检查 + sim 确定性检查。
//   node scripts/check-layers.mjs [src 目录，默认 ./src]
//
// 分层（下层不 import 上层）：
//   platform → data → sim → game → view → app（装配）
// 在这个通用规则之上，还有更严的几条：
//   - platform 只能 import platform
//   - data 只能 import data
//   - sim 只能 import sim 和 data；Rapier 只允许出现在 sim/physics.ts
//   - view 对 sim 只能 `import type`（view 只读 sim，拿不到任何能修改它的函数）
//   - 第三方包：只有 sim/physics.ts 可以用 Rapier，只有 view 可以用 ogl
//
// 确定性（只查 data 和 sim）：
//   - Math 只允许 sqrt / abs / min / max / floor / fround / imul（规范保证结果精确）
//   - 不允许 ** 运算符（等价于 Math.pow，各引擎结果可能差最后一位）
//   - 不允许 Date、performance、定时器等真实时间来源
//
// 实现是基于文本的（先去掉注释和字符串内容再匹配），不是完整的语法分析。
// 已知局限：正则字面量里如果含有引号或 //，可能干扰判断。

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '../src'));

const LAYERS = ['platform', 'data', 'sim', 'game', 'view', 'app'];

// 每层允许 import 的层。没有列在这里的层按“不能 import 比自己高的层”处理。
const ALLOWED_LAYERS = {
  platform: ['platform'],
  data: ['data'],
  sim: ['sim', 'data'],
};

const RAPIER = '@dimforge/rapier3d-deterministic';
const RAPIER_ONLY_FILE = 'sim/physics.ts';
const ALLOWED_PACKAGES = {
  sim: [RAPIER],
  view: ['ogl'],
};

const DETERMINISTIC_LAYERS = ['data', 'sim'];
const ALLOWED_MATH = ['sqrt', 'abs', 'min', 'max', 'floor', 'fround', 'imul'];
const BANNED_GLOBALS = ['Date', 'performance', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'queueMicrotask'];

/**
 * 去掉注释；blankStrings 为 true 时把字符串内容也替换成空格。
 * 保留所有换行，所以行号不变。
 */
function strip(source, blankStrings) {
  let out = '';
  let i = 0;
  const n = source.length;
  const blank = (text) => text.replace(/[^\n]/g, ' ');

  function readString(quote) {
    let j = i + 1;
    while (j < n && source[j] !== quote) {
      if (source[j] === '\\') j++;
      if (quote !== '`' && source[j] === '\n') break;
      j++;
    }
    const text = source.slice(i, j + 1);
    out += blankStrings ? quote + blank(text.slice(1, -1)) + quote : text;
    i = j + 1;
  }

  while (i < n) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      i = end === -1 ? n : end;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      out += blank(source.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'" || c === '`') {
      readString(c);
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function listFiles(dir) {
  const files = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...listFiles(path));
    else if (/\.(ts|tsx|mts|js|mjs)$/.test(name)) files.push(path);
  }
  return files;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const posix = (path) => path.split(sep).join('/');

/** 找出文件里所有的 import / export ... from / import() / require() */
function findImports(code) {
  const found = [];
  const patterns = [
    // import ... from 'x' / export ... from 'x'
    { regex: /\b(import|export)\s+(type\s+)?(?:[\w*${}\s,]+?)\s*from\s*(['"])([^'"\n]+)\3/g, spec: 4, typeOnly: 2 },
    // import 'x'
    { regex: /\bimport\s*(['"])([^'"\n]+)\1/g, spec: 2 },
    // import('x') / require('x')
    { regex: /\b(?:import|require)\s*\(\s*(['"`])([^'"`\n]+)\1/g, spec: 2 },
  ];
  for (const { regex, spec, typeOnly } of patterns) {
    for (const match of code.matchAll(regex)) {
      found.push({
        specifier: match[spec],
        typeOnly: typeOnly !== undefined && match[typeOnly] !== undefined,
        line: lineOf(code, match.index),
      });
    }
  }
  return found;
}

const packageName = (specifier) =>
  specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];

const violations = [];
const files = listFiles(srcRoot);

for (const file of files) {
  const rel = posix(relative(srcRoot, file));
  const layer = rel.split('/')[0];
  const report = (line, message) => violations.push(`src/${rel}:${line}  ${message}`);

  if (!LAYERS.includes(layer)) {
    report(1, `不属于任何一层（src 下只能有 ${LAYERS.join(' / ')}）`);
    continue;
  }

  const source = readFileSync(file, 'utf8');

  // ---- 分层 ----
  for (const { specifier, typeOnly, line } of findImports(strip(source, false))) {
    if (specifier.startsWith('.')) {
      const target = posix(relative(srcRoot, resolve(dirname(file), specifier)));
      const targetLayer = target.split('/')[0];
      if (target.startsWith('..') || !LAYERS.includes(targetLayer)) {
        report(line, `import 了 src 之外的文件 "${specifier}"`);
        continue;
      }
      const allowed = ALLOWED_LAYERS[layer] ?? LAYERS.slice(0, LAYERS.indexOf(layer) + 1);
      if (!allowed.includes(targetLayer)) {
        report(line, `${layer} 层不能 import ${targetLayer} 层（"${specifier}"）`);
      } else if (layer === 'view' && targetLayer === 'sim' && !typeOnly) {
        report(line, `view 对 sim 只能用 import type（"${specifier}"）`);
      }
    } else {
      const name = packageName(specifier);
      if (!(ALLOWED_PACKAGES[layer] ?? []).includes(name)) {
        report(line, `${layer} 层不能 import 包 "${name}"`);
      } else if (name === RAPIER && rel !== RAPIER_ONLY_FILE) {
        report(line, `Rapier 只能在 src/${RAPIER_ONLY_FILE} 里 import`);
      }
    }
  }

  // ---- 确定性 ----
  if (DETERMINISTIC_LAYERS.includes(layer)) {
    const code = strip(source, true);
    const mathRegex = new RegExp(`\\bMath\\b(?!\\s*\\.\\s*(?:${ALLOWED_MATH.join('|')})\\b)(\\s*\\.\\s*\\w+)?`, 'g');
    for (const match of code.matchAll(mathRegex)) {
      const what = match[1] ? `Math${match[1].replace(/\s/g, '')}` : 'Math（只能直接写 Math.xxx 调用）';
      report(lineOf(code, match.index), `确定性：不允许 ${what}，只允许 Math.${ALLOWED_MATH.join(' / ')}`);
    }
    for (const match of code.matchAll(/\*\*=?/g)) {
      report(lineOf(code, match.index), '确定性：不允许 ** 运算符（等价于 Math.pow）');
    }
    const globalsRegex = new RegExp(`(?<![.\\w$])(?:${BANNED_GLOBALS.join('|')})\\b`, 'g');
    for (const match of code.matchAll(globalsRegex)) {
      report(lineOf(code, match.index), `确定性：不允许使用 ${match[0]}（真实时间）`);
    }
  }
}

if (violations.length > 0) {
  console.error(`分层检查失败，${violations.length} 处违规：\n`);
  for (const violation of violations) console.error('  ' + violation);
  process.exit(1);
}
console.log(`分层检查通过：检查了 ${files.length} 个文件，没有违规 import，data / sim 里没有不确定的 API。`);
