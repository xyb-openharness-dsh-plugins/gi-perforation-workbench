# 变更记录

只增不删；每条写清"改了什么 + 为什么 + 用户可见结果"。版本号与 VERSION、package.json 三处必须一致。

## 0.2.0 — 2026-12-01

- 升级 GBS 级交互式统一多维评分与 5 步急诊闭环：顶栏新增「🚑 急诊医生接手卡」30 秒 5 宫格交接弹窗；「治疗路径」新增 4 大干预路径卡片与 6 维对比表（`EMERGENCY_SURGERY` / `ENDOSCOPIC_OTSC_STENT` / `PERCUTANEOUS_DRAIN_NPO` / `ANTI_VEGF_WASHOUT`）；「应急医院和医生」支持按救治分组（`gi_surg_er` / `interv_drain` / `icu_sepsis`）、TOP 1–3 拖拽/上下调序、首选送医标记与防送错医院救治能力强制打勾门禁。
- 「安全专护」新增统一多维评分与实时试算（`care/scores_unified`）：Boey 穿孔手术风险、qSOFA + 腹膜炎全身感染负荷、现场禁忌与抗 VEGF 洗脱天数三评分同源共享变量，支持手工实时试算与急诊口述录入，缺项严格显示 `待补`，不伪造 0 分；持久化至本机 SQLite `app_setting`（本 schema 无 `profile_facts`）与 `lab_results`。
- 用户可见结果：急诊现场 30 秒交接、路径对比一目了然、送医对象可排序并设首选；评分为算术对照，不替代医生诊断。

## 0.1.0 — 2026-11-28

- 由社区脚手架 dsh-wb-cli@1.10.0-rc.64 (a1d1dc5+dirty) 初始化，仅有注册骨架与健康接口，无业务功能。
