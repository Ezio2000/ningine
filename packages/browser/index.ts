import { run } from '@ningine/player';
import type { App, CompiledProject, PlayerOptions } from '@ningine/player';
import { createBrowserPlatform } from './platform';

let app: App | undefined;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;

async function start() {
  const response = await fetch('./project.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('项目加载失败 ' + response.status);
  const project: CompiledProject = await response.json();
  const query = new URLSearchParams(location.search);
  const options: PlayerOptions = { scene: query.get('scene') };
  if (query.get('renderer') !== 'none') {
    const { webGLRenderer } = await import('@ningine/renderer-webgl');
    const host = document.querySelector<HTMLElement>('#app');
    if (!host) throw new Error('找不到渲染容器 #app');
    options.renderer = webGLRenderer(host, reportFailure);
  }
  const player = await run(createBrowserPlatform(reportFailure), project, options);
  app = player;
  const scenes = document.querySelector('nav')!;
  for (const scene of project.scenes) {
    const link = document.createElement('a');
    const params = new URLSearchParams(query);
    params.set('scene', scene.name);
    link.href = '?' + params;
    link.textContent = scene.name;
    if (scene.name === player.scene) link.setAttribute('aria-current', 'page');
    scenes.append(link);
  }
  pause.addEventListener('click', () => {
    player.paused = !player.paused;
    pause.textContent = player.paused ? '继续' : '暂停';
  });
  (globalThis as { __ningine?: App }).__ningine = player;
}

function reportFailure(error: unknown): void {
  app?.destroy();
  pause.disabled = true;
  console.error(error);
  document.querySelector('details')!.open = true;
  document.querySelector('#debug')!.textContent = String(error);
}

window.addEventListener('pagehide', event => {
  if (!event.persisted) app?.destroy();
});
document.querySelector('#restart')!.addEventListener('click', () => location.reload());
start().catch(reportFailure);
