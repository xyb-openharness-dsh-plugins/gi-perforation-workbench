/**
 * 消化道穿孔（CX-009 · 小护胃宝 GiPerfPal）医学阈值与安全红线纯函数
 * 仅做客观分流提示（返回 { level, why }），不做医疗诊断或手术/处方裁定。
 */

export const WASHOUT_MIN_DAYS = 28
export const LACTATE_WATCH = 2.0
export const LACTATE_CRITICAL = 4.0
export const NRS_MODERATE = 4
export const NRS_SEVERE = 7

/**
 * 抗血管生成药物洗脱窗与永久停药红线判定
 * @param {number|null|undefined} daysSinceLastDose 末次抗血管生成给药距今天数
 * @param {boolean} hasPerforationHistory 是否存在消化道穿孔病史
 */
export function classifyAntiAngiogenicWashout(daysSinceLastDose, hasPerforationHistory = false) {
  if (hasPerforationHistory === true) {
    return {
      level: 'permanent_stop',
      why: '存在消化道穿孔病史：按安全红线必须永久停用抗血管生成药物，严禁重启',
    }
  }
  const days = Number(daysSinceLastDose)
  if (daysSinceLastDose === null || daysSinceLastDose === undefined || daysSinceLastDose === '' || !Number.isFinite(days) || days < 0) {
    return {
      level: 'unknown',
      why: '末次抗血管生成给药距今天数缺失或无效，需人工核对用药记录',
    }
  }
  if (days < WASHOUT_MIN_DAYS) {
    return {
      level: 'washout_block',
      why: `距末次抗血管生成给药仅 ${days} 天（<${WASHOUT_MIN_DAYS}天洗脱窗），择期手术/介入出血与瘘风险显著升高`,
    }
  }
  return {
    level: 'washout_met',
    why: `距末次抗血管生成给药已满 ${days} 天（≥${WASHOUT_MIN_DAYS}天洗脱窗），具体手术时机仍须由外科与肿瘤科确认`,
  }
}

/**
 * 血乳酸（Lactate）低灌注/缺血客观阈值提示
 * @param {number|null|undefined} val mmol/L
 */
export function classifyLactateAlert(val) {
  const n = Number(val)
  if (val === null || val === undefined || val === '' || !Number.isFinite(n) || n < 0) {
    return { level: 'unknown', why: '血乳酸数值缺失或无效' }
  }
  if (n >= LACTATE_CRITICAL) {
    return { level: 'critical', why: `血乳酸 ${n} mmol/L（≥${LACTATE_CRITICAL}）：重度低灌注/休克高危客观阈值，需立即急诊/ICU复测与复苏评估` }
  }
  if (n > LACTATE_WATCH) {
    return { level: 'watch', why: `血乳酸 ${n} mmol/L（>${LACTATE_WATCH}）：提示组织低灌注或肠管缺血风险，需连续复测` }
  }
  return { level: 'normal', why: `血乳酸 ${n} mmol/L（≤${LACTATE_WATCH}）：在常规关注阈值内` }
}

/**
 * 腹痛 NRS 评分与腹膜刺激征红线提示
 * @param {number|null|undefined} val 0-10
 * @param {boolean} hasPeritonealSigns 是否伴板状腹/压痛反跳痛等腹膜刺激征
 */
export function classifyPainNrs(val, hasPeritonealSigns = false) {
  if (hasPeritonealSigns === true) {
    return { level: 'urgent_npo', why: '合并腹膜刺激征（板状腹/压痛反跳痛）：立即触发 NPO 绝对禁食禁水与急诊外科核查提示' }
  }
  const n = Number(val)
  if (val === null || val === undefined || val === '' || !Number.isFinite(n) || n < 0 || n > 10) {
    return { level: 'unknown', why: '腹痛 NRS 评分缺失或超出 0–10 范围' }
  }
  if (n >= NRS_SEVERE) {
    return { level: 'urgent_npo', why: `腹痛 NRS ${n} 分（≥${NRS_SEVERE} 分重度剧痛）：立即触发 NPO 绝对禁食禁水与急诊外科核查提示` }
  }
  if (n >= NRS_MODERATE) {
    return { level: 'watch', why: `腹痛 NRS ${n} 分（${NRS_MODERATE}–6 分中度疼痛）：需密切观察腹征变化，禁自行服止痛药掩盖体征` }
  }
  return { level: 'mild', why: `腹痛 NRS ${n} 分（<${NRS_MODERATE} 分轻度）：继续按医嘱观察` }
}
