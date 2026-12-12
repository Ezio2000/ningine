import type { CompiledProject } from '@ningine/core';

export function readProject(directory: string): Record<string, string>;
export function compileProject(files: Readonly<Record<string, string>>): CompiledProject;
