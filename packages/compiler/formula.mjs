// 仅在编译时解析。属性引用立即解析为 ID，运行时不查名字。
const arity = new Map(Object.entries({
  min: 2, max: 2, clamp: 3, sin: 1, cos: 1, tan: 1, atan2: 2, exp: 1, log: 1, pow: 2,
}));
export const reserved = new Set(['self', 'target', ...arity.keys()]);

export function parseFormula(source, resolve, fail, forbidSource = false) {
  if (typeof source === 'number') return source;
  let offset = 0;
  const token = /\s*(?:((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|(.))/y;
  let word, at;
  function error(message) {
    fail(`公式第 ${at + 1} 字符 ${message} (${source})`);
  }
  function next() {
    token.lastIndex = offset;
    const match = token.exec(source);
    word = match ? match[1] ?? match[2] ?? match[3] : '';
    offset = match ? token.lastIndex : source.length;
    at = offset - word.length;
  }
  function expect(value) {
    if (word !== value) error('需要 ' + value);
    next();
  }
  function primary() {
    const name = word;
    if (name === '(') {
      next();
      const value = sum();
      expect(')');
      return value;
    }
    if (name === '-' || name === '+') {
      next();
      const value = primary();
      return name === '-' ? { op: 'neg', args: [value] } : value;
    }
    if (/^[.0-9]/.test(name)) {
      if (!Number.isFinite(Number(name))) error('无效数值');
      next();
      return Number(name);
    }
    if (name === 'self' || name === 'target') {
      if (forbidSource && name === 'self') error('跨点 Once 不能依赖 self');
      next();
      expect('.');
      const id = resolve(word, error);
      next();
      return { [name]: id };
    }
    if (!arity.has(name)) error('需要数值、属性引用或已知函数，得到 ' + name);
    next();
    expect('(');
    const args = [];
    if (word !== ')') {
      args.push(sum());
      while (word === ',') {
        next();
        args.push(sum());
      }
    }
    if (args.length !== arity.get(name)) error(name + ' 参数数量错误');
    expect(')');
    return { op: name, args };
  }
  function binary(read, a, b) {
    let value = read();
    while (word === a || word === b) {
      const op = word;
      next();
      value = { op, args: [value, read()] };
    }
    return value;
  }
  const product = () => binary(primary, '*', '/');
  const sum = () => binary(product, '+', '-');
  next();
  const result = sum();
  if (word) error('多余字符 ' + word);
  return result;
}
