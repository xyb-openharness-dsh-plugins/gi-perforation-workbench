# Schema 冻结契约（小护胃宝 GiPerfPal · 消化道穿孔 GI Perforation · CX-009）

- 冻结迁移文件：`schema/0001_initial.sql`
- 全量镜像文件：`schema/schema.sql`
- SHA-256：`159bf36a3d52cb2929be3cd659964aaee80d6f15f5829976543d4aa1fae9c111`
- 冻结日期：`2026-11-28`

## 不可变契约

1. `0001_initial.sql` 冻结后禁止原地修改，后续变更只能新增 `0002_*.sql` 增量迁移。
2. `schema/schema.sql` 必须与 `schema/0001_initial.sql` 保持逐字节一致。
3. 全库 17 张表严禁出现任何判读类、风险分层推算类、手术决策推算类或入选资格类列名（零 `diagnosis` / `risk_level` / `eligible`）；突发刀割样腹痛、板状腹、立位腹平片/CT膈下游离气体、NPO 禁食禁水 + 胃肠减压与穿孔后永久停用抗血管生成药物/择期手术 ≥28 天洗脱窗双红线仅原话照录与客观测量。
4. 所有私密敏感表均带 `is_private` 字段（`feelings_logs` 缺省为 `1`），看板摘要 / 复诊导出 / AI 对话上下文三出口共享 `lib/privacy.mjs` 强制隔离。
