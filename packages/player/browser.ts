import type { CompiledProject } from '@ningine/core';
import { createBrowserPlatform } from './platform/browser';
import { run } from './run';

async function start() {
  const response = await fetch('./project.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('项目加载失败 ' + response.status);
  const project: CompiledProject = await response.json();
  const app = await run(createBrowserPlatform(reportFailure), project, new URLSearchParams(location.search).get('scene'));
  const scenes = document.querySelector('nav')!;
  for (const scene of project.scenes) {
    const link = document.createElement('a');
    link.href = '?scene=' + encodeURIComponent(scene.name);
    link.textContent = scene.name;
    if (scene.name === app.scene) link.setAttribute('aria-current', 'page');
    scenes.append(link);
  }
  const pause = document.querySelector('#pause')!;
  pause.addEventListener('click', () => {
    app.paused = !app.paused;
    pause.textContent = app.paused ? '继续' : '暂停';
  });
  (globalThis as { __ningine?: unknown }).__ningine = app;
}

function reportFailure(error: unknown): void {
  document.querySelector<HTMLButtonElement>('#pause')!.disabled = true;
  console.error(error);
  document.querySelector('details')!.open = true;
  document.querySelector('#debug')!.textContent = String(error);
}

document.querySelector('#restart')!.addEventListener('click', () => location.reload());
start().catch(reportFailure);
