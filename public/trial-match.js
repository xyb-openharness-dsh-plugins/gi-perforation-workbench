/* CX-009 · 消化道穿孔（GI Perforation）临床试验粗筛纯函数（小护胃宝 GiPerfPal · 仅展示层计算）
 * 红线约束：
 *   1. 判据只来自快照真实字段（title/conditions/studyType/overallStatus/hasChinaSite/healthyVolunteers）；未结构化项标 '?' 不进已对照分母；
 *   2. 可对照项不足 2 条不出百分数（pct = null，归入「需补充信息」）；
 *   3. 待确认（'?'）按 0 符合计，不进已对照分母；
 *   4. 受试人群红线：健康志愿者 / 预防性疫苗试验一律判「硬性条件不满足」（pct: 0, tier: '硬性条件不满足'）；
 *   5. 符合度 pct 只在展示层计算，不称"入选资格"或"疗效预测"；
 *   6. 登记状态一律标注「未核实，以官方登记页与主诊医生为准 · 快照 2026-11-28」。
 */
;(function (global) {
  'use strict'

  var RELEVANT = /perforat|gi\s+perforat|gastrointestinal\s+perforat|peptic\s+ulcer|colorectal|gastric|lymphoma|intra-?abdominal\s+infect|enteral\s+nutrition|stoma|anastomo|消化道穿孔|胃肠穿孔|腹腔感染|肠内营养|造口|结直肠|胃癌|淋巴瘤/i

  function items(facts, prefs) {
    var out = []
    var title = String((facts && (facts.fullTitle || facts.title)) || '')
    var conds = Array.isArray(facts && facts.conditions) ? facts.conditions.join(' / ') : String((facts && facts.conditions) || '')
    var haystack = title + ' ' + conds
    var rawType = String((facts && (facts.rawStudyType || facts.studyType)) || '')
    var status = String((facts && (facts.overallStatus || facts.status)) || '')
    var hasChina = Boolean(facts && facts.hasChinaSite)
    var prefType = prefs && prefs.type ? String(prefs.type) : 'all'
    var prefRegion = prefs && prefs.region ? String(prefs.region) : 'all'
    var prefPhase = prefs && prefs.phase ? String(prefs.phase) : 'all'
    var hasPerfHistory = Boolean(prefs && prefs.hasPerforationHistory)

    /* ① 疾病相关性（硬性条件） */
    var relOk = Boolean(facts && facts.isGiPerforationSpecific) || RELEVANT.test(haystack)
    out.push({
      state: relOk ? '✓' : '✕',
      label: '与本台疾病或肿瘤围手术/营养支持相关（消化道穿孔 / 腹腔感染 / 胃肠肿瘤营养与造口）',
      hard: true,
      got: '题目「' + (title.length > 48 ? title.slice(0, 48) + '…' : title) + '」',
      req: '登记题目或适应症字段包含消化道穿孔、腹腔感染、胃肠肿瘤或肠内营养/造口相关词条'
    })

    /* ①b 受试人群红线：健康志愿者 / 预防性疫苗试验硬性排除 */
    var healthyPop = Boolean(facts && facts.healthyVolunteers) ||
      /healthy\s+(volunteer|participant|female|male|adult|child|subject|women|men)s?|健康(人群|志愿者|受试者)/i.test(haystack + ' ' + title)
    var prophVaccine = /vaccin|疫苗/i.test(haystack + ' ' + title) &&
      (/preventive|prophylactic|immunogenicity|phase\s*1\s*healthy|预防性|免疫原性/i.test(haystack + ' ' + title) || String(facts && facts.primaryPurpose || '').toUpperCase() === 'PREVENTION') &&
      !/perforat|腹腔感染/i.test(title)
    if (healthyPop || prophVaccine) {
      out.push({
        state: '✕',
        label: '受试人群为消化道穿孔/肿瘤患者（非健康志愿者 / 预防性疫苗试验）',
        hard: true,
        got: healthyPop ? '题目/入排字段提示：面向健康志愿者（Healthy Volunteer）' : '题目/目的字段提示：预防性疫苗（Preventive Vaccine）研究',
        req: '健康志愿者或预防性疫苗试验不适用于消化道穿孔及肿瘤治疗/营养过渡患者（硬性排除）'
      })
    }

    /* ①c 抗血管生成警示（穿孔病史红线提示，不自动判死但显式标出） */
    if (hasPerfHistory && /bevacizumab|ramucirumab|apatinib|lenvatinib|regorafenib|vegf|anti-?angiogen|贝伐珠单抗|雷莫西尤|阿帕替尼|仑伐替尼|抗血管/i.test(haystack)) {
      out.push({
        state: '✕',
        label: '抗血管生成药物既往穿孔安全核对',
        hard: false,
        got: '✕ 存在既往消化道穿孔史，多数抗血管生成试验将其列为硬性排除标准，请核对官方入排原文',
        req: '穿孔后按安全红线必须永久停用抗血管生成药物'
      })
    }

    /* ② 研究类型偏好 */
    if (prefType !== 'all') {
      var wantInterv = prefType === 'interventional'
      var isInterv = /INTERVENTIONAL|干预|介入/i.test(rawType)
      var isObs = /OBSERVATIONAL|观察/i.test(rawType)
      var typeKnown = isInterv || isObs
      out.push({
        state: !typeKnown ? '?' : ((wantInterv && isInterv) || (!wantInterv && isObs) ? '✓' : '✕'),
        label: '研究类型与偏好一致',
        hard: false,
        got: rawType ? '快照字段 studyType：「' + rawType + '」' : '快照未填 studyType（待核原登记页）',
        req: '建档偏好：' + (wantInterv ? '干预性研究（INTERVENTIONAL）' : '观察性研究（OBSERVATIONAL）')
      })
    } else if (rawType) {
      out.push({
        state: /INTERVENTIONAL|OBSERVATIONAL|干预|观察/i.test(rawType) ? '✓' : '?',
        label: '已登记明确研究类型',
        hard: false,
        got: '快照字段 studyType：「' + rawType + '」',
        req: '登记库具备明确研究类型字段'
      })
    }

    /* ③ 地区/中国中心偏好 */
    if (prefRegion === 'china') {
      out.push({
        state: hasChina ? '✓' : '✕',
        label: '登记信息含中国/港澳台研究中心',
        hard: false,
        got: hasChina ? '快照地区字段含中国/港澳台中心（待核实地开组状态）' : '快照地区字段未见中国中心',
        req: '建档偏好：优先查看含中国/港澳台中心的登记研究'
      })
    }

    /* ④ 临床阶段偏好（急性外科修补/抗感染 vs 术后营养过渡/造口还纳） */
    if (prefPhase === 'acute_repair') {
      var mAcute = /perforat|repair|laparoscop|intra-?abdominal|antibiotic|peritonitis|穿孔|修补|腹腔感染|腹膜炎|抗感染/i.test(haystack)
      out.push({
        state: mAcute ? '✓' : '?',
        label: '登记词条涉及穿孔修补、腹腔感染控制或急诊外科',
        hard: false,
        got: mAcute ? '标题/适应症含穿孔修补或腹腔抗感染词条' : '快照摘要未结构化标注急性外科修补阶段，标为待确认',
        req: '档案关注消化道穿孔急性期修补与腹腔感染控制，以方案原文为准'
      })
    } else if (prefPhase === 'nutrition_stoma') {
      var mNut = /enteral|tpn|nutrition|stoma|ileostomy|closure|reconstruct|肠内营养|造口|还纳|营养过渡/i.test(haystack)
      out.push({
        state: mNut ? '✓' : '?',
        label: '登记词条涉及肠内营养过渡（TPN→EN）或造口还纳/围手术康复',
        hard: false,
        got: mNut ? '标题/适应症含肠内营养、造口或围手术期康复词条' : '快照摘要未结构化标注营养过渡/造口阶段，标为待确认',
        req: '档案关注术后 TPN 向 EN 过渡或造口还纳评估期，以方案原文为准'
      })
    }

    /* ⑤ 招募状态 */
    if (status) {
      var activeSt = /RECRUITING|ENROLLING|NOT_YET_RECRUITING|招募中/i.test(status)
      var closedSt = /COMPLETED|TERMINATED|WITHDRAWN|SUSPENDED|已完成|已终止/i.test(status)
      out.push({
        state: activeSt ? '✓' : (closedSt ? '✕' : '?'),
        label: '登记状态为正在招募或即将招募',
        hard: false,
        got: '快照字段 overallStatus：「' + status + '」（登记状态，未实地核实）',
        req: '优先对照 RECRUITING / NOT_YET_RECRUITING 状态研究'
      })
    } else {
      out.push({
        state: '?',
        label: '登记状态为正在招募或即将招募',
        hard: false,
        got: '快照未附招募状态字段',
        req: '需赴官方登记页确认当前招募状态'
      })
    }

    return out
  }

  function matchTrial(facts, prefs) {
    var ev = items(facts, prefs)
    var hardFail = ev.some(function (x) { return x.hard && x.state === '✕' })
    var checked = ev.filter(function (x) { return x.state !== '?' })
    var matched = checked.filter(function (x) { return x.state === '✓' })
    var unknown = ev.filter(function (x) { return x.state === '?' })
    var pct = null
    var tier = '需补充信息'

    if (hardFail) {
      pct = 0
      tier = '硬性条件不满足'
    } else if (checked.length < 2) {
      pct = null
      tier = '需补充信息'
    } else {
      pct = Math.round((matched.length / checked.length) * 100)
      if (pct >= 80 && !ev.some(function (x) { return x.state === '✕' })) tier = '字段都对得上'
      else if (pct >= 50) tier = '部分对得上'
      else tier = '需补充信息'
    }

    return {
      pct: pct,
      tier: tier,
      matchedCount: matched.length,
      checkedCount: checked.length,
      unknownCount: unknown.length,
      evidence: ev,
      honestyNote: '登记字段符合度不是入组资格；登记状态未核实，以官方登记页与主诊医生为准 · 快照 2026-11-28'
    }
  }

  global.TrialMatch = {
    matchTrial: matchTrial,
    items: items
  }
})(window)
