// Stereo loops, edited across the wrap. A title stays with the clip in the asset browser.
const loop = (file, title) => ({ src: 'audio/' + file + '.mp3', title });
export const MUSIC = {
  lanterns: loop('lanterns', '山河灯火'),
  meadow: loop('meadow', '溪畔初晴'),
  blossom: loop('blossom', '花落长桥'),
  highland: loop('highland', '逐风原'),
  marsh: loop('marsh', '听雨泽'),
  frost: loop('frost', '冰镜微光'),
  ember: loop('ember', '山腹余烬'),
  sky: loop('sky', '浮岛行云'),
  crown: loop('crown', '古树守灯'),
  rally: loop('rally', '列阵 · 疾步'),
  surge: loop('surge', '列阵 · 惊涛'),
  ascend: loop('ascend', '列阵 · 凌霄'),
  warden: loop('warden', '守卫降临'),
  camp: loop('camp', '灵野 · 营地'),
  skirmish: loop('skirmish', '灵野 · 交锋'),
  giant: loop('giant', '灵野 · 大家伙'),
};

export const AMBIENCE = {
  brook: loop('brook', '浅溪与飞鸟'),
  grove: loop('grove', '风过花林'),
  ridge: loop('ridge', '山脊长风'),
  rain: loop('rain', '雨落水泽'),
  alpine: loop('alpine', '雪岭松涛'),
  lava: loop('lava', '熔岩与火星'),
};
