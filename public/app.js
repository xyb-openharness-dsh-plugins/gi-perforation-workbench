/* 小护胃宝 GiPerfPal · 消化道穿孔（GI Perforation · CX-009）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 <= 2，目标 0）；
 *  2. 3 大随访指标分组 + 3D 翻转卡 + 5 刻度一图秀（padR = 188 >= 168、末端标签完整不截断、顶部 4 泳道错行排布、开关泳道不改 path[d] 坐标、离散指标 chartMode:'dots' 不连折线）；
 *  3. 双红线：疑似穿孔绝对 NPO 禁食禁水/禁灌肠泻药止痛药 + 穿孔后永久停用抗血管生成药/择期手术≥28天洗脱窗；
 *  4. 临床试验走 window.TrialMatch（健康志愿者/预防性疫苗硬排除 pct: 0, tier: '硬性条件不满足'）；私密记录走三出口隔离。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'clinical-sage', 'dawn-clarity', 'night-paper']

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: '双红线与状态卡', subs: [{ key: 'overview', label: '全景总览' }, { key: 'alerts', label: '双红线与待问提醒' }] },
    { key: 'metrics', label: '指标', sub: '3大分组与3D翻转卡', subs: [{ key: 'cards', label: '3组指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '感染灌注/营养与离散节点', subs: [{ key: 'chart', label: '多指标一图秀' }, { key: 'discrete', label: '离散节点轨（NRS/引流气腹）' }] },
    { key: 'treatment', label: '发作与治疗', sub: '4条泳道 · 穿孔修补与EN过渡', subs: [{ key: 'regimen_plan', label: '减压/抗感染/修补/EN泳道' }, { key: 'modality_cards', label: '四大干预路径与 6 维对比' }, { key: 'episodes', label: '穿孔发作与洗脱红线' }] },
    { key: 'care', label: '体征与影像', sub: '统一评分 · 腹膜刺激征 · 游离气体照录', subs: [{ key: 'scores_unified', label: '统一多维评分与实时试算' }, { key: 'signs_verbatim', label: '急性腹痛与板状腹照录' }, { key: 'imaging_verbatim', label: '立位腹平片/CT 气腹照录' }] },
    { key: 'trials', label: '临床试验', sub: '穿孔/腹腔感染/EN与造口粗筛', subs: [{ key: 'match', label: '试验粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '病历/用药/医院/解析', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用与停用药物' }, { key: 'hospitals', label: '应急医院和医生' }, { key: 'import', label: '本机文本抽取' }] },
    { key: 'visits', label: '外科MDT与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '外科/肿瘤MDT问题清单' }, { key: 'feelings', label: '私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'gip-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'regimen_plan',
      care: 'signs_verbatim',
      trials: 'match',
      records: 'docs',
      visits: 'prep'
    },
    sel: ['LACTATE', 'PCT', 'CRP', 'PAIN_NRS'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'all', region: 'all', phase: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 5,
    lastImportCandidates: [],
    hospGroupFilter: 'all',
    scoreMode: 'manual',
    scoreDraft: null,
    scoreSynced: true,
    voiceDraftText: '',
    dragHospId: null
  }

  function $(sel, root) { return (root || document).querySelector(sel) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-28', METRIC_DEFS: [], METRIC_GROUPS: [], TRIAL_STUDIES: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [], treatments: [], episodes: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var buckets = [prof.feelings, prof.labs, prof.episodes, prof.treatments, prof.visitPrep, prof.reports, prof.docs, prof.meds]
    var n = 0
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) n++
    }
    return n
  }

  function dayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return null
    var a = Date.parse(fromIso + 'T00:00:00'), b = Date.parse(toIso + 'T00:00:00')
    if (!isFinite(a) || !isFinite(b)) return null
    return Math.round((b - a) / 86400000)
  }

  function fmtNum(v, dec) {
    if (v == null || !isFinite(Number(v))) return '—'
    var n = Number(v)
    return dec != null ? n.toFixed(dec) : String(n)
  }

  function isDiscrete(def) {
    return Boolean(def && (def.discrete || def.chartMode === 'dots' || def.chartMode === 'discrete_node'))
  }

  function shortTitleOf(def) {
    if (!def) return ''
    return def.shortTitle || def.title
  }

  function rangeCutoff(rangeKey) {
    var today = data().TODAY || '2026-11-28'
    var ms = Date.parse(today + 'T00:00:00')
    if (rangeKey === '3m') return ms - 92 * 86400000
    if (rangeKey === '6m') return ms - 183 * 86400000
    if (rangeKey === '1y') return ms - 366 * 86400000
    return 0
  }

  function labsFor(prof, metricKey, rangeKey) {
    var rows = filterPublicRecords(prof.labs).filter(function (l) { return l.metricKey === metricKey && l.value != null })
    rows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) })
    var cut = rangeKey ? rangeCutoff(rangeKey) : 0
    if (cut > 0) {
      rows = rows.filter(function (l) {
        var ms = Date.parse(String(l.date || '').slice(0, 10) + 'T00:00:00')
        return isFinite(ms) && ms >= cut
      })
    }
    return rows
  }

  function deltaText(rows, def) {
    if (!rows || rows.length < 2) return '仅 1 次记录'
    var last = Number(rows[rows.length - 1].value)
    var prev = Number(rows[rows.length - 2].value)
    var d = last - prev
    if (!isFinite(d)) return '—'
    if (def && def.changeMode === 'pct' && prev !== 0) {
      var pct = (d / Math.abs(prev)) * 100
      return (pct >= 0 ? '较上次 +' : '较上次 ') + pct.toFixed(0) + '%'
    }
    return (d >= 0 ? '较上次 +' : '较上次 ') + d.toFixed(def ? def.decimals : 1) + ' ' + (def ? def.unit : '')
  }

  function statusTag(row, def) {
    if (!row || row.value == null) return '<span class="tag">待记录</span>'
    var v = Number(row.value)
    if (def && def.key === 'LACTATE' && v >= 4.0) return '<span class="tag warn">高危乳酸 ≥4.0</span>'
    if (def && def.key === 'LACTATE' && v > 2.0) return '<span class="tag warn">低灌注提示 &gt;2.0</span>'
    if (def && def.key === 'PAIN_NRS' && v >= 7) return '<span class="tag warn">重度剧痛 ≥7（NPO）</span>'
    if (def && def.key === 'ALB' && v < 30) return '<span class="tag warn">低蛋白 &lt;30</span>'
    if (row.refHigh != null && v > Number(row.refHigh)) return '<span class="tag warn">高于参考</span>'
    if (row.refLow != null && v < Number(row.refLow)) return '<span class="tag warn">低于参考</span>'
    return '<span class="tag ok">参考内</span>'
  }

  function swimColor(kind) {
    var map = {
      npo_ng: '#0284c7',
      abx_broad: '#b45309',
      surgery_repair: '#dc2626',
      nutrition_tpn_en: '#0f766e',
      other: '#475569'
    }
    return map[kind] || '#1f5a7a'
  }

  function courseKindLabel(kind) {
    var map = {
      npo_ng: 'NPO + 胃肠减压',
      abx_broad: '广谱抗感染（G-/厌氧菌）',
      surgery_repair: '急诊修补 / 造瘘与还纳评估',
      nutrition_tpn_en: 'TPN 向 EN 过渡',
      other: '其他支持'
    }
    return map[kind] || kind
  }

  function showToast(msg) {
    var t = $('#toast')
    if (!t) return
    t.textContent = msg
    t.classList.add('show')
    clearTimeout(showToast._timer)
    showToast._timer = setTimeout(function () { t.classList.remove('show') }, 2600)
  }

  function postAgentDraft(prompt) {
    var text = String(prompt || '').trim()
    if (!text) return
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'gi-perforation:agent-draft', prompt: text }, window.location.origin)
      }
    } catch {}
    var inp = $('#agent-input'), pane = $('#agent-pane')
    if (inp && pane) {
      pane.classList.remove('collapsed')
      inp.value = inp.value.trim() ? inp.value + '\n\n' + text : text
      inp.focus()
    }
    showToast('已将脱敏客观草稿填入 AI 输入框（只填不自动发送）')
  }

  function buildPublicSummaryDraft(prof) {
    var eps = filterPublicRecords(prof.episodes)
    var ep = eps[0] || {}
    var labs = filterPublicRecords(prof.labs)
    var latestBy = {}
    labs.forEach(function (l) { latestBy[l.metricKey] = l })
    var prep = filterPublicRecords(prof.visitPrep).filter(function (v) { return v.selectedForExport !== false })
    var lines = [
      '【小护胃宝 GiPerfPal 胃肠外科/肿瘤科复诊客观事实整理草稿（仅公开记录，不含私密记录）】',
      '档案：' + prof.name + (prof.ageYears ? '（' + prof.ageYears + '岁）' : '') + ' · ' + (prof.tag || ''),
      '肿瘤与用药背景：' + (prof.primaryTumorText || '未登记'),
      '穿孔发作要素：起病=' + (ep.onsetAt || '—') + '，NPO禁食=' + (ep.npoStartedAt || '—') +
        '，抗血管生成药=' + (ep.antiAngiogenicDrug || '无') +
        (ep.daysSinceLastDose != null ? '（末次距穿孔 ' + ep.daysSinceLastDose + ' 天）' : ''),
      '影像游离气体原文：' + (ep.imagingFreegasVerbatim || '未登记'),
      '最新关键指标：乳酸=' + fmtNum(latestBy.LACTATE && latestBy.LACTATE.value, 1) + ' mmol/L，PCT=' +
        fmtNum(latestBy.PCT && latestBy.PCT.value, 2) + ' ng/mL，CRP=' + fmtNum(latestBy.CRP && latestBy.CRP.value, 1) +
        ' mg/L，Alb=' + fmtNum(latestBy.ALB && latestBy.ALB.value, 1) + ' g/L',
      '待问清单：' + (prep.map(function (v, idx) { return (idx + 1) + '. ' + v.content }).join('；') || '无'),
      '请帮我把上述公开客观事实整理成简洁的外科/肿瘤 MDT 沟通提纲；不要做诊断、手术时机裁定或用药推荐。'
    ]
    return lines.join('\n')
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var last = rows.length ? rows[rows.length - 1] : null
    var flipped = Boolean(state.flipped[def.key])
    var valStr = last ? fmtNum(last.value, def.decimals) : '—'
    var dateStr = last ? last.date : '暂无记录'
    var refStr = last && (last.refLow != null || last.refHigh != null)
      ? ('参考 ' + (last.refLow != null ? last.refLow : '') + '–' + (last.refHigh != null ? last.refHigh : '') + ' ' + def.unit)
      : (def.note || '')

    var spark = ''
    if (rows.length >= 2) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals)
      var span = mx - mn || 1
      if (isDiscrete(def)) {
        var dots = rows.map(function (r, i) {
          var x = 14 + (i / (rows.length - 1)) * 152
          var y = 32 - ((Number(r.value) - mn) / span) * 22
          return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" fill="' + esc(def.color) + '"/>'
        }).join('')
        spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
      } else {
        var pts = rows.map(function (r, i) {
          var x = 8 + (i / (rows.length - 1)) * 164
          var y = 34 - ((Number(r.value) - mn) / span) * 26
          return x.toFixed(1) + ',' + y.toFixed(1)
        }).join(' ')
        spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><polyline fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" points="' + pts + '"/></svg>'
      }
    }

    var recentRows = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + esc(fmtNum(r.value, def.decimals)) + ' ' + esc(def.unit) + '</b></li>'
    }).join('')

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(def.title) + '</span>' + statusTag(last, def) + '</div>' +
          '<div class="fc-val"><strong>' + esc(valStr) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(dateStr) + ' · ' + esc(deltaText(rows, def)) + '</span><em>点击翻转明细 ↻</em></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><span class="fc-title">' + esc(def.title) + ' · 最近记录</span><em>正面 ↺</em></div>' +
          '<ul class="fc-list">' + (recentRows || '<li class="muted">暂无测量</li>') + '</ul>' +
          '<div class="fc-note">' + esc(refStr) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var eps = filterPublicRecords(prof.episodes)
    var ep = eps[0] || null
    var privCount = countPrivateRecords(prof)
    var anchorDays = dayDiff(prof.anchorDate, data().TODAY || '2026-11-28')
    var antiAngioBadge = ep && ep.antiAngiogenicDrug
      ? '<span class="tag warn">' + esc(ep.antiAngiogenicDrug) + ' · 穿孔后永久停用</span>'
      : '<span class="tag ok">既往穿孔史 · 严禁联用抗血管生成药</span>'

    if (sub === 'alerts') {
      var prep = filterPublicRecords(prof.visitPrep)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>消化道穿孔双安全红线与外科/MDT 待问提醒</h2><p>红线 1：NPO 绝对禁食禁水/禁灌肠泻药止痛药 · 红线 2：穿孔后永久停用抗血管生成药 &amp; 择期手术 ≥28 天洗脱窗</p></div>' +
        '<button type="button" class="btn-primary" data-action="send-ai-summary">送到 AI 整理</button></div>' +
        '<div class="redline-banner">' +
          '<div><strong>红线 1 · 疑似穿孔绝对禁食禁水（NPO）与严禁掩盖体征</strong><p>突发刀割样剧痛、板状腹或影像学提示游离气体时，立即绝对禁食禁水、严禁自行灌肠/服泻药或自服强效止痛药，立即急诊外科留置鼻胃管胃肠减压（NG tube）。</p></div>' +
          '<div><strong>红线 2 · 永久停用抗血管生成药与择期手术 ≥28 天洗脱窗</strong><p>一旦发生贝伐珠单抗/雷莫西尤单抗/阿帕替尼/仑伐替尼相关穿孔，必须永久停用且严禁重启；无穿孔史拟行择期腹部手术或造口还纳术前须严守 ≥28 天洗脱窗。</p></div>' +
        '</div>' +
        '<ul class="list">' + (prep.map(function (v) {
          return '<li><div><span class="tag">' + esc(v.sourceRef || v.kind) + '</span> <strong>' + esc(v.content) + '</strong></div><small>' + esc(v.addedOn || '') + '</small></li>'
        }).join('') || '<li class="muted">暂无待问条目</li>') + '</ul>' +
      '</section>'
    }

    var dashKeys = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys : ['LACTATE', 'PCT', 'CRP', 'ALB']
    var quickCards = dashKeys.map(function (k) {
      var d = defOf(k)
      return d ? metricCardHtml(prof, d) : ''
    }).join('')

    return '<section class="hero-card">' +
      '<div class="hero-main">' +
        '<div class="hero-badges"><span class="tag ok">' + esc(prof.tag || '消化道穿孔随访') + '</span>' + antiAngioBadge +
        (anchorDays != null ? '<span class="tag">距锚点第 ' + anchorDays + ' 天</span>' : '') +
        '<span class="tag">私密隔离 ' + privCount + ' 条</span></div>' +
        '<h2>' + esc(prof.name) + (prof.ageYears ? ' · ' + prof.ageYears + '岁' : '') + '</h2>' +
        '<p class="hero-headline">' + esc(prof.headline || '本机消化道穿孔随访档案') + '</p>' +
        '<p class="hero-sub"><b>肿瘤与用药背景：</b>' + esc(prof.primaryTumorText || '未登记') + '</p>' +
        (prof.actionPlan ? '<div class="verbatim-box"><strong>医生行动计划【原话照录】：</strong>' + esc(prof.actionPlan) + '</div>' : '') +
      '</div>' +
      '<div class="hero-actions">' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 记录化验/体征</button>' +
        '<button type="button" class="btn-ghost" data-action="send-ai-summary">送到 AI 整理</button>' +
        '<button type="button" class="btn-ghost" data-primer-open data-primer-entry="hero">? 疾病概要</button>' +
      '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>关键感染、灌注与营养储备指标卡（点击翻转看最近 4 次）</h2><p>所有数值按原报告单位展示，仅作事实追踪，不替代外科/肿瘤科医生判断</p></div>' +
      '<button type="button" class="btn-mini" data-action="go-page" data-to="metrics">查看全部 9 项指标 →</button></div>' +
      '<div class="flip-grid">' + quickCards + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔安全双红线核对</h2><p>急性期禁食减压与抗血管生成药物洗脱/永久停药防线</p></div></div>' +
      '<div class="redline-banner">' +
        '<div><strong>① NPO 绝对禁食禁水 + 胃肠减压</strong><p>' + esc((ep && ep.npoRedlineNote) || '疑似穿孔立即禁食禁水、禁灌肠泻药止痛药，急诊留置鼻胃管减压。') + '</p></div>' +
        '<div><strong>② 抗血管生成永久停用 / ≥28 天洗脱窗</strong><p>' + esc((ep && ep.washoutRedlineNote) || '穿孔后永久停用抗血管生成药；择期手术须满足 ≥28 天洗脱窗。') + '</p></div>' +
      '</div>' +
    '</section>'
  }

  function renderMetrics(prof, sub) {
    var defs = metricDefs()
    if (sub === 'table') {
      var rows = filterPublicRecords(prof.labs).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全部公开化验、体征与离散节点明细（共 ' + rows.length + ' 条）</h2><p>私密标记记录已隔离，不在此表汇总导出</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 新增记录</button></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>指标</th><th>阶段</th><th>数值 / 说明</th><th>参考区间</th><th>方法 / 机构</th></tr></thead><tbody>' +
        (rows.map(function (r) {
          var d = defOf(r.metricKey)
          var ref = (r.refLow != null || r.refHigh != null) ? ((r.refLow != null ? r.refLow : '') + '–' + (r.refHigh != null ? r.refHigh : '')) : '—'
          var valDisp = fmtNum(r.value, d ? d.decimals : 1) + ' ' + (r.unit || (d ? d.unit : '')) + (r.valueText ? '（' + r.valueText + '）' : '')
          return '<tr><td>' + esc(r.date || '—') + '</td><td><b>' + esc(d ? d.title : r.metricKey) + '</b></td><td>' + esc(r.carePhase || '—') + '</td><td>' + esc(valDisp) + '</td><td>' + esc(ref) + '</td><td>' + esc((r.method || '') + (r.org ? ' · ' + r.org : '')) + '</td></tr>'
        }).join('') || '<tr><td colspan="6" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></div>' +
      '</section>'
    }

    var groups = metricGroups()
    return groups.map(function (g) {
      var gDefs = defs.filter(function (d) { return d.category === g.key })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>' + esc(g.title) + '</h2><p>点击任意指标卡可 3D 翻转查看最近测量明细与参考说明</p></div>' +
        '<button type="button" class="btn-mini" data-action="add-lab">＋ 补录指标</button></div>' +
        '<div class="flip-grid">' + gDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }).join('')
  }

  function renderTimeline(prof, sub) {
    var defs = metricDefs()
    if (sub === 'discrete') {
      var discDefs = defs.filter(isDiscrete)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>离散临床节点轨（腹痛 NRS 评分 / 引流液性状与气腹吸收）</h2><p>严格以离散散点（chartMode: dots）记录每次评估节点，不连折线</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 记录离散节点</button></div>' +
        '<div class="flip-grid">' + discDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }

    var pickedDefs = state.sel.map(defOf).filter(Boolean)
    if (!pickedDefs.length) pickedDefs = defs.slice(0, 3)

    var seriesMap = {}
    var allDates = []
    pickedDefs.forEach(function (d) {
      var rows = labsFor(prof, d.key, state.range)
      seriesMap[d.key] = rows
      rows.forEach(function (r) { if (r.date) allDates.push(String(r.date).slice(0, 10)) })
    })
    ;(prof.treatments || []).forEach(function (t) {
      if (t.startDate) allDates.push(String(t.startDate).slice(0, 10))
      if (t.endDate) allDates.push(String(t.endDate).slice(0, 10))
    })
    allDates.sort()
    var minMs = allDates.length ? Date.parse(allDates[0] + 'T00:00:00') : Date.parse('2026-11-01T00:00:00')
    var maxMs = allDates.length ? Date.parse(allDates[allDates.length - 1] + 'T00:00:00') : Date.parse('2026-11-28T00:00:00')
    if (maxMs <= minMs) maxMs = minMs + 86400000 * 3

    var W = 900, H = 396
    var padL = 46, padR = 188, padT = 96, padB = 34
    var plotW = W - padL - padR
    var plotH = H - padT - padB

    function xFor(iso) {
      var ms = Date.parse(String(iso || '').slice(0, 10) + 'T00:00:00')
      if (!isFinite(ms)) return padL
      return padL + ((ms - minMs) / (maxMs - minMs)) * plotW
    }

    /* 顶部 4 条治疗泳道错行排布（在 padT 上方独立区域绘制，开关泳道绝不改曲线坐标） */
    var swimHtml = ''
    if (state.showEpisodes && (prof.treatments || []).length) {
      var trs = prof.treatments || []
      swimHtml = '<g data-swimlanes="true">' + trs.map(function (t, i) {
        var rowIdx = i % 4
        var y = 8 + rowIdx * 20
        var x1 = xFor(t.startDate)
        var x2 = t.endDate ? xFor(t.endDate) : (padL + plotW)
        var w = Math.max(22, x2 - x1)
        var col = swimColor(t.courseKind)
        return '<rect x="' + x1.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + col + '" opacity="0.20" stroke="' + col + '" stroke-width="1"/>' +
          '<text x="' + (x1 + 5).toFixed(1) + '" y="' + (y + 11.5) + '" font-size="10.5" fill="#162433">' + esc(t.title) + '</text>'
      }).join('') + '</g>'
    }

    var gridHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = padT + plotH - frac * plotH
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#cfe0ee" stroke-dasharray="2,3"/>'
    }).join('')

    var axisHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var ms = minMs + frac * (maxMs - minMs)
      var d = new Date(ms).toISOString().slice(5, 10)
      var x = padL + frac * plotW
      return '<line x1="' + x.toFixed(1) + '" y1="' + (padT + plotH) + '" x2="' + x.toFixed(1) + '" y2="' + (padT + plotH + 5) + '" stroke="#94aec4"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#50677d">' + d + '</text>'
    }).join('') + '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="#94aec4"/>'

    var endLabels = []
    var curvesBody = pickedDefs.map(function (def) {
      var rows = seriesMap[def.key] || []
      if (!rows.length) return ''
      var allRows = labsFor(prof, def.key, 'all')
      var allVals = allRows.map(function (r) { return Number(r.value) })
      var mn = Math.min.apply(null, allVals), mx = Math.max.apply(null, allVals)
      var span = mx - mn || 1

      var pts = rows.map(function (r) {
        var x = xFor(r.date)
        var y = padT + plotH - ((Number(r.value) - mn) / span) * (plotH - 12) - 6
        return { x: x, y: y, r: r }
      })

      var pathEl = ''
      if (!isDiscrete(def) && pts.length >= 2) {
        var dStr = pts.map(function (pt, idx) { return (idx === 0 ? 'M' : 'L') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) }).join(' ')
        pathEl = '<path d="' + dStr + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.4" stroke-linecap="round"/>'
      }

      var dotsEl = pts.map(function (pt, idx) {
        return '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (isDiscrete(def) ? '5' : '4') + '" fill="' + esc(def.color) + '" stroke="#fff" stroke-width="1.5" style="cursor:pointer" data-pin-metric="' + esc(def.key) + '" data-pin-idx="' + idx + '"/>'
      }).join('')

      var lastPt = pts[pts.length - 1]
      endLabels.push({
        key: def.key,
        color: def.color,
        x: W - padR + 10,
        y: lastPt.y,
        text: shortTitleOf(def) + ' ' + fmtNum(lastPt.r.value, def.decimals) + (def.unit ? ' ' + def.unit : '')
      })

      return '<g data-series="' + esc(def.key) + '">' + pathEl + dotsEl + '</g>'
    }).join('')

    endLabels.sort(function (a, b) { return a.y - b.y })
    for (var li = 1; li < endLabels.length; li++) {
      if (endLabels[li].y - endLabels[li - 1].y < 18) endLabels[li].y = endLabels[li - 1].y + 18
    }
    var maxLabelY = padT + plotH - 4
    if (endLabels.length && endLabels[endLabels.length - 1].y > maxLabelY) {
      endLabels[endLabels.length - 1].y = maxLabelY
      for (var lj = endLabels.length - 2; lj >= 0; lj--) {
        if (endLabels[lj + 1].y - endLabels[lj].y < 18) endLabels[lj].y = endLabels[lj + 1].y - 18
      }
    }
    var endLabelsHtml = endLabels.map(function (lb) {
      var clampedY = Math.min(maxLabelY, Math.max(padT + 10, lb.y))
      return '<text x="' + lb.x + '" y="' + clampedY.toFixed(1) + '" font-size="11.5" font-weight="600" fill="' + esc(lb.color) + '">' + esc(lb.text) + '</text>'
    }).join('')

    var legendHtml = '<div class="chart-legend">' + pickedDefs.map(function (d) {
      var rs = seriesMap[d.key] || []
      var last = rs.length ? rs[rs.length - 1] : null
      if (!last) return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + '</b><em>暂无</em></span>'
      var allRs = labsFor(prof, d.key, 'all')
      var vals = allRs.map(function (r) { return Number(r.value) })
      var lo = fmtNum(Math.min.apply(null, vals), d.decimals), hi = fmtNum(Math.max.apply(null, vals), d.decimals)
      return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + ' ' + esc(fmtNum(last.value, d.decimals)) + ' ' + esc(d.unit) + '</b><em>全期 ' + esc(lo) + '–' + esc(hi) + '（' + rs.length + '点' + (isDiscrete(d) ? ' · 离散散点' : '') + '）</em></span>'
    }).join('') + '</div>'

    var swimLegendHtml = (state.showEpisodes && (prof.treatments || []).length)
      ? '<div class="swim-legend">' + (prof.treatments || []).map(function (t) {
          return '<span><i style="background:' + swimColor(t.courseKind) + '"></i>' + esc(t.title) + '（' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + '）</span>'
        }).join('') + '</div>' : ''

    var checks = defs.map(function (d) {
      var checked = state.sel.indexOf(d.key) >= 0
      return '<label class="chk-pill' + (checked ? ' on' : '') + '">' +
        '<input type="checkbox" data-pick-metric="' + esc(d.key) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(shortTitleOf(d)) + (isDiscrete(d) ? '（离散）' : '') + '</span>' +
      '</label>'
    }).join('')

    var pinBox = state.pinnedPoint
      ? '<div class="pin-box"><strong>已固定点位：' + esc(state.pinnedPoint.title) + '</strong> · ' + esc(state.pinnedPoint.date) + ' · <b>' + esc(state.pinnedPoint.value) + ' ' + esc(state.pinnedPoint.unit) + '</b>' + (state.pinnedPoint.valueText ? '（' + esc(state.pinnedPoint.valueText) + '）' : '') + ' · ' + esc(state.pinnedPoint.org || '外科/患者') + '<button type="button" class="btn-mini" data-action="go-page" data-to="records">查看原件</button></div>'
      : ''

    return '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔多指标病情一图秀</h2><p>5 刻度时间轴 + 顶部 4 泳道错行排布（开关泳道不改曲线坐标）；腹痛 NRS 与引流/气腹节点以离散散点（dots）渲染不连折线</p></div>' +
      '<div class="toolbar">' +
        '<select id="chart-range" aria-label="时间窗">' +
          '<option value="all"' + (state.range === 'all' ? ' selected' : '') + '>全部时间</option>' +
          '<option value="1y"' + (state.range === '1y' ? ' selected' : '') + '>近 1 年</option>' +
          '<option value="6m"' + (state.range === '6m' ? ' selected' : '') + '>近 6 个月</option>' +
          '<option value="3m"' + (state.range === '3m' ? ' selected' : '') + '>近 3 个月</option>' +
        '</select>' +
        '<label class="chk-pill' + (state.showEpisodes ? ' on' : '') + '"><input type="checkbox" id="toggle-episodes"' + (state.showEpisodes ? ' checked' : '') + '><span>显示治疗泳道</span></label>' +
      '</div></div>' +
      '<div class="metric-picker">' + checks + '</div>' +
      legendHtml +
      '<div class="chart-wrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="消化道穿孔多指标一图秀">' +
        swimHtml + gridHtml + curvesBody + endLabelsHtml + axisHtml +
      '</svg></div>' +
      '<p class="chart-note">↑ 连续曲线按该指标全期范围独立归一化（0–100%），右侧末端标签完整展示且防重叠排布（padR=' + padR + '）；离散节点仅绘制圆点</p>' +
      pinBox +
      swimLegendHtml +
    '</section>'
  }


  /* ── v0.2.0：急诊接手卡 / 四大干预路径 / 应急医院 TOP 1-3 / GBS 级统一评分 ── */
  function emergencyHospitalGroups() {
    return data().EMERGENCY_HOSPITAL_GROUPS || [
      { key: 'gi_surg_er', label: '胃肠急诊外科 24h 手术组' },
      { key: 'interv_drain', label: '介入穿刺引流组' },
      { key: 'icu_sepsis', label: '外科重症 ICU 与 TPN 组' }
    ]
  }

  function groupLabelOf(key) {
    var gs = emergencyHospitalGroups()
    for (var i = 0; i < gs.length; i++) if (gs[i].key === key) return gs[i].label
    return key || '未分组'
  }

  function interventionPathways() { return data().GIP_INTERVENTION_PATHWAYS || [] }

  function ensureEmergencyHospitals(prof) {
    if (!Array.isArray(prof.emergencyHospitals)) prof.emergencyHospitals = []
    return prof.emergencyHospitals
  }

  function sortedGroupHospitals(prof, groupKey) {
    return ensureEmergencyHospitals(prof).filter(function (h) {
      return !groupKey || groupKey === 'all' || h.group === groupKey
    }).slice().sort(function (a, b) {
      var gk = emergencyHospitalGroups().map(function (g) { return g.key })
      var d = gk.indexOf(a.group) - gk.indexOf(b.group)
      return d || (Number(a.rank || 99) - Number(b.rank || 99))
    })
  }

  function normalizeGroupRanks(prof, groupKey) {
    var inGroup = ensureEmergencyHospitals(prof).filter(function (h) { return h.group === groupKey })
      .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
    inGroup.forEach(function (h, idx) { h.rank = idx + 1 })
  }

  function renderModalityCards(prof) {
    var pathways = interventionPathways()
    var cardsHtml = pathways.map(function (pw) {
      var hs = sortedGroupHospitals(prof, pw.linkedGroup).slice(0, 3)
      var hospHtml = hs.length
        ? '<ul class="pw-hosp-list">' + hs.map(function (h) {
            return '<li>' +
              (Number(h.rank) === 1 ? '<span class="tag ok">🏠❤️ 首选送医</span> ' : '<span class="tag">TOP ' + esc(h.rank) + '</span> ') +
              '<strong>' + esc(h.name) + '</strong> · <small>' + esc(h.dept || '') + (h.doctor ? ' · ' + esc(h.doctor) : '') + (h.phone ? ' · ' + esc(h.phone) : '') + '</small>' +
              (h.capabilityVerified ? ' <span class="tag ok">✓ 能力已核</span>' : ' <span class="tag warn">⚠️ 未核能力</span>') +
            '</li>'
          }).join('') + '</ul>'
        : '<p class="muted">该救治分组暂未登记应急医院，可点击上方按钮前往配置 TOP 1-3。</p>'

      return '<article class="pathway-card">' +
        '<div class="pw-head"><div><span class="pill-tag">' + esc(pw.badge || '干预路径') + '</span><h3>' + esc(pw.title) + '</h3><p>' + esc(pw.subtitle) + '</p></div>' +
        '<button type="button" class="btn-ghost" data-action="jump-hospitals" data-group="' + esc(pw.linkedGroup) + '">管理关联医院（' + esc(groupLabelOf(pw.linkedGroup)) + '） →</button></div>' +
        '<div class="pw-cols">' +
          '<div><strong>关键安全提醒</strong><ul class="pw-list">' + (pw.reminders || []).map(function (r) { return '<li>' + esc(r) + '</li>' }).join('') + '</ul></div>' +
          '<div><strong>复诊待问医生清单</strong><ul class="pw-list">' + (pw.doctorQuestions || []).map(function (q) { return '<li>' + esc(q) + '</li>' }).join('') + '</ul></div>' +
        '</div>' +
        '<div class="pw-hosp-box"><strong>关联应急医院与医生（TOP 1-3）</strong>' + hospHtml + '</div>' +
      '</article>'
    }).join('')

    var dimRows = [
      { key: 'indication', label: '适用指征与急症边界' },
      { key: 'contraindication', label: '禁忌与红线核对' },
      { key: 'objectiveThreshold', label: '关键客观阈值' },
      { key: 'nutritionNpoRule', label: 'NPO / 营养要求' },
      { key: 'durationWindow', label: '疗程与时间窗' },
      { key: 'monitoringKey', label: '核心监测指标' }
    ]
    var tableHtml = '<div class="table-wrap"><table class="data-table"><thead><tr><th>对比维度</th>' +
      pathways.map(function (pw) { return '<th>' + esc(pw.title) + '</th>' }).join('') +
      '</tr></thead><tbody>' +
      dimRows.map(function (d) {
        return '<tr><td><strong>' + esc(d.label) + '</strong></td>' +
          pathways.map(function (pw) { return '<td>' + esc((pw.dims && pw.dims[d.key]) || '—') + '</td>' }).join('') + '</tr>'
      }).join('') +
      '</tbody></table></div>'

    return '<section class="card">' +
      '<div class="card-head"><div><h2>四大穿孔干预路径管理与 6 维对比（联动应急医院）</h2><p>覆盖急诊手术、内镜 OTSC/支架封堵、引流 + 绝对 NPO 保守，以及抗血管生成药永久停用与 ≥28 天洗脱窗；仅作结构化对照，治疗选择归主管医生</p></div></div>' +
      '<div class="pathway-grid">' + cardsHtml + '</div>' +
      '<h3 class="sub-h3">四大干预路径 6 维临床关键边界对比表</h3>' +
      tableHtml +
    '</section>'
  }

  function latestLabNum(prof, key) {
    var rows = labsFor(prof, key, 'all')
    return rows.length ? rows[rows.length - 1].value : ''
  }

  var SCORE_NUM_KEYS = ['sbp', 'delayHours', 'rr', 'temp', 'wbc', 'pct', 'lactate', 'daysSinceAntiVegf']
  var SCORE_FLAG_KEYS = ['comorbid', 'consciousness', 'npoDone', 'enemaAvoided']

  function defaultScoreInputs(prof) {
    var today = data().TODAY || '2026-11-28'
    var saved = prof && prof.scoreInputs && typeof prof.scoreInputs === 'object' ? prof.scoreInputs : null
    var out
    if (saved) {
      out = { date: saved.date || today }
      SCORE_NUM_KEYS.forEach(function (k) { out[k] = saved[k] != null && saved[k] !== '' ? saved[k] : '' })
      SCORE_FLAG_KEYS.forEach(function (k) { out[k] = saved[k] != null ? String(saved[k]) : '' })
      return out
    }
    var eps = (prof && prof.episodes) || []
    var lastEp = eps.length ? eps[eps.length - 1] : null
    return {
      date: today, sbp: '', delayHours: '', rr: '', temp: '',
      wbc: latestLabNum(prof, 'WBC'), pct: latestLabNum(prof, 'PCT'), lactate: latestLabNum(prof, 'LACTATE'),
      daysSinceAntiVegf: lastEp && lastEp.daysSinceLastDose != null ? lastEp.daysSinceLastDose : '',
      comorbid: '', consciousness: '', npoDone: '', enemaAvoided: ''
    }
  }

  function activeScoreInputs(prof) {
    if (!state.scoreDraft) {
      state.scoreDraft = defaultScoreInputs(prof)
      state.scoreSynced = true
    }
    return state.scoreDraft
  }

  function numOrNull(v) {
    if (v === '' || v == null) return null
    var n = Number(v)
    return isFinite(n) ? n : null
  }

  function flagOrNull(v) { return v === '1' ? 1 : (v === '0' ? 0 : null) }

  function sumKnown(items) {
    var known = items.filter(function (x) { return x.pts != null })
    return {
      sum: known.reduce(function (acc, x) { return acc + x.pts }, 0),
      missing: items.length - known.length
    }
  }

  function computeUnifiedScores(inp) {
    var sbp = numOrNull(inp.sbp), delay = numOrNull(inp.delayHours), rr = numOrNull(inp.rr)
    var temp = numOrNull(inp.temp), wbc = numOrNull(inp.wbc), pct = numOrNull(inp.pct)
    var lac = numOrNull(inp.lactate), days = numOrNull(inp.daysSinceAntiVegf)
    var comorbid = flagOrNull(inp.comorbid), cons = flagOrNull(inp.consciousness)
    var npo = flagOrNull(inp.npoDone), enema = flagOrNull(inp.enemaAvoided)
    function v(x, unit) { return x == null ? '待补' : x + unit }

    var boeyItems = [
      { label: '休克：SBP <90 mmHg', val: v(sbp, ' mmHg'), pts: sbp == null ? null : (sbp < 90 ? 1 : 0) },
      { label: '延迟：起病至就诊/手术 >24 h', val: v(delay, ' h'), pts: delay == null ? null : (delay > 24 ? 1 : 0) },
      { label: '合并症：严重基础病（医生记录）', val: comorbid == null ? '待补' : (comorbid === 1 ? '有' : '无'), pts: comorbid }
    ]
    var bo = sumKnown(boeyItems)
    var boBand = bo.missing === boeyItems.length ? '待补'
      : (bo.sum >= 2 ? '≥2 项命中（围术期风险参考窗偏高）' : (bo.missing ? bo.sum + ' 项命中 · ' + bo.missing + ' 项待补' : bo.sum + ' 项命中'))

    var qItems = [
      { label: 'qSOFA：呼吸频率 ≥22 次/分', val: v(rr, ' 次/分'), pts: rr == null ? null : (rr >= 22 ? 1 : 0) },
      { label: 'qSOFA：SBP ≤100 mmHg', val: v(sbp, ' mmHg'), pts: sbp == null ? null : (sbp <= 100 ? 1 : 0) },
      { label: 'qSOFA：意识改变（嗜睡/模糊）', val: cons == null ? '待补' : (cons === 1 ? '有' : '无'), pts: cons }
    ]
    var lItems = [
      { label: '负荷：体温 >38.3 或 <36 ℃', val: v(temp, ' ℃'), pts: temp == null ? null : ((temp > 38.3 || temp < 36) ? 1 : 0) },
      { label: '负荷：WBC >12 或 <4 ×10⁹/L', val: v(wbc, ' ×10⁹/L'), pts: wbc == null ? null : ((wbc > 12 || wbc < 4) ? 1 : 0) },
      { label: '负荷：PCT ≥2.0 ng/mL', val: v(pct, ' ng/mL'), pts: pct == null ? null : (pct >= 2.0 ? 1 : 0) },
      { label: '负荷：乳酸 >2.0 mmol/L', val: v(lac, ' mmol/L'), pts: lac == null ? null : (lac > 2.0 ? 1 : 0) }
    ]
    var qs = sumKnown(qItems), ld = sumKnown(lItems)
    var allSepsis = qItems.concat(lItems)
    var sepBand = (qs.missing === qItems.length && ld.missing === lItems.length) ? '待补'
      : ('qSOFA ' + qs.sum + '/3 · 负荷 ' + ld.sum + '/4' + ((qs.missing + ld.missing) ? ' · ' + (qs.missing + ld.missing) + ' 项待补' : ''))

    var washTxt = days == null ? '待补' : days + ' 天'
    var washHint = days == null ? '待补末次抗血管生成药给药日期/天数'
      : (days < 28 ? '<28 天：洗脱窗内预警（愈合/出血风险高），永久停用、严禁重启' : '≥28 天：洗脱窗已过，仍永久停用、严禁重启')
    var safetyItems = [
      { label: '已执行绝对 NPO（禁食水）', val: npo == null ? '待补' : (npo === 1 ? '已确认' : '未确认'), ptsText: npo == null ? '待补' : (npo === 1 ? '✓ 已确认绝对 NPO' : '⚠️ 院前/途中严禁进食进水'), miss: npo == null },
      { label: '未灌肠 / 未服泻药（禁灌肠）', val: enema == null ? '待补' : (enema === 1 ? '已确认未用' : '已用/未确认'), ptsText: enema == null ? '待补' : (enema === 1 ? '✓ 已避免灌肠与泻药' : '⚠️ 疑似穿孔严禁灌肠与泻药，请告知医生'), miss: enema == null },
      { label: '抗血管生成药末次给药距今', val: washTxt, ptsText: washHint, miss: days == null }
    ]
    return {
      boey: { sum: bo.sum, missing: bo.missing, band: boBand, items: boeyItems },
      sepsis: { q: qs, load: ld, band: sepBand, qItems: qItems, lItems: lItems, items: allSepsis },
      safety: { npo: npo, enema: enema, washTxt: washTxt, washHint: washHint, items: safetyItems }
    }
  }

  function parseVoiceScoreText(txt, base) {
    var out = Object.assign({}, base)
    var s = String(txt || '')
    function pick(re) {
      var m = s.match(re)
      return m && isFinite(Number(m[1])) ? Number(m[1]) : null
    }
    var map = [
      ['sbp', /(?:收缩压|SBP|血压)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['delayHours', /(?:起病|发病|发作|病程|穿孔)\D{0,4}?(\d+(?:\.\d+)?)\s*(?:小时|h)/i],
      ['rr', /(?:呼吸频率|呼吸|RR)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['temp', /(?:体温|T)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['wbc', /(?:白细胞|WBC)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['pct', /(?:降钙素原|PCT)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['lactate', /(?:血乳酸|乳酸)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['daysSinceAntiVegf', /末次[^，。；,;\d]{0,14}?(\d+(?:\.\d+)?)\s*天/]
    ]
    map.forEach(function (pair) {
      var n = pick(pair[1])
      if (n != null) out[pair[0]] = n
    })
    if (/意识(?:模糊|障碍|淡漠)|嗜睡|谵妄|烦躁不安/.test(s)) out.consciousness = '1'
    else if (/意识清楚|神志清|意识清/.test(s)) out.consciousness = '0'
    if (/无(?:基础病|合并症|慢性病)/.test(s)) out.comorbid = '0'
    else if (/合并|糖尿病|冠心病|心衰|肾功能不全|COPD|肝硬化|ASA/i.test(s)) out.comorbid = '1'
    if (/未禁食|仍在进食|喝了水|进食后/.test(s)) out.npoDone = '0'
    else if (/已(?:绝对)?禁食水|绝对\s*NPO|已\s*NPO|已禁食/i.test(s)) out.npoDone = '1'
    if (/已灌肠|灌肠后|服用泻药|服了泻药/.test(s)) out.enemaAvoided = '0'
    else if (/未灌肠|未用泻药|未服泻药|没有灌肠/.test(s)) out.enemaAvoided = '1'
    return out
  }

  function renderScoreLiveArea(inp) {
    var res = computeUnifiedScores(inp)
    function rowHtml(label, val, ptsText, isMissing) {
      return '<div class="score-var' + (isMissing ? ' missing' : '') + '">' +
        '<span>' + esc(label) + '</span><b>' + esc(val) + '</b><em>' + esc(ptsText) + '</em></div>'
    }
    function ptsRows(items) {
      return items.map(function (it) {
        var miss = it.pts == null
        return rowHtml(it.label, it.val, miss ? '待补' : (it.pts ? '命中 +1' : '未命中 0'), miss)
      }).join('')
    }
    var safeRows = res.safety.items.map(function (it) { return rowHtml(it.label, it.val, it.ptsText, it.miss) }).join('')
    function present(x, unit) { return x !== '' && x != null ? x + unit : '待补' }
    function flagTxt(x, yes, no) { return x === '1' ? yes : (x === '0' ? no : '待补') }
    function ptsWord(it, hit, nohit) { return it.pts == null ? '待补' : (it.pts ? hit : nohit) }
    var b = res.boey.items, sq = res.sepsis.qItems, sl = res.sepsis.lItems
    var sharedRows = [
      ['收缩压 SBP', present(inp.sbp, ' mmHg'), 'Boey 休克（<90）/ qSOFA（≤100）', ptsWord(b[0], '<90 命中：休克项', '未达 <90') + ' · ' + ptsWord(sq[1], '≤100 命中', '未达 ≤100')],
      ['起病至就诊/手术时长', present(inp.delayHours, ' h'), 'Boey 延迟（>24 h）', ptsWord(b[1], '>24 h 命中：延迟项', '未达 >24 h')],
      ['严重合并症', flagTxt(inp.comorbid, '有', '无'), 'Boey 合并症', ptsWord(b[2], '合并症项命中', '无合并症项')],
      ['呼吸频率 / 意识', present(inp.rr, ' 次/分') + ' / ' + flagTxt(inp.consciousness, '意识改变', '意识清楚'), 'qSOFA（RR ≥22、意识改变）', ptsWord(sq[0], 'RR ≥22 命中', '未达 RR 22') + ' · ' + ptsWord(sq[2], '意识改变命中', '意识无改变')],
      ['体温 / WBC / PCT', present(inp.temp, ' ℃') + ' / ' + present(inp.wbc, '') + ' / ' + present(inp.pct, ''), '腹膜炎全身感染负荷', '负荷 ' + res.sepsis.load.sum + '/4' + (res.sepsis.load.missing ? ' · ' + res.sepsis.load.missing + ' 项待补' : '')],
      ['血乳酸', present(inp.lactate, ' mmol/L'), '感染负荷（>2.0）/ 低灌注参考', ptsWord(sl[3], '>2.0 命中；≥4.0 属重度低灌注参考', '未达 >2.0')],
      ['绝对 NPO / 禁灌肠', flagTxt(inp.npoDone, '已 NPO', '未 NPO') + ' · ' + flagTxt(inp.enemaAvoided, '未灌肠', '已灌肠'), '现场禁忌（红线一）', res.safety.items[0].ptsText + ' · ' + res.safety.items[1].ptsText],
      ['抗血管生成药末次给药距今', res.safety.washTxt, '洗脱窗 ≥28 天对照（红线二）', res.safety.washHint]
    ]

    return '<div class="score-card-grid">' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>Boey 穿孔手术风险评分（0–3 分）</h4><span class="tag ' + (res.boey.sum >= 2 ? 'warn' : 'ok') + '">' + esc(res.boey.sum) + ' / 3 · ' + esc(res.boey.band) + '</span></div>' +
        '<p class="sc-sub">' + (res.boey.missing ? ('尚有 ' + res.boey.missing + ' 项待补（绝不按 0 项伪算）') : '3 项齐备，仅作围术期风险对照；术式与时机归外科团队') + '</p>' +
        '<div class="score-vars">' + ptsRows(res.boey.items) + '</div>' +
      '</div>' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>qSOFA + 腹膜炎全身感染负荷对照</h4><span class="tag ' + ((res.sepsis.q.sum >= 2 || res.sepsis.load.sum >= 3) ? 'warn' : 'ok') + '">' + esc(res.sepsis.band) + '</span></div>' +
        '<p class="sc-sub">' + ((res.sepsis.q.missing + res.sepsis.load.missing) ? ('尚有 ' + (res.sepsis.q.missing + res.sepsis.load.missing) + ' 项待补（绝不按 0 项伪算）') : '7 项齐备；qSOFA ≥2 或意识改变请立即联系急诊') + '</p>' +
        '<div class="score-vars">' + ptsRows(res.sepsis.items) + '</div>' +
      '</div>' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>现场禁忌与抗 VEGF 洗脱天数对照</h4><span class="tag ' + ((res.safety.washTxt !== '待补' && /^<28/.test(res.safety.washHint)) ? 'warn' : '') + '">' + esc(res.safety.washTxt) + '</span></div>' +
        '<p class="sc-sub">联动绝对 NPO / 禁灌肠红线与抗血管生成药 ≥28 天洗脱窗（&lt;28 天预警）</p>' +
        '<div class="score-vars">' + safeRows + '</div>' +
      '</div>' +
    '</div>' +
    '<h3 class="sub-h3">三套评分共享变量实时对照表</h3>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>共享变量</th><th>当前录入值</th><th>关联评分与规则</th><th>实时核对提示</th></tr></thead><tbody>' +
      sharedRows.map(function (r) {
        return '<tr><td><strong>' + esc(r[0]) + '</strong></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td></tr>'
      }).join('') +
    '</tbody></table></div>'
  }

  function flagOptions(name, cur, yesText, noText) {
    return '<select name="' + name + '">' +
      '<option value=""' + (cur === '' ? ' selected' : '') + '>待补 · 未核实</option>' +
      '<option value="0"' + (cur === '0' ? ' selected' : '') + '>0 · ' + noText + '</option>' +
      '<option value="1"' + (cur === '1' ? ' selected' : '') + '>1 · ' + yesText + '</option>' +
    '</select>'
  }

  function renderUnifiedScores(prof) {
    var inp = activeScoreInputs(prof)
    var badgeHtml = state.scoreSynced
      ? '<span class="tag ok" id="score-live-badge">✓ 已同步本机档案/SQLite</span>'
      : '<span class="tag warn" id="score-live-badge">⚡ 实时试算中（未保存）</span>'
    var modeHtml = '<div class="score-mode-bar">' +
      '<div class="toolbar">' +
        '<button type="button" class="' + (state.scoreMode === 'manual' ? 'btn-primary' : 'btn-ghost') + '" data-action="score-mode" data-mode="manual">⌨️ 手工快速输入（实时算分）</button>' +
        '<button type="button" class="' + (state.scoreMode === 'voice' ? 'btn-primary' : 'btn-ghost') + '" data-action="score-mode" data-mode="voice">🎙️ 语音/一句话急诊后录入</button>' +
      '</div>' + badgeHtml + '</div>'

    function num(name, label, step) {
      return '<label class="fld"><span>' + label + '</span><input type="number" step="' + step + '" name="' + name + '" value="' + esc(inp[name]) + '" placeholder="待补"></label>'
    }
    var inputPanel
    if (state.scoreMode === 'voice') {
      inputPanel = '<div class="voice-box">' +
        '<label class="fld"><span>粘贴或口述急诊摘要（识别收缩压、起病小时数、呼吸、体温、白细胞、PCT、乳酸、意识、合并症、是否已禁食水/未灌肠、末次抗血管生成药天数）</span>' +
        '<textarea id="voice-score-input" rows="4" placeholder="示例：起病 30 小时，收缩压 86，呼吸 24，体温 38.6，意识清楚，白细胞 15.2，PCT 3.4，乳酸 4.1，合并冠心病糖尿病，已绝对禁食水，未灌肠，末次贝伐珠单抗 15 天。">' + esc(state.voiceDraftText) + '</textarea></label>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn-primary" data-action="parse-save-voice-score">保存并评分</button>' +
          '<button type="button" class="btn-ghost" data-action="fill-voice-score-demo">填入急诊口述示例</button>' +
        '</div></div>'
    } else {
      inputPanel = '<form id="unified-score-form" class="score-form">' +
        '<div class="score-input-grid">' +
          '<label class="fld"><span>评估日期</span><input type="date" name="date" value="' + esc(inp.date) + '"></label>' +
          num('sbp', '收缩压 SBP (mmHg)', '1') +
          num('delayHours', '起病至就诊/手术 (小时)', '0.5') +
          '<label class="fld"><span>严重合并症（医生记录）</span>' + flagOptions('comorbid', inp.comorbid, '有', '无') + '</label>' +
          num('rr', '呼吸频率 (次/分)', '1') +
          '<label class="fld"><span>意识改变（嗜睡/模糊）</span>' + flagOptions('consciousness', inp.consciousness, '有（急诊红旗）', '无') + '</label>' +
          num('temp', '体温 (℃)', '0.1') +
          num('wbc', 'WBC (×10⁹/L)', '0.1') +
          num('pct', 'PCT (ng/mL)', '0.01') +
          num('lactate', '血乳酸 (mmol/L)', '0.1') +
          '<label class="fld"><span>已执行绝对 NPO</span>' + flagOptions('npoDone', inp.npoDone, '已确认', '未确认') + '</label>' +
          '<label class="fld"><span>未灌肠 / 未服泻药</span>' + flagOptions('enemaAvoided', inp.enemaAvoided, '已确认未用', '已用/未确认') + '</label>' +
          num('daysSinceAntiVegf', '抗血管生成药末次给药距今 (天)', '1') +
        '</div>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn-primary" data-action="save-unified-score">保存并评分</button>' +
          '<button type="button" class="btn-ghost" data-action="reset-unified-score">恢复档案已存值</button>' +
        '</div>' +
      '</form>'
    }

    return '<section class="card">' +
      '<div class="card-head"><div><h2>GBS 级统一多维评分与实时试算（Boey / qSOFA+感染负荷 / 现场禁忌与洗脱）</h2><p>一次录入共享变量，实时对照三套评分；缺项严格显示「待补」，绝不伪造 0 分；仅供复诊与急诊交接核对，不作诊断或用药指令</p></div></div>' +
      modeHtml + inputPanel +
      '<div id="score-live-area">' + renderScoreLiveArea(inp) + '</div>' +
    '</section>'
  }

  function renderEmergencyHospitals(prof) {
    var groups = emergencyHospitalGroups()
    var filter = state.hospGroupFilter || 'all'
    var list = sortedGroupHospitals(prof, filter)
    var all = ensureEmergencyHospitals(prof)
    var pillsHtml = '<div class="hosp-filter-bar">' +
      '<button type="button" class="chk-pill' + (filter === 'all' ? ' on' : '') + '" data-action="filter-hosp-group" data-group="all">全部救治分组（' + all.length + '）</button>' +
      groups.map(function (g) {
        var cnt = all.filter(function (h) { return h.group === g.key }).length
        return '<button type="button" class="chk-pill' + (filter === g.key ? ' on' : '') + '" data-action="filter-hosp-group" data-group="' + esc(g.key) + '">' + esc(g.label) + '（' + cnt + '）</button>'
      }).join('') + '</div>'

    var cardsHtml = list.map(function (h) {
      var isTop1 = Number(h.rank) === 1
      var verified = Boolean(h.capabilityVerified)
      return '<div class="hosp-card' + (isTop1 ? ' primary' : '') + '" draggable="true" data-drag-hosp="' + esc(h.id) + '">' +
        '<div class="hosp-top">' +
          '<div class="hosp-title-wrap">' +
            '<span class="tag ' + (isTop1 ? 'ok' : '') + '">' + (isTop1 ? '🏠❤️ 首选送医 · TOP 1' : 'TOP ' + esc(h.rank || '—')) + '</span>' +
            '<span class="pill-tag">' + esc(groupLabelOf(h.group)) + '</span>' +
            '<h4>' + esc(h.name) + '</h4>' +
          '</div>' +
          '<div class="hosp-actions">' +
            '<button type="button" class="btn-mini" data-action="move-hosp-up" data-hosp-id="' + esc(h.id) + '" title="上移">↑</button>' +
            '<button type="button" class="btn-mini" data-action="move-hosp-down" data-hosp-id="' + esc(h.id) + '" title="下移">↓</button>' +
            '<button type="button" class="btn-mini" data-action="set-hosp-primary" data-hosp-id="' + esc(h.id) + '">❤️ 设为首选</button>' +
            '<button type="button" class="btn-mini" data-action="edit-emerg-hospital" data-hosp-id="' + esc(h.id) + '">编辑</button>' +
            '<button type="button" class="btn-mini" data-action="del-emerg-hospital" data-hosp-id="' + esc(h.id) + '">删除</button>' +
          '</div>' +
        '</div>' +
        '<div class="hosp-meta">' +
          '<span>科室：<b>' + esc(h.dept || '—') + '</b></span>' +
          '<span>对接医生/团队：<b>' + esc(h.doctor || '—') + '</b></span>' +
          '<span>联系电话：<b>' + esc(h.phone || '—') + '</b></span>' +
          '<span>距家距离：<b>' + (h.distanceKm != null && h.distanceKm !== '' ? esc(h.distanceKm) + ' km' : '—') + '</b></span>' +
        '</div>' +
        (h.note ? '<p class="hosp-note">' + esc(h.note) + '</p>' : '') +
        '<div class="hosp-gate">' +
          '<label class="chk-pill' + (verified ? ' on' : '') + '">' +
            '<input type="checkbox" data-action="toggle-hosp-verify" data-hosp-id="' + esc(h.id) + '"' + (verified ? ' checked' : '') + '>' +
            '<span>🔒 防送错医院救治能力强制打勾门禁（已核实具备该组 24h 手术/引流/ICU 能力）</span>' +
          '</label>' +
          (verified ? '<span class="tag ok">✓ 能力已核实</span>' : '<span class="tag warn">⚠️ 未打勾前不可设为首选送医</span>') +
        '</div>' +
      '</div>'
    }).join('')

    var hs = prof.hospitals || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>应急医院和医生（按救治路径分组 · TOP 1-3 排序）</h2><p>支持按三大救治组筛选、拖拽卡片或点 ↑/↓ 调整 TOP 1-3 顺序；设有「🔒 防送错医院救治能力强制打勾门禁」，未核实救治能力不可设为「🏠❤️ 首选送医」</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-emerg-hospital">＋ 新增应急医院</button></div>' +
      pillsHtml +
      '<div class="hosp-list">' + (cardsHtml || '<p class="muted">当前分组暂无应急医院，点击右上角新增。</p>') + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>就诊医院与胃肠外科/肿瘤科联络备忘</h2><p>用于急诊或 MDT 转诊时快速核对联系人</p></div>' +
      '<button type="button" class="btn-ghost" data-action="add-hospital">＋ 登记医院</button></div>' +
      '<ul class="list">' + (hs.map(function (h) {
        return '<li><div><strong>' + esc(h.name) + '</strong><p class="item-body">' + esc(h.dept || '—') + '</p><small>' + esc(h.contact || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
    '</section>'
  }

  function openErCardModal(prof) {
    var meds = filterPublicRecords(prof.meds)
    var eps = filterPublicRecords(prof.episodes)
    var ep = eps.length ? eps[eps.length - 1] : {}
    function last(key) { var r = labsFor(prof, key, 'all'); return r.length ? r[r.length - 1] : null }
    function val(row, dec, unit) { return row ? fmtNum(row.value, dec) + (unit ? ' ' + unit : '') : '待补' }
    var lac = last('LACTATE'), pct = last('PCT'), wbc = last('WBC'), alb = last('ALB')
    var primaries = ensureEmergencyHospitals(prof).filter(function (h) { return Number(h.rank) === 1 })
    var er1 = primaries.filter(function (h) { return h.group === 'gi_surg_er' })[0] || primaries[0]
    var medText = meds.map(function (m) { return m.name + (m.schedule ? '（' + m.schedule + '）' : '') }).join('；')
    var drugText = ep.antiAngiogenicDrug ? (ep.antiAngiogenicDrug + (ep.daysSinceLastDose != null ? ' · 末次距今 ' + ep.daysSinceLastDose + ' 天' : '') + ' · 永久停用') : '无近期抗血管生成用药记录'

    var plainSummary = [
      '【急诊 30 秒交接摘要 · 小护胃宝 GiPerfPal】',
      '患者：' + prof.name + (prof.ageYears != null ? '（' + prof.ageYears + '岁）' : ''),
      '背景：' + (prof.primaryTumorText || prof.tag || '—'),
      '发作与体征原话：' + (ep.painNatureVerbatim || '—') + ' / ' + (ep.peritonealSignsVerbatim || '—'),
      '影像游离气体原话：' + (ep.imagingFreegasVerbatim || '—'),
      '双红线：NPO ' + (ep.npoStartedAt ? '自 ' + ep.npoStartedAt : '待补') + '；抗血管生成药 ' + drugText,
      '最新指标：乳酸 ' + val(lac, 1, 'mmol/L') + ' · PCT ' + val(pct, 2, 'ng/mL') + ' · WBC ' + val(wbc, 1, '×10⁹/L') + ' · Alb ' + val(alb, 1, 'g/L'),
      '在用药物：' + (medText || '待补'),
      '首选送医：' + (er1 ? (er1.name + ' ' + (er1.dept || '') + ' ' + (er1.doctor || '') + ' ' + (er1.phone || '')) : '未设置首选送医')
    ].join('\n')

    var bodyHtml = '<div class="er-card-modal">' +
      '<div class="er-banner">🚨 突发剧烈腹痛、板状腹、持续呕吐、意识改变或血压偏低请立即拨打 120；途中严禁进食进水、灌肠或服泻药！以下为脱敏客观交接卡（不含私密记录）：</div>' +
      '<div class="kv-grid er-grid5">' +
        '<div><span>① 患者与肿瘤/用药背景</span><strong>' + esc(prof.name) + (prof.ageYears != null ? ' · ' + esc(prof.ageYears) + '岁' : '') + '</strong><small>' + esc(prof.primaryTumorText || prof.tag || '—') + '</small></div>' +
        '<div><span>② 穿孔发作与影像原话</span><strong>' + esc(ep.painNatureVerbatim || '—') + '</strong><small>' + esc(ep.imagingFreegasVerbatim || '—') + '</small></div>' +
        '<div><span>③ 双红线（NPO / 抗血管生成药）</span><strong>NPO ' + esc(ep.npoStartedAt || '待补') + '</strong><small>' + esc(drugText) + '</small></div>' +
        '<div><span>④ 最新感染灌注指标</span><strong>乳酸 ' + esc(val(lac, 1, '')) + ' · PCT ' + esc(val(pct, 2, '')) + '</strong><small>WBC ' + esc(val(wbc, 1, '')) + ' · Alb ' + esc(val(alb, 1, '')) + '</small></div>' +
        '<div><span>⑤ 首选送医（TOP 1）</span><strong>' + (er1 ? esc(er1.name) : '未设置') + '</strong><small>' + (er1 ? esc((er1.dept || '') + ' · ' + (er1.doctor || '') + ' · ' + (er1.phone || '')) : '请前往「资料与报告 → 应急医院和医生」配置') + '</small></div>' +
      '</div>' +
      '<div class="er-block"><strong>当前在用药物</strong><p>' + esc(medText || '暂未登记在用药物') + '</p></div>' +
      '<div class="er-block"><strong>主管医生行动计划原话</strong><p>' + esc(prof.actionPlan || '暂未登记医生行动计划原话') + '</p></div>' +
      '<div class="er-block"><strong>🏠❤️ 各救治组首选送医（TOP 1）</strong>' +
        (primaries.length
          ? '<ul>' + primaries.map(function (h) {
              return '<li><span class="tag ok">' + esc(groupLabelOf(h.group)) + '</span> <strong>' + esc(h.name) + '</strong> · ' + esc(h.dept || '') + ' · ' + esc(h.doctor || '') + ' · <b>' + esc(h.phone || '') + '</b>' + (h.capabilityVerified ? ' <span class="tag ok">✓ 已核能力</span>' : ' <span class="tag warn">⚠️ 未核能力</span>') + '</li>'
            }).join('') + '</ul>'
          : '<p class="muted">暂未设置首选送医医院，请前往「资料与报告 → 应急医院和医生」配置。</p>') +
      '</div>' +
    '</div>'

    openFormDialog('🚑 急诊医生 30 秒接手卡', bodyHtml, function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(plainSummary).then(function () { showToast('已复制 30 秒急诊交接摘要到剪贴板') }).catch(function () { showToast('已展示急诊接手卡') })
      } else {
        showToast('已展示急诊接手卡')
      }
    }, '复制 30 秒交接摘要')
  }

  function persistRecord(kind, payload, localApply) {
    var prof = currentProfile()
    if (window.GIP_LIVE_API) {
      apiPost('/api/records', { kind: kind, profileKey: prof.id, payload: payload })
        .then(function () { refreshFromServer(function () {}); showToast('已保存到本机 SQLite') })
        .catch(function () { showToast('保存失败，请稍后重试') })
    } else {
      localApply(prof)
      render()
      showToast('已保存（演示态）')
    }
  }

  function saveUnifiedScoreData(prof, inp) {
    var evalDate = inp.date || data().TODAY
    var candidates = [
      { metricKey: 'LACTATE', value: inp.lactate }, { metricKey: 'PCT', value: inp.pct }, { metricKey: 'WBC', value: inp.wbc }
    ]
    var labsToSave = []
    candidates.forEach(function (c) {
      var n = numOrNull(c.value)
      if (n != null) labsToSave.push({ metricKey: c.metricKey, value: n, date: evalDate, carePhase: '评分试算联动', method: '统一评分录入', org: '患者自录' })
    })
    var savedCopy = Object.assign({}, inp)
    state.scoreDraft = savedCopy
    state.scoreSynced = true
    persistRecord('unified_score', { inputs: savedCopy, labsToSave: labsToSave }, function (p) {
      p.scoreInputs = Object.assign({}, savedCopy)
      if (labsToSave.length) {
        p.labs = (p.labs || []).concat(labsToSave.map(function (l) {
          var d = defOf(l.metricKey)
          return { metricKey: l.metricKey, date: l.date, value: l.value, unit: d ? d.unit : '', carePhase: l.carePhase, method: l.method, org: l.org }
        }))
      }
    })
  }

  function persistHospitals(prof) {
    var list = ensureEmergencyHospitals(prof)
    persistRecord('emergency_hospitals', { hospitals: list }, function () {})
  }

  function handleV2Action(act, el, prof) {
    if (act === 'open-er-card') { openErCardModal(prof); return true }
    if (act === 'jump-hospitals') {
      state.hospGroupFilter = el.getAttribute('data-group') || 'all'
      state.page = 'records'
      state.sub.records = 'hospitals'
      render()
      return true
    }
    if (act === 'filter-hosp-group') { state.hospGroupFilter = el.getAttribute('data-group') || 'all'; render(); return true }
    if (act === 'score-mode') { state.scoreMode = el.getAttribute('data-mode') === 'voice' ? 'voice' : 'manual'; render(); return true }
    if (act === 'fill-voice-score-demo') {
      state.voiceDraftText = '起病 30 小时，收缩压 86，呼吸 24，体温 38.6，意识清楚，白细胞 15.2，PCT 3.4，乳酸 4.1，合并冠心病糖尿病，已绝对禁食水，未灌肠，末次贝伐珠单抗 15 天。'
      render()
      return true
    }
    if (act === 'parse-save-voice-score') {
      var vEl = $('#voice-score-input')
      var vTxt = vEl ? vEl.value : state.voiceDraftText
      if (!String(vTxt || '').trim()) { showToast('请先输入或填入急诊口述摘要'); return true }
      state.voiceDraftText = vTxt
      saveUnifiedScoreData(prof, parseVoiceScoreText(vTxt, activeScoreInputs(prof)))
      return true
    }
    if (act === 'save-unified-score') { saveUnifiedScoreData(prof, activeScoreInputs(prof)); return true }
    if (act === 'reset-unified-score') {
      state.scoreDraft = defaultScoreInputs(prof)
      state.scoreSynced = true
      render()
      showToast('已恢复档案已存评分输入')
      return true
    }
    if (act === 'toggle-hosp-verify') {
      var hid = el.getAttribute('data-hosp-id')
      ensureEmergencyHospitals(prof).forEach(function (h) { if (h.id === hid) h.capabilityVerified = Boolean(el.checked) })
      persistHospitals(prof)
      return true
    }
    if (act === 'set-hosp-primary') {
      var pid = el.getAttribute('data-hosp-id')
      var plist = ensureEmergencyHospitals(prof)
      var target = plist.filter(function (h) { return h.id === pid })[0]
      if (!target) return true
      if (!target.capabilityVerified) {
        showToast('请先勾选「🔒 防送错医院救治能力强制打勾门禁」再设为首选送医！')
        return true
      }
      var sameGroup = plist.filter(function (h) { return h.group === target.group && h.id !== target.id })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      target.rank = 1
      sameGroup.forEach(function (h, idx) { h.rank = idx + 2 })
      persistHospitals(prof)
      return true
    }
    if (act === 'move-hosp-up' || act === 'move-hosp-down') {
      var mid = el.getAttribute('data-hosp-id')
      var allH = ensureEmergencyHospitals(prof)
      var curH = allH.filter(function (h) { return h.id === mid })[0]
      if (!curH) return true
      var grpList = allH.filter(function (h) { return h.group === curH.group })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      var pos = grpList.indexOf(curH)
      var swapPos = act === 'move-hosp-up' ? pos - 1 : pos + 1
      if (swapPos < 0 || swapPos >= grpList.length) return true
      var tmp = grpList[pos]; grpList[pos] = grpList[swapPos]; grpList[swapPos] = tmp
      grpList.forEach(function (h, idx) { h.rank = idx + 1 })
      persistHospitals(prof)
      return true
    }
    if (act === 'del-emerg-hospital') {
      var did = el.getAttribute('data-hosp-id')
      var delItem = null
      prof.emergencyHospitals = ensureEmergencyHospitals(prof).filter(function (h) {
        if (h.id === did) { delItem = h; return false }
        return true
      })
      if (delItem) normalizeGroupRanks(prof, delItem.group)
      persistHospitals(prof)
      return true
    }
    if (act === 'add-emerg-hospital' || act === 'edit-emerg-hospital') {
      var isEdit = act === 'edit-emerg-hospital'
      var editId = isEdit ? el.getAttribute('data-hosp-id') : ''
      var existing = isEdit ? ensureEmergencyHospitals(prof).filter(function (h) { return h.id === editId })[0] : null
      var initGrp = existing ? existing.group : (state.hospGroupFilter !== 'all' ? state.hospGroupFilter : 'gi_surg_er')
      var grpOpts = emergencyHospitalGroups().map(function (g) {
        return '<option value="' + esc(g.key) + '"' + (g.key === initGrp ? ' selected' : '') + '>' + esc(g.label) + '</option>'
      }).join('')
      function ev(k) { return esc(existing && existing[k] != null ? existing[k] : '') }
      openFormDialog(isEdit ? '编辑应急医院与医生' : '新增应急医院与医生',
        '<label>救治路径分组 *<select name="group">' + grpOpts + '</select></label>' +
        '<label>医院名称 *<input name="name" required value="' + ev('name') + '" placeholder="如：示范中心医院（胃肠急诊外科）"></label>' +
        '<label>接诊科室<input name="dept" value="' + ev('dept') + '" placeholder="如：胃肠外科急诊 / 介入科"></label>' +
        '<label>对接医生/团队<input name="doctor" value="' + ev('doctor') + '" placeholder="如：周明远 主任"></label>' +
        '<label>急诊/联络电话<input name="phone" value="' + ev('phone') + '" placeholder="如：010-81001401"></label>' +
        '<label>距家距离 (km)<input name="distanceKm" type="number" step="0.1" value="' + ev('distanceKm') + '" placeholder="如：3.6"></label>' +
        '<label>救治能力与绿色通道备注<input name="note" value="' + ev('note') + '" placeholder="如：24h 急诊手术室 + 腹腔镜修补"></label>' +
        '<label class="chk-pill"><input type="checkbox" name="capabilityVerified" value="1"' + (existing && existing.capabilityVerified ? ' checked' : '') + '><span>🔒 已核实该院具备对应救治能力（防送错医院门禁）</span></label>',
        function (fd) {
          var v = { group: fd.get('group'), name: String(fd.get('name') || '').trim(), dept: fd.get('dept') || '', doctor: fd.get('doctor') || '', phone: fd.get('phone') || '', distanceKm: fd.get('distanceKm'), note: fd.get('note') || '', cap: Boolean(fd.get('capabilityVerified')) }
          if (!v.name) return
          var dist = v.distanceKm !== '' && v.distanceKm != null ? Number(v.distanceKm) : null
          var hsList = ensureEmergencyHospitals(prof)
          if (existing) {
            var oldGrp = existing.group
            existing.group = v.group; existing.name = v.name; existing.dept = v.dept; existing.doctor = v.doctor
            existing.phone = v.phone; existing.distanceKm = dist; existing.note = v.note; existing.capabilityVerified = v.cap
            if (oldGrp !== v.group) {
              normalizeGroupRanks(prof, oldGrp)
              existing.rank = hsList.filter(function (h) { return h.group === v.group }).length
            }
          } else {
            hsList.push({
              id: 'eh-' + Date.now().toString(36), group: v.group,
              rank: hsList.filter(function (h) { return h.group === v.group }).length + 1,
              name: v.name, dept: v.dept, doctor: v.doctor, phone: v.phone, distanceKm: dist, capabilityVerified: v.cap, note: v.note
            })
          }
          normalizeGroupRanks(prof, v.group)
          persistHospitals(prof)
        }, '保存')
      return true
    }
    return false
  }

  function renderTreatment(prof, sub) {
    if (sub === 'modality_cards') return renderModalityCards(prof)
    if (sub === 'episodes') {
      var eps = filterPublicRecords(prof.episodes)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>穿孔发作时间轴、NPO 减压与抗血管生成洗脱红线</h2><p>结构化记录突发剧痛起病、NPO/NG 管时间、抗血管生成末次给药天数与双安全红线，不作临床裁定</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-episode">＋ 记录新穿孔/评估事件</button></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          var drugTag = ep.antiAngiogenicDrug
            ? '<span class="tag warn">' + esc(ep.antiAngiogenicDrug) + (ep.daysSinceLastDose != null ? ' · 末次 ' + ep.daysSinceLastDose + ' 天' : '') + ' · 永久停用</span>'
            : '<span class="tag ok">无近期抗血管生成用药</span>'
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · 起病 ' + esc(ep.onsetAt || '—') + '</strong> ' + drugTag +
            '<p class="item-body">NPO 启动：' + esc(ep.npoStartedAt || '—') + ' · NG 管减压：' + esc(ep.ngTubePlacedAt || '—') + ' · 外科会诊/手术：' + esc(ep.surgicalConsultAt || '—') + '</p>' +
            '<small>红线1：' + esc(ep.npoRedlineNote || '—') + ' ｜ 红线2：' + esc(ep.washoutRedlineNote || '—') + (ep.org ? ' · ' + ep.org : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无穿孔发作记录</li>') + '</ul>' +
      '</section>'
    }

    var trs = prof.treatments || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>4 条治疗泳道历程（同步展示于一图秀顶部）</h2><p>覆盖 NPO+NG 管胃肠减压、广谱抗感染（G-/厌氧菌）、急诊修补/造瘘术及 TPN 向 EN 营养过渡</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
      '<ul class="list">' + (trs.map(function (t) {
        return '<li><div><strong><span class="dot" style="background:' + swimColor(t.courseKind) + ';display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;"></span>' + esc(t.title) + '</strong> <span class="tag">' + esc(t.statusText || '记录中') + '</span>' +
          '<p class="item-body">' + esc(t.regimenText || '') + '</p>' +
          '<small>' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + ' · ' + esc(courseKindLabel(t.courseKind)) + (t.safetyNote ? ' · ' + esc(t.safetyNote) : '') + (t.org ? ' · ' + t.org : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无治疗记录</li>') + '</ul>' +
      '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
    '</section>'
  }

  function renderCare(prof, sub) {
    if (sub === 'scores_unified') return renderUnifiedScores(prof)
    var eps = filterPublicRecords(prof.episodes)
    if (sub === 'imaging_verbatim') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>立位腹平片 / 腹部 CT 游离气体原话照录</h2><p>仅原文摘录放射科关于膈下游离气体、肠壁外游离气体与水溶性造影结果，绝不自动生成诊断结论</p></div></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · ' + esc(ep.org || '急诊/影像科') + '</strong>' +
            '<p class="item-body">' + esc(ep.imagingFreegasVerbatim || '未登记影像游离气体原话') + '</p>' +
            '<small>' + esc(ep.note || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无影像照录</li>') + '</ul>' +
      '</section>'
    }

    return '<section class="card">' +
      '<div class="card-head"><div><h2>急性腹痛与腹膜刺激征（板状腹）客观要素照录</h2><p>仅完整保存起病时间、疼痛性质原话与医生查体记录之板状腹/压痛反跳痛原文，不指导自行按压腹部自测</p></div></div>' +
      '<ul class="list">' + (eps.map(function (ep) {
        return '<li><div><strong>' + esc(ep.episodeDate) + ' · 背景：' + esc(prof.primaryTumorText || '—') + '</strong>' +
          '<p class="item-body"><b>腹痛性质原话：</b>' + esc(ep.painNatureVerbatim || '待补充') + '</p>' +
          '<p class="item-body"><b>查体腹膜刺激征原话：</b>' + esc(ep.peritonealSignsVerbatim || '待补充') + '</p>' +
          '<small>' + esc(ep.org || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无客观体征记录</li>') + '</ul>' +
    '</section>'
  }

  function renderTrials(prof, sub) {
    if (sub === 'saved') {
      var saved = prof.savedTrials || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>已收藏待问临床试验（' + saved.length + ' 项）</h2><p>登记状态一律未核实，仅供复诊与胃肠外科/肿瘤科医生讨论</p></div></div>' +
        '<ul class="list">' + (saved.map(function (s) {
          return '<li><div><strong>' + esc(s.nctId) + '</strong> <span class="tag ok">' + esc(s.tierLabel) + '</span><small>' + esc(s.statusNote || '登记状态，未核实') + ' · 命中 ' + esc(s.matchedCount) + '/' + esc(s.checkedCount) + '（待确认 ' + esc(s.unknownCount) + '）</small></div></li>'
        }).join('') || '<li class="muted">暂无已收藏试验</li>') + '</ul>' +
      '</section>'
    }

    var TM = window.TrialMatch
    var records = state.trialRecords || data().TRIAL_STUDIES || []
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()
    var filtered = records.filter(function (r) {
      if (!kw) return true
      return JSON.stringify(r).toLowerCase().indexOf(kw) >= 0
    })

    var prefsWithHistory = Object.assign({}, state.trialPrefs, {
      hasPerforationHistory: (prof.episodes || []).length > 0
    })

    var cardsHtml = filtered.map(function (r) {
      var sc = TM ? TM.matchTrial(r, prefsWithHistory) : { pct: null, tier: '需补充信息', evidence: [], matchedCount: 0, checkedCount: 0, honestyNote: '' }
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'warn' : '')
      var evHtml = (sc.evidence || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(r.title || r.fullTitle) + '</h3><span class="tag">' + esc(r.nctId) + '</span>' + (r.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc(r.phase || '未注明分期') + ' · ' + esc(r.rawStudyType || '') + ' · 登记状态未核实（快照 ' + esc(r.snapshotDate || '2026-11-28') + '）</p>' +
          '<p class="tc-sub">适应症：' + esc((r.conditions || []).join(' / ') || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.honestyNote) + '</span><a class="btn-mini" href="' + esc(r.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a></div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.matchedCount) + ' / ' + esc(sc.checkedCount) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔与围手术营养临床试验粗筛对照（快照共 ' + (state.trialSnapshotTotal || records.length) + ' 项）</h2><p>仅对照客观快照字段；健康志愿者/预防性疫苗试验一律硬排除（pct: 0, 硬性条件不满足）；含抗血管生成干预会显式提示既往穿孔排除风险</p></div></div>' +
      '<div class="toolbar wrap">' +
        '<select id="trial-type" aria-label="研究类型">' +
          '<option value="all"' + (state.trialPrefs.type === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="interventional"' + (state.trialPrefs.type === 'interventional' ? ' selected' : '') + '>干预性研究</option>' +
          '<option value="observational"' + (state.trialPrefs.type === 'observational' ? ' selected' : '') + '>观察性研究</option>' +
        '</select>' +
        '<select id="trial-region" aria-label="地区偏好">' +
          '<option value="all"' + (state.trialPrefs.region === 'all' ? ' selected' : '') + '>全部地区</option>' +
          '<option value="china"' + (state.trialPrefs.region === 'china' ? ' selected' : '') + '>优先中国/港澳台中心</option>' +
        '</select>' +
        '<select id="trial-phase" aria-label="临床阶段">' +
          '<option value="all"' + (state.trialPrefs.phase === 'all' ? ' selected' : '') + '>全部阶段</option>' +
          '<option value="acute_repair"' + (state.trialPrefs.phase === 'acute_repair' ? ' selected' : '') + '>急性修补与腹腔抗感染</option>' +
          '<option value="nutrition_stoma"' + (state.trialPrefs.phase === 'nutrition_stoma' ? ' selected' : '') + '>肠内营养过渡与造口还纳</option>' +
        '</select>' +
        '<input type="search" id="trial-kw" placeholder="筛选词（如 perforation / enteral / stoma）" value="' + esc(state.trialPrefs.keyword) + '">' +
      '</div>' +
      '<div class="trial-list">' + (cardsHtml || '<p class="muted">未检索到匹配快照，或正在从本机快照加载…</p>') + '</div>' +
    '</section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'hospitals') return renderEmergencyHospitals(prof)
    if (sub === 'meds') {
      var meds = filterPublicRecords(prof.meds)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>在用与永久停用药物（原医嘱照录）</h2><p>包含抗感染、抑酸、肠内营养粉剂及穿孔后永久停用之抗血管生成药标记</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-med">＋ 记录用药</button></div>' +
        '<ul class="list">' + (meds.map(function (m) {
          return '<li><div><strong>' + esc(m.name) + '</strong><p class="item-body">' + esc(m.schedule || '') + '</p><small>起始 ' + esc(m.since || '—') + (m.note ? ' · ' + esc(m.note) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无用药记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'hospitals') {
      var hosps = prof.hospitals || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>就诊医院与胃肠外科/肿瘤科</h2><p>用于急诊或 MDT 转诊时快速核对联系人</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-hospital">＋ 登记医院</button></div>' +
        '<ul class="list">' + (hosps.map(function (h) {
          return '<li><div><strong>' + esc(h.name) + '</strong><p class="item-body">' + esc(h.dept || '—') + '</p><small>' + esc(h.contact || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'import') {
      var candHtml = (state.lastImportCandidates || []).map(function (c) {
        return '<li><div><strong>' + esc(c.sourceText || c.metricCode) + '</strong><small>日期：' + esc(c.occurredAt || '未识别') + ' · 通道：' + esc(c.channel || 'local') + '</small></div>' +
          '<button type="button" class="btn-mini" data-action="verify-candidate" data-cid="' + esc(c.candidateId) + '">核对入库</button></li>'
      }).join('')
      return '<section class="card">' +
        '<div class="card-head"><div><h2>本机检验单文本抽取（MinerU 候选队列）</h2><p>支持粘贴 WBC、ANC、PCT、CRP、血乳酸、Hb、白蛋白等文本，抽取后进入待核对队列（in_use=0），人工确认后再入库</p></div></div>' +
        '<textarea id="local-extract-text" rows="5" placeholder="示例：\n2026-11-28\n白细胞计数: 8.2 ×10⁹/L\nPCT: 0.38 ng/mL\nCRP: 28.0 mg/L\n血乳酸: 1.1 mmol/L\n白蛋白: 33.4 g/L"></textarea>' +
        '<div class="toolbar"><button type="button" class="btn-primary" data-action="run-local-extract">执行本机抽取</button></div>' +
        '<ul class="list">' + (candHtml || '<li class="muted">尚未产生待核对候选</li>') + '</ul>' +
      '</section>'
    }

    var reports = filterPublicRecords(prof.reports)
    var docs = filterPublicRecords(prof.docs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>影像、造影与检验原件档案登记</h2><p>原始文件与核对事实分表存放，避免信息混淆</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-doc">＋ 登记原件</button></div>' +
      '<ul class="list">' + (reports.map(function (r) {
        return '<li><div><strong>' + esc(r.title) + '</strong> <span class="tag">' + esc(r.sourceState || '原件已登记') + '</span><p class="item-body">' + esc(r.keyFinding || '') + '</p><small>' + esc(r.reportedOn || '') + ' · ' + esc(r.kind || '') + '</small></div></li>'
      }).join('') || '') +
      (docs.map(function (d) {
        return '<li><div><strong>' + esc(d.name) + '</strong> <span class="tag ok">' + esc(d.state || '已登记') + '</span><small>' + esc(d.docDate || '') + ' · ' + esc(d.docType || '') + '</small></div></li>'
      }).join('') || '') + '</ul>' +
    '</section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feels = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>私密感受记录（三出口严格隔离）</h2><p>默认 is_private=1：绝不进入看板公开摘要、外科 MDT 复诊导出与 AI 对话上下文</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 记一条私密感受</button></div>' +
        '<ul class="list">' + (feels.map(function (f) {
          return '<li><div><strong>' + esc(f.topic || '私密自述') + '</strong> <span class="tag warn">私密隔离</span><p class="item-body">' + esc(f.body) + '</p><small>' + esc(f.notedOn || '') + ' · ' + esc(f.author || '患者') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无私密感受记录</li>') + '</ul>' +
      '</section>'
    }

    var prep = filterPublicRecords(prof.visitPrep)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>胃肠外科 / 肿瘤科 MDT 问题清单（可一键送到 AI 整理）</h2><p>仅包含公开记录与勾选导出条目，绝不含私密感受</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="send-ai-summary">送到 AI 整理</button><button type="button" class="btn-primary" data-action="add-visit-prep">＋ 新增待问问题</button></div></div>' +
      '<ul class="list">' + (prep.map(function (v) {
        return '<li><div><span class="tag">' + esc(v.sourceRef || v.kind) + '</span> <strong>' + esc(v.content) + '</strong><small>' + esc(v.addedOn || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无待问问题</li>') + '</ul>' +
    '</section>'
  }

  function openFormDialog(title, fieldsHtml, onSubmit, submitLabel) {
    var dlg = $('#dialog'), body = $('#dialog-body'), titleEl = $('#dialog-title'), form = $('#dialog-form'), subBtn = $('#dialog-submit')
    if (!dlg || !body || !titleEl || !form) return
    titleEl.textContent = title
    if (subBtn) subBtn.textContent = submitLabel || '保存'
    body.innerHTML = fieldsHtml
    form.onsubmit = function (ev) {
      ev.preventDefault()
      onSubmit(new FormData(form))
      dlg.close()
    }
    dlg.showModal()
  }

  function apiPost(path, payload) {
    var base = window.GIP_API_BASE || ''
    return fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json() })
  }

  function refreshFromServer(fallbackFn) {
    if (!window.GIP_LIVE_API) { fallbackFn(); render(); return }
    var base = window.GIP_API_BASE || ''
    fetch(base + '/api/bootstrap').then(function (r) { return r.json() }).then(function (b) {
      if (b && Array.isArray(b.profiles)) {
        window.DEMO_DATA.profiles = b.profiles
        render()
      }
    }).catch(function () { fallbackFn(); render() })
  }

  function handleAction(action, el) {
    var prof = currentProfile()
    if (handleV2Action(action, el, prof)) return
    if (action === 'go-page') {
      state.page = el.getAttribute('data-to') || 'dashboard'
      render()
    } else if (action === 'send-ai-summary') {
      postAgentDraft(buildPublicSummaryDraft(prof))
    } else if (action === 'create-subject') {
      openFormDialog('新建消化道穿孔随访档案',
        '<label>姓名/称呼<input name="name" required placeholder="例如：李先生"></label>' +
        '<label>年龄（岁）<input name="ageYears" type="number" min="0" max="120"></label>' +
        '<label>档案标签<input name="tag" placeholder="例如：抗血管生成穿孔术后随访"></label>' +
        '<label>原发肿瘤与抗血管生成/支架背景<input name="primaryTumorText" placeholder="例如：胃癌 / 贝伐珠单抗或金属支架"></label>',
        function (fd) {
          var payload = {
            name: fd.get('name'),
            ageYears: fd.get('ageYears') ? Number(fd.get('ageYears')) : null,
            tag: fd.get('tag') || '新建消化道穿孔随访档案',
            primaryTumorText: fd.get('primaryTumorText') || ''
          }
          if (window.GIP_LIVE_API) {
            apiPost('/api/subjects', payload).then(function (res) {
              if (res && res.ok) { state.profileId = res.profileKey; refreshFromServer(function () {}); showToast('档案已创建') }
            })
          } else {
            var k = 'gip-' + Date.now().toString(36)
            data().profiles.push({
              id: k, name: payload.name, ageYears: payload.ageYears, tag: payload.tag,
              headline: payload.name + ' 的本机消化道穿孔随访档案', primaryTumorText: payload.primaryTumorText,
              anchorDate: data().TODAY, dashKeys: ['LACTATE', 'PCT', 'CRP', 'ALB'],
              episodes: [], treatments: [], labs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], emergencyHospitals: [], scoreInputs: null, savedTrials: []
            })
            state.profileId = k
            render()
            showToast('档案已创建（演示态）')
          }
        })
    } else if (action === 'add-lab') {
      var opts = metricDefs().map(function (d) { return '<option value="' + esc(d.key) + '">' + esc(d.title) + ' (' + esc(d.unit) + ')</option>' }).join('')
      openFormDialog('记录化验与体征指标',
        '<label>指标<select name="metricKey">' + opts + '</select></label>' +
        '<label>数值<input name="value" type="number" step="0.01" required></label>' +
        '<label>补充说明（可选，如引流液性状/气腹状态）<input name="valueText" placeholder="例如：清亮 / 气腹吸收"></label>' +
        '<label>日期<input name="date" type="date" value="' + esc(data().TODAY) + '"></label>' +
        '<label>机构/来源<input name="org" value="患者自录"></label>',
        function (fd) {
          var rec = { metricKey: fd.get('metricKey'), value: Number(fd.get('value')), valueText: fd.get('valueText') || null, date: fd.get('date'), org: fd.get('org') }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'lab', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('指标已保存') })
          } else {
            prof.labs = prof.labs || []; prof.labs.push(rec); render(); showToast('指标已保存')
          }
        })
    } else if (action === 'add-episode') {
      openFormDialog('记录消化道穿孔发作与洗脱窗要素',
        '<label>发作/手术日期<input name="episodeDate" type="date" value="' + esc(data().TODAY) + '"></label>' +
        '<label>突发腹痛原话<input name="painNatureVerbatim" placeholder="例如：突发下腹刀割样剧痛，NRS 9分"></label>' +
        '<label>板状腹/腹膜刺激征原话<input name="peritonealSignsVerbatim" placeholder="医生查体原话"></label>' +
        '<label>立位腹平片/CT 游离气体原话<input name="imagingFreegasVerbatim" placeholder="膈下/肠壁外游离气体原话"></label>' +
        '<label>近90天抗血管生成药物<input name="antiAngiogenicDrug" placeholder="例如：贝伐珠单抗（无则留空）"></label>' +
        '<label>末次给药距今天数<input name="daysSinceLastDose" type="number" min="0" placeholder="例如：11"></label>',
        function (fd) {
          var rec = {
            episodeDate: fd.get('episodeDate'),
            painNatureVerbatim: fd.get('painNatureVerbatim') || '',
            peritonealSignsVerbatim: fd.get('peritonealSignsVerbatim') || '',
            imagingFreegasVerbatim: fd.get('imagingFreegasVerbatim') || '',
            antiAngiogenicDrug: fd.get('antiAngiogenicDrug') || null,
            daysSinceLastDose: fd.get('daysSinceLastDose') ? Number(fd.get('daysSinceLastDose')) : null,
            npoRedlineNote: '已核对：NPO 绝对禁食禁水，严禁灌肠/泻药/止痛药掩盖体征',
            washoutRedlineNote: '已核对：穿孔后永久停用抗血管生成药，择期手术须≥28天洗脱窗'
          }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'episode', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('发作记录已保存') })
          } else {
            prof.episodes = prof.episodes || []; prof.episodes.push(rec); render(); showToast('发作记录已保存')
          }
        })
    } else if (action === 'add-treatment') {
      openFormDialog('记录穿孔治疗泳道事件',
        '<label>泳道类型<select name="courseKind"><option value="npo_ng">NPO + 胃肠减压</option><option value="abx_broad">广谱抗感染（G-/厌氧菌）</option><option value="surgery_repair">急诊修补/造瘘与还纳评估</option><option value="nutrition_tpn_en">TPN 向 EN 营养过渡</option></select></label>' +
        '<label>简短标签（用于泳道）<input name="title" required placeholder="例如：TPN→EN过渡"></label>' +
        '<label>完整方案原话<input name="regimenText" placeholder="药物剂量/营养热卡与途径"></label>' +
        '<label>开始日期<input name="startDate" type="date" value="' + esc(data().TODAY) + '"></label>',
        function (fd) {
          var rec = { courseKind: fd.get('courseKind'), title: fd.get('title'), regimenText: fd.get('regimenText'), startDate: fd.get('startDate'), statusText: '进行中' }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'treatment', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('治疗事件已保存') })
          } else {
            prof.treatments = prof.treatments || []; prof.treatments.push(rec); render(); showToast('治疗事件已保存')
          }
        })
    } else if (action === 'add-med') {
      openFormDialog('记录在用/停用药物',
        '<label>药物名称<input name="name" required></label><label>医嘱用法或永久停用标记<input name="schedule"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), schedule: fd.get('schedule'), since: data().TODAY }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'med', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('用药已保存') })
          } else { prof.meds = prof.meds || []; prof.meds.push(rec); render() }
        })
    } else if (action === 'add-hospital') {
      openFormDialog('登记就诊医院',
        '<label>医院名称<input name="name" required></label><label>科室<input name="dept"></label><label>联系方式<input name="contact"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), dept: fd.get('dept'), contact: fd.get('contact') }
          if (window.GIP_LIVE_API) {
            apiPost('/api/hospitals', { profileKey: prof.id, name: rec.name, dept: rec.dept, contact: rec.contact }).then(function () { refreshFromServer(function () {}); showToast('医院已保存') })
          } else { prof.hospitals = prof.hospitals || []; prof.hospitals.push(rec); render() }
        })
    } else if (action === 'add-doc') {
      openFormDialog('登记报告原件',
        '<label>资料名称<input name="name" required></label><label>类型<input name="docType" value="影像/造影/检验原件"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), docType: fd.get('docType'), docDate: data().TODAY, state: '已登记' }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'doc', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('原件已登记') })
          } else { prof.docs = prof.docs || []; prof.docs.push(rec); render() }
        })
    } else if (action === 'add-visit-prep') {
      openFormDialog('新增外科/肿瘤科 MDT 待问问题',
        '<label>问题内容<textarea name="content" rows="3" required></textarea></label><label>来源标签<input name="sourceRef" value="MDT沟通"></label>',
        function (fd) {
          var rec = { kind: 'question', content: fd.get('content'), sourceRef: fd.get('sourceRef'), addedOn: data().TODAY, selectedForExport: true }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'visit_prep', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('问题已保存') })
          } else { prof.visitPrep = prof.visitPrep || []; prof.visitPrep.push(rec); render() }
        })
    } else if (action === 'add-feeling') {
      openFormDialog('记一条私密感受（三出口隔离）',
        '<label>主题<input name="topic" placeholder="例如：禁食饥饿或造口护理担忧"></label><label>内容<textarea name="body" rows="3" required></textarea></label>',
        function (fd) {
          var rec = { kind: 'feel', topic: fd.get('topic'), body: fd.get('body'), notedOn: data().TODAY, author: '患者自述', private: true }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'feeling', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('私密感受已保存') })
          } else { prof.feelings = prof.feelings || []; prof.feelings.push(rec); render() }
        })
    } else if (action === 'run-local-extract') {
      var ta = $('#local-extract-text')
      var txt = ta ? ta.value : ''
      if (!txt.trim()) { showToast('请先粘贴化验单文本'); return }
      if (window.GIP_LIVE_API) {
        apiPost('/api/mineru/import', { profileKey: prof.id, files: [{ name: 'paste.txt', size: txt.length }] })
          .then(function (imp) {
            return apiPost('/api/mineru/extract-local', { batchRowId: imp.batchRowId, name: 'paste.txt', text: txt })
          }).then(function (ext) {
            state.lastImportCandidates = ext.candidates || []
            render()
            showToast(ext.note || '抽取完成')
          })
      } else {
        showToast('原型演示态未连接本机 SQLite，请启动服务端后执行抽取入库')
      }
    } else if (action === 'verify-candidate') {
      var cid = Number(el.getAttribute('data-cid'))
      if (window.GIP_LIVE_API && cid) {
        apiPost('/api/mineru/verify', { profileKey: prof.id, acceptIds: [cid] }).then(function (res) {
          state.lastImportCandidates = state.lastImportCandidates.filter(function (c) { return c.candidateId !== cid })
          refreshFromServer(function () {})
          showToast(res.note || '已核对入库')
        })
      }
    }
  }

  function render() {
    var ps = data().profiles || []
    var prof = currentProfile()
    var sel = $('#profile-select')
    if (sel) {
      sel.innerHTML = ps.map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === prof.id ? ' selected' : '') + '>' + esc(p.name) + (p.ageYears ? '（' + p.ageYears + '岁）' : '') + '</option>'
      }).join('')
    }
    var meta = $('#profile-meta')
    if (meta) meta.textContent = prof.tag || ''

    var verEl = $('#app-version'), buildEl = $('#app-build'), chipEl = $('#ver-chip')
    if (verEl) verEl.textContent = APP_INFO.version
    if (buildEl) buildEl.textContent = APP_INFO.build
    if (chipEl) chipEl.textContent = APP_INFO.version

    var nav = $('#nav')
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (it) {
        return '<button type="button" class="nav-item' + (state.page === it.key ? ' active' : '') + '" data-nav="' + it.key + '">' +
          '<strong>' + esc(it.label) + '</strong><span>' + esc(it.sub) + '</span></button>'
      }).join('')
    }

    var curNav = NAV_ITEMS.filter(function (n) { return n.key === state.page })[0] || NAV_ITEMS[0]
    var pt = $('#page-title'), psEl = $('#page-sub')
    if (pt) pt.textContent = curNav.label
    if (psEl) psEl.textContent = curNav.sub

    var curSub = state.sub[curNav.key] || curNav.subs[0].key
    var subtabs = $('#subtabs')
    if (subtabs) {
      subtabs.innerHTML = curNav.subs.map(function (s) {
        return '<button type="button" role="tab" class="subtab' + (curSub === s.key ? ' active' : '') + '" aria-selected="' + (curSub === s.key ? 'true' : 'false') + '" data-sub="' + s.key + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var main = $('#main')
    if (main) {
      if (state.page === 'dashboard') main.innerHTML = renderDashboard(prof, curSub)
      else if (state.page === 'metrics') main.innerHTML = renderMetrics(prof, curSub)
      else if (state.page === 'timeline') main.innerHTML = renderTimeline(prof, curSub)
      else if (state.page === 'treatment') main.innerHTML = renderTreatment(prof, curSub)
      else if (state.page === 'care') main.innerHTML = renderCare(prof, curSub)
      else if (state.page === 'trials') main.innerHTML = renderTrials(prof, curSub)
      else if (state.page === 'records') main.innerHTML = renderRecords(prof, curSub)
      else if (state.page === 'visits') main.innerHTML = renderVisits(prof, curSub)
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]')
      if (navBtn) { state.page = navBtn.getAttribute('data-nav'); render(); return }

      var subBtn = ev.target.closest('[data-sub]')
      if (subBtn) { state.sub[state.page] = subBtn.getAttribute('data-sub'); render(); return }

      var flipCard = ev.target.closest('[data-flip]')
      if (flipCard) {
        var k = flipCard.getAttribute('data-flip')
        state.flipped[k] = !state.flipped[k]
        flipCard.classList.toggle('flipped', state.flipped[k])
        return
      }

      var dot = ev.target.closest('[data-pin-metric]')
      if (dot) {
        var mk = dot.getAttribute('data-pin-metric'), idx = Number(dot.getAttribute('data-pin-idx'))
        var def = defOf(mk), rows = labsFor(currentProfile(), mk, state.range)
        if (def && rows[idx]) {
          state.pinnedPoint = { title: shortTitleOf(def), date: rows[idx].date, value: fmtNum(rows[idx].value, def.decimals), unit: def.unit, valueText: rows[idx].valueText || '', org: rows[idx].org }
          render()
        }
        return
      }

      var actBtn = ev.target.closest('[data-action]')
      if (actBtn) { handleAction(actBtn.getAttribute('data-action'), actBtn); return }
    })

    function syncUnifiedScoreFromForm(formEl) {
      var prof = currentProfile()
      var draft = Object.assign({}, activeScoreInputs(prof))
      var fd = new FormData(formEl)
      fd.forEach(function (v, k) { draft[k] = v })
      state.scoreDraft = draft
      state.scoreSynced = false
      var area = $('#score-live-area')
      if (area) area.innerHTML = renderScoreLiveArea(draft)
      var badge = $('#score-live-badge')
      if (badge) {
        badge.className = 'tag warn'
        badge.textContent = '⚡ 实时试算中（未保存）'
      }
    }

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.form && t.form.id === 'unified-score-form') { syncUnifiedScoreFromForm(t.form); return }
      if (t.id === 'profile-select') {
        state.profileId = t.value
        var prof = currentProfile()
        state.sel = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys.slice() : ['LACTATE', 'PCT', 'CRP', 'PAIN_NRS']
        state.pinnedPoint = null
        state.scoreDraft = null
        state.scoreSynced = true
        render()
      } else if (t.id === 'chart-range') {
        state.range = t.value; render()
      } else if (t.id === 'toggle-episodes') {
        state.showEpisodes = t.checked; render()
      } else if (t.hasAttribute('data-pick-metric')) {
        var k = t.getAttribute('data-pick-metric')
        var idx = state.sel.indexOf(k)
        if (t.checked && idx < 0) state.sel.push(k)
        if (!t.checked && idx >= 0) state.sel.splice(idx, 1)
        render()
      } else if (t.id === 'trial-type') { state.trialPrefs.type = t.value; render()
      } else if (t.id === 'trial-region') { state.trialPrefs.region = t.value; render()
      } else if (t.id === 'trial-phase') { state.trialPrefs.phase = t.value; render() }
    })

    document.addEventListener('input', function (ev) {
      var t = ev.target
      if (t.form && t.form.id === 'unified-score-form') { syncUnifiedScoreFromForm(t.form); return }
      if (t.id === 'voice-score-input') { state.voiceDraftText = t.value; return }
      if (t.id === 'trial-kw') { state.trialPrefs.keyword = t.value; render() }
    })

    document.addEventListener('dragstart', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card) return
      state.dragHospId = card.getAttribute('data-drag-hosp')
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move'
        ev.dataTransfer.setData('text/plain', state.dragHospId)
      }
    })

    document.addEventListener('dragover', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card || !state.dragHospId) return
      ev.preventDefault()
    })

    document.addEventListener('drop', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card || !state.dragHospId) return
      ev.preventDefault()
      var targetId = card.getAttribute('data-drag-hosp')
      var srcId = state.dragHospId
      state.dragHospId = null
      if (!srcId || !targetId || srcId === targetId) return
      var prof = currentProfile()
      var allH = ensureEmergencyHospitals(prof)
      var srcH = allH.filter(function (h) { return h.id === srcId })[0]
      var dstH = allH.filter(function (h) { return h.id === targetId })[0]
      if (!srcH || !dstH || srcH.group !== dstH.group) {
        showToast('仅支持同一救治分组内拖拽调整 TOP 1-3 顺序')
        return
      }
      var grpList = allH.filter(function (h) { return h.group === srcH.group })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      var fromIdx = grpList.indexOf(srcH), toIdx = grpList.indexOf(dstH)
      if (fromIdx < 0 || toIdx < 0) return
      grpList.splice(toIdx, 0, grpList.splice(fromIdx, 1)[0])
      grpList.forEach(function (h, idx) { h.rank = idx + 1 })
      persistHospitals(prof)
    })

    if ($('#btn-theme')) $('#btn-theme').onclick = function () {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length
      document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
    }
    if ($('#btn-font')) $('#btn-font').onclick = function () {
      state.largeFont = !state.largeFont
      document.body.classList.toggle('large', state.largeFont)
    }
    if ($('#btn-menu')) $('#btn-menu').onclick = function () {
      var sb = $('#sidebar'); if (sb) sb.classList.toggle('open')
    }
    if ($('#agent-toggle')) $('#agent-toggle').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.toggle('collapsed')
    }
    if ($('#btn-agent-close')) $('#btn-agent-close').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.add('collapsed')
    }
    if ($('#btn-agent-send')) $('#btn-agent-send').onclick = function () {
      var inp = $('#agent-input'), body = $('#agent-body')
      if (!inp || !body || !inp.value.trim()) return
      var txt = inp.value.trim()
      body.innerHTML += '<div class="agent-msg user">' + esc(txt) + '</div>' +
        '<div class="agent-msg bot">（演示模式）已收到脱敏复诊草稿；在 DSH Desktop 宿主态中，右侧将直接承接原生 AI 对话引擎。</div>'
      inp.value = ''
      body.scrollTop = body.scrollHeight
    }
    if ($('#dialog-close')) $('#dialog-close').onclick = function () { $('#dialog').close() }
    if ($('#dialog-cancel')) $('#dialog-cancel').onclick = function () { $('#dialog').close() }
  }

  window.GIP_APP = {
    info: APP_INFO,
    state: state,
    render: render
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindEvents()
    render()
  })
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.GIP_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.GIP_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.GIP_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[giperfpal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.GIP_APP) {
      window.GIP_APP.state.trialRecords = t.records
      if (t.total) window.GIP_APP.state.trialSnapshotTotal = t.total
      if (window.GIP_APP.state.page === 'trials') window.GIP_APP.render()
    }
  }).catch(function () {})
})()
