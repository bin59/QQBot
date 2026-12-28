/** 老库补列、数据回填与旧 JSON 迁移：按职责拆开，统一由此出口重新导出。 */
export * from './migrate/columns';
export * from './migrate/backfill';
export * from './migrate/legacy';
