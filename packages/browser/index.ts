import { run } from '@ningine/player';
import type { App, CompiledProject, RendererFactory } from '@ningine/player';
import { createBrowserPlatform } from './platform';

const nav = document.querySelector('nav')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const debug = document.querySelector('#debug')!;
const platform = createBrowserPlatform(reportFailure);
const browser = globalThis as { __ningine?: App };
let app: App | undefined;
let project: CompiledProject | undefined;
let renderer: RendererFactory | undefined;
let selected: string | undefined;

async function loadProject(): Promise<CompiledProject> {
  const response = await fetch('./project.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('项目加载失败 ' + response.status);
  const data: CompiledProject = await response.json();
  const host = document.querySelector<HTMLElement>('#app');
  if (!host) throw new Error('找不到渲染容器 #app');
  if (!renderer && host.dataset.renderer !== 'none') {
    const { webGLRenderer } = await import('@ningine/renderer-webgl');
    renderer = webGLRenderer(host, reportFailure);
  }
  nav.replaceChildren(...data.scenes.map(({ name }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.scene = name;
    button.textContent = name;
    button.addEventListener('click', () => {
      if (app?.scene !== name) void openScene(name);
    });
    return button;
  }));
  return data;
}

function stop() {
  const old = app;
  app = undefined;
  delete browser.__ningine;
  old?.destroy();
}

// 首次加载、切换和重新开始共用同一入口。只替换模拟和渲染实例，保留页面及项目数据。
async function openScene(name?: string) {
  if (restart.disabled) return;
  restart.disabled = pause.disabled = true;
  const paused = app?.paused ?? false;
  selected = name;
  try {
    stop();
    project ??= await loadProject();
    const next = await run(platform, project, { scene: name, renderer });
    next.paused = paused;
    app = next;
    browser.__ningine = next;
    selected = next.scene;
    for (const button of nav.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.scene === selected));
    }
    debug.textContent = selected;
    pause.textContent = paused ? '继续' : '暂停';
    pause.disabled = false;
  } catch (error) {
    reportFailure(error);
  } finally {
    restart.disabled = false;
  }
}

function reportFailure(error: unknown): void {
  stop();
  pause.disabled = true;
  console.error(error);
  document.querySelector('details')!.open = true;
  debug.textContent = String(error);
}

pause.addEventListener('click', () => {
  if (!app) return;
  app.paused = !app.paused;
  pause.textContent = app.paused ? '继续' : '暂停';
});
restart.addEventListener('click', () => {
  // 失败后允许重新获取修正过的项目数据。
  if (!app) project = undefined;
  void openScene(selected);
});
window.addEventListener('pagehide', event => {
  if (!event.persisted) stop();
});
void openScene();
