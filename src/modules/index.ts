/**
 * 模块系统入口：清单查询、启动接线、架构一致性校验。
 *
 * 目标：后续每加一个功能模块，只需在 src/modules/catalog.ts 增加一条模块描述
 * （及对应命令 / API / tab / 脚本），由 tests/moduleArchitecture.test.ts 守门，
 * 不再需要同时改 6~8 个分散文件还容易漏登记。
 */
import { MODULES } from './catalog';
import type { FeatureModule, ModuleContext } from './types';

export type { FeatureModule, ModuleContext };
export { MODULES };

/** 按顺序注册全部模块命令（与旧 registerAllCommands 完全等价）。 */
export function registerAllModules(ctx: ModuleContext): void {
  for (const mod of MODULES) mod.register?.(ctx);
}

export function getModule(id: string): FeatureModule | undefined {
  return MODULES.find((item) => item.id === id);
}

/** 模块总览（供 GET /api/modules 与后台「模块总览」使用）。 */
export function moduleOverview() {
  return MODULES.map((mod) => ({
    id: mod.id,
    title: mod.title,
    description: mod.description ?? '',
    group: mod.group,
    since: mod.since ?? '',
    commands: mod.commands,
    apiPatterns: mod.apiPatterns,
    tabs: mod.tabs,
    scripts: mod.scripts,
    settingsKeys: mod.settingsKeys,
    tables: mod.tables,
    counts: {
      commands: mod.commands.length,
      apiPatterns: mod.apiPatterns.length,
      tabs: mod.tabs.length,
      scripts: mod.scripts.length,
      settingsKeys: mod.settingsKeys.length,
      tables: mod.tables.length,
    },
  }));
}

/** 静态一致性校验：重复 id / 重复命令 / 重复 tab / 重复脚本 / 重复路由前缀全部报出。 */
export function validateModuleCatalog(): string[] {
  const errors: string[] = [];
  const seen = new Map<string, Set<string>>();
  const check = (kind: string, key: string, owner: string): void => {
    const set = seen.get(kind) ?? new Set<string>();
    if (set.has(key)) errors.push(`${kind} 重复：${key}（${owner} 与已有模块冲突）`);
    set.add(key);
    seen.set(kind, set);
  };
  for (const mod of MODULES) {
    check('id', mod.id, mod.id);
    for (const cmd of mod.commands) check('command', cmd, mod.id);
    for (const tab of mod.tabs) check('tab', tab, mod.id);
    for (const script of mod.scripts) check('script', script, mod.id);
    for (const pattern of mod.apiPatterns) check('apiPattern', pattern, mod.id);
  }
  return errors;
}
