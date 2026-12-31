/** 后台 API 响应类型（与后端 /api/modules 的 moduleOverview 输出对齐）。 */
export interface ModuleRow {
  id: string;
  title: string;
  group: string;
  description: string;
  since: string;
  commands: string[];
  apiPatterns: string[];
  tabs: string[];
  scripts: string[];
  settingsKeys: string[];
  tables: string[];
  counts: Record<string, number>;
}

export interface ModulesApiResponse {
  ok: boolean;
  modules: ModuleRow[];
  totals: Record<string, number>;
  errors: string[];
}
