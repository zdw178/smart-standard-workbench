import { compareStandardCosts, evaluateHybridPlan } from '../shared/costEngine.mjs';

/**
 * 构建透明可见的智能体工具调用步骤（同时为大模型提供精确事实与计算结果）
 */
function buildToolTrace(scenario, baselineStd, targetStd, comparison, hybridPlan, uploadedDocs) {
  const stricterClauses = scenario.clauses.filter((c) => {
    const b = c.values[baselineStd.id];
    const t = c.values[targetStd.id];
    return b && t && b.display !== t.display;
  });

  const topDriver = comparison.drivers[0];
  const hybridSummary = hybridPlan?.isActive
    ? `；折中方案净增 ${hybridPlan.deltaAnnualWanVsBaseline >= 0 ? '+' : ''}${
        hybridPlan.deltaAnnualWanVsBaseline
      } 万元/年，较全盘立省 ${hybridPlan.savingAnnualWanVsTarget} 万元/年（-${hybridPlan.savingPctOfTargetDelta}%）`
    : '';

  const steps = [
    {
      id: 'step-1',
      tool: 'recall_standards',
      title: '智能召回适用标准栈',
      detail: `已锁定「${scenario.shortName}」场景：基准 ${baselineStd.code} vs 目标 ${targetStd.code}${
        uploadedDocs.length > 0 ? `（并挂载 ${uploadedDocs.length} 份自传文档）` : ''
      }`,
      status: 'done',
      durationMs: 120,
    },
    {
      id: 'step-2',
      tool: 'diff_clauses',
      title: '交叉比对条款与原文依据',
      detail: `识别出 ${stricterClauses.length} 项关键差异条款${
        hybridPlan?.isActive
          ? `（折中方案已松动 ${hybridPlan.compromisedClauses.length} 项、保留 ${hybridPlan.keptTargetClauses.length} 项目标红线）`
          : '（覆盖理化、微生物、工艺冷链与抽检）'
      }`,
      status: 'done',
      durationMs: 185,
    },
    {
      id: 'step-3',
      tool: 'run_cost_engine',
      title: hybridPlan?.isActive ? '调用条款级折中谈判算账引擎' : '调用确定性成本测算引擎',
      detail: `全盘单吨差 ${comparison.deltaPerTon.total >= 0 ? '+' : ''}${
        comparison.deltaPerTon.total
      } 元/吨（最大驱动：${topDriver.label}）${hybridSummary}`,
      status: 'done',
      durationMs: 95,
    },
  ];

  return { steps, stricterClauses };
}

/**
 * 当用户尚未配置外部 LLM API Key 或网络异常时，使用高水准“智能决策推理引擎”兜底，
 * 确保领导汇报现场零翻车，且所有数据 100% 与当前滑块实时联动！
 */
function buildSmartFallbackReply({ scenario, baselineStd, targetStd, params, comparison, hybridPlan, stricterClauses, uploadedDocs, question }) {
  const q = (question || '').toLowerCase();
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  const fmtWan = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)} 万元`;

  const dTon = comparison.deltaPerTon;
  const dAnnualWan = comparison.deltaAnnualWan;
  const top3 = comparison.drivers.slice(0, 3);

  // 如果当前已激活条款级折中方案，且用户在询问折中/谈判话术/方案评估，优先输出精准的折中谈判报告
  if (hybridPlan?.isActive && /折中|谈判|话术|省|底线|勾选|方案/.test(q)) {
    const compList = hybridPlan.compromisedClauses
      .map(
        (c, i) =>
          `${i + 1}. **${c.item}**：改用 \`${c.selectedDisplay}\`（${c.selectedStdCode}），较目标标准单条立省 **${(c.savingAnnualVsTarget / 10000).toFixed(1)} 万元/年**`
      )
      .join('\n');
    const keptList = hybridPlan.keptTargetClauses
      .slice(0, 4)
      .map((c) => `- **${c.item}**：坚守 \`${c.selectedDisplay}\`（满足客户核心质量底线）`)
      .join('\n');

    return `### 当前定制折中方案 · 商务谈判策略与财务底账

基于你刚刚勾选的条款组合（年产 **${params.annualTons.toLocaleString()} 吨**）：

- **全盘接受目标标准**：年增成本 **${fmtWan(dAnnualWan)}**（${sign(dTon.total)} 元/吨）
- **当前折中方案**：年增成本压降至 **${fmtWan(hybridPlan.deltaAnnualWanVsBaseline)}**（${sign(hybridPlan.deltaPerTonVsBaseline.total)} 元/吨），最低保本溢价降至 **${sign(hybridPlan.requiredPricePremiumPct)}%**
- **较全盘接受立省**：**${hybridPlan.savingAnnualWanVsTarget.toFixed(1)} 万元/年**（降本幅度 **${hybridPlan.savingPctOfTargetDelta}%**），合规压力评分 **${hybridPlan.complianceRiskScore}/100**

#### 1. 建议向客户争取松动的条款（附单条账单）
${compList}

#### 2. 向客户承诺坚守的核心质量红线
${keptList}

> **谈判开场建议**：先向客户展示我方在微生物安全与冷链追溯上的“零让步承诺”，再以单吨精确账单作为依据，提出“维持企标理化/梯度抽检可为终端让利 ${hybridPlan.savingPerTonVsTarget.toFixed(0)} 元/吨”的双赢方案。`;
  }

  // 针对“如果蛋白维持企标/折中谈判/只改部分条款能省多少”类高管追问
  if (/省|折中|谈判|维持|豁免|如果只|部分采纳|调低|4\.0g/.test(q)) {
    const rawSavePerTon = Math.max(0, dTon.rawMaterial);
    const rawSaveAnnualWan = Math.round((rawSavePerTon * params.annualTons) / 1000) / 10;
    const remainingPerTon = Math.round((dTon.total - rawSavePerTon) * 100) / 100;
    const remainingAnnualWan = Math.round((remainingPerTon * params.annualTons) / 1000) / 10;
    const partialTestSaveWan = Math.round((Math.max(0, dTon.testing) * 0.45 * params.annualTons) / 1000) / 10;

    return `### 方案折中与商务谈判测算结论

基于当前沙盘参数（年产 **${params.annualTons.toLocaleString()} 吨**、单批 **${params.batchSizeTons} 吨**），对 **${baselineStd.code} → ${targetStd.code}** 进行分项剥离测算：

1. **方案 A：接受微生物与冷链严控，但理化/原料指标维持基准企标**
   - 可直接削减原料配方增量 **${rawSavePerTon.toFixed(1)} 元/吨**，对应年度立省约 **${rawSaveAnnualWan.toFixed(1)} 万元/年**；
   - 切换后的净新增成本将由 **${sign(dTon.total)} 元/吨（${fmtWan(dAnnualWan)}）** 大幅压降至 **${sign(remainingPerTon)} 元/吨（${fmtWan(remainingAnnualWan)}）**。

2. **方案 B：检验频次分级放行（前 30 批逐批快检，连续达标后降为每 3 批抽检 1 次）**
   - 检验检测成本可进一步压降约 **45%**，预计额外节约 **${partialTestSaveWan.toFixed(1)} 万元/年**，同时不降低食品安全底线。

3. **谈判优先级建议**
   - **优先争取松动项**：${top3[0].label}（占总差额权重最高，影响 **${sign(top3[0].deltaPerTon)} 元/吨**）；
   - **建议坚决保留项**：微生物与冷链追溯底线（直接决定拒收与客诉扣罚风险）。`;
  }

  // 针对“溢价/保本/定价”类高管追问
  if (/溢价|定价|保本|售价|毛利|覆盖|回本/.test(q)) {
    const breakEvenPerTon = Math.max(0, dTon.total);
    const suggestPrice = Math.round(params.productWholesalePricePerTon + breakEvenPerTon * 1.15);
    const marginDelta = comparison.requiredPricePremiumPct;
    return `### 渠道溢价与盈亏平衡测算

在当前 **${params.annualTons.toLocaleString()} 吨/年**、基准出厂均价 **${params.productWholesalePricePerTon.toLocaleString()} 元/吨** 的条件下：

- **纯保本溢价线**：目标标准（${targetStd.code}）单吨综合成本较基准变化 **${sign(dTon.total)} 元/吨**，渠道结算价至少需上浮 **${breakEvenPerTon.toFixed(1)} 元/吨（+${marginDelta}%）** 方可不侵蚀现有毛利；
- **建议报价锚点（含 15% 风险安全边际）**：出厂结算均价建议不低于 **${suggestPrice.toLocaleString()} 元/吨**；
- **成本主要吃掉毛利的环节**：
  - ${top3[0].label}：**${sign(top3[0].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[0].deltaAnnual / 10000)}）
  - ${top3[1].label}：**${sign(top3[1].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[1].deltaAnnual / 10000)}）
  - ${top3[2].label}：**${sign(top3[2].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[2].deltaAnnual / 10000)}）

> **管理建议**：若客户给不出 +${marginDelta}% 以上的渠道溢价，建议在商务合同中锁定最低采购量或协商检验频次豁免条款。`;
  }

  // 针对“风险/改造/产线准备”类高管追问
  if (/风险|改造|优先|瓶颈|工艺|准备|不合格|隐患/.test(q)) {
    const highImpact = stricterClauses.slice(0, 4);
    const listMd = highImpact
      .map((c, idx) => {
        const b = c.values[baselineStd.id]?.display || '-';
        const t = c.values[targetStd.id]?.display || '-';
        return `${idx + 1}. **${c.item}（${c.dimension}）**：从 \`${b}\` 收紧至 \`${t}\` —— ${c.impactSummary}（依据：${c.values[targetStd.id]?.citation || targetStd.code}）。`;
      })
      .join('\n');

    return `### 切换前 Top 产线改造与合规风险清单

从 **${baselineStd.code}** 切入 **${targetStd.code}**，目标标准合规风险评分为 **${comparison.target.complianceRiskScore}/100**，建议按以下顺序优先落地改造：

${listMd}

### 建议执行节奏（2 周试产验证法）
- **第 1 周（硬件与奶源锁定）**：先用 2~3 个小批次（单批 ${params.batchSizeTons} 吨）验证前段原料达标率与灌装洁净稳定性；
- **第 2 周（检验放行压力测试）**：核算实验室快检峰值通量与冷库暂存周转时长，确认不会因放行延迟压缩货架期；
- **财务兜底**：已按当前模型预留 **${comparison.target.perTon.risk} 元/吨** 合规风险缓冲（年化 ${(comparison.target.annual.risk / 10000).toFixed(1)} 万元）。`;
  }

  // 针对已上传文档的提问
  if (uploadedDocs.length > 0 && /上传|导入|文档|文件|pdf|word/i.test(q)) {
    const docSummary = uploadedDocs
      .map(
        (d) =>
          `- **${d.name}**（${d.code} · ${d.tierLabel}）：已自动提取 ${d.extractedMetrics?.length || 0} 项指标，${
            d.extractedMetrics?.slice(0, 3).map((m) => `${m.item}: ${m.value}`).join('；') || '已载入全文供比对'
          }`
      )
      .join('\n');
    return `### 已上传文档解析与决策关联

系统已自动读取并结构化当前标准库中的 **${uploadedDocs.length} 份自传标准文档**：
${docSummary}

你可以在上方「标准调用与条款比对」或「成本测算沙盘」中直接将其选为目标标准，系统会自动将其与国标/企标做差异核算。若接入在线大模型 API，我还可以对导入文档的任意非结构化长段落做深度语义解读。`;
  }

  // 默认：综合决策分析报告（直击高管关心的总账、前3驱动与行动建议）
  const topClauses = stricterClauses.slice(0, 3);
  return `### 「${scenario.shortName}」标准切换综合决策分析

已完成 **${baselineStd.shortLabel}（${baselineStd.code}）** → **${targetStd.shortLabel}（${targetStd.code}）** 的全维度条款交叉比对与精确成本核算（按年产 **${params.annualTons.toLocaleString()} 吨**、单批 **${params.batchSizeTons} 吨** 测算）：

#### 1. 核心成本总账（程序精确计算）
- **单吨综合成本变化**：**${sign(dTon.total)} 元/吨**（由 ${comparison.baseline.perTon.total.toLocaleString()} 元/吨 → ${comparison.target.perTon.total.toLocaleString()} 元/吨，增幅 ${sign(comparison.marginImpactPct)}%）
- **年度综合成本差额**：**${fmtWan(dAnnualWan)}**
- **最低保本渠道溢价**：出厂结算价需至少上浮 **${sign(comparison.requiredPricePremiumPct)}%**

#### 2. 前三大成本驱动项
1. **${top3[0].label}**：**${sign(top3[0].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[0].deltaAnnual / 10000)}）
2. **${top3[1].label}**：**${sign(top3[1].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[1].deltaAnnual / 10000)}）
3. **${top3[2].label}**：**${sign(top3[2].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[2].deltaAnnual / 10000)}）

#### 3. 重点加严条款依据
${topClauses
  .map(
    (c) =>
      `- **${c.item}**：\`${c.values[baselineStd.id]?.display || '-'}\` → \`${c.values[targetStd.id]?.display || '-'}\`（${c.values[targetStd.id]?.citation || targetStd.code}）`
  )
  .join('\n')}

#### 4. 下一步建议
- **商务侧**：在报价谈判中把上述单吨明细直接作为成本依据，锁定 **+${Math.max(0, dTon.total).toFixed(0)} 元/吨** 以上溢价；
- **生产与质量侧**：你可以继续追问“如果某项条款维持企标能省多少钱”或拖动左侧成本沙盘滑块实时模拟扩产后的规模效应。`;
}

/**
 * 调用 OpenAI 兼容 LLM 接口（支持 DeepSeek / Qwen / OpenAI / 本地模型等）
 */
async function callOpenAICompatibleLLM({ config, systemPrompt, history, question }) {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...(history || []).slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
    { role: 'user', content: question },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 52000);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.25,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 200)}`);
    }

    const data = await resp.json();
    const msg = data?.choices?.[0]?.message || {};
    const rawContent = Array.isArray(msg.content)
      ? msg.content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('')
      : msg.content || '';
    const content = String(rawContent).trim() || String(msg.reasoning_content || '').trim();
    if (!content) {
      throw new Error('模型返回内容为空');
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 运行智能体决策分析（自动带入实时成本计算引擎结果 + 原文依据）
 */
export async function runDecisionAgent({
  scenario,
  allStandards,
  baselineStd,
  targetStd,
  clauseSelections,
  params,
  uploadedDocs,
  history,
  question,
  llmConfig,
}) {
  const comparison = compareStandardCosts(baselineStd, targetStd, params);
  const hybridPlan = clauseSelections
    ? evaluateHybridPlan(
        scenario,
        allStandards || scenario.standards,
        baselineStd,
        targetStd,
        clauseSelections,
        params
      )
    : null;

  const { steps, stricterClauses } = buildToolTrace(
    scenario,
    baselineStd,
    targetStd,
    comparison,
    hybridPlan,
    uploadedDocs
  );

  // 如果配置了真实 API Key，则调用真实大模型结合精确测算数据生成回复
  if (llmConfig && llmConfig.apiKey && llmConfig.baseUrl && llmConfig.model) {
    const clausesContext = stricterClauses
      .map(
        (c) =>
          `- [${c.dimension}] ${c.item} (${c.unit}, 方法:${c.method}): 基准(${baselineStd.code})=${
            c.values[baselineStd.id]?.display || '未覆盖'
          } | 目标(${targetStd.code})=${
            c.values[targetStd.id]?.display || '未覆盖'
          } | 原文依据=${c.values[targetStd.id]?.citation || ''} | 影响=${c.impactSummary}`
      )
      .join('\n');

    const hybridContext = hybridPlan?.isActive
      ? `\n【用户当前勾选的条款级折中谈判方案（程序精确核算，务必严格引用）】
- 折中方案单吨总成本：${hybridPlan.perTon.total} 元/吨，较基准企标增量：${hybridPlan.deltaPerTonVsBaseline.total >= 0 ? '+' : ''}${hybridPlan.deltaPerTonVsBaseline.total} 元/吨，年化增量：${hybridPlan.deltaAnnualWanVsBaseline >= 0 ? '+' : ''}${hybridPlan.deltaAnnualWanVsBaseline} 万元/年
- 较全盘接受目标标准立省：${hybridPlan.savingPerTonVsTarget} 元/吨（年立省 ${hybridPlan.savingAnnualWanVsTarget} 万元，降幅 ${hybridPlan.savingPctOfTargetDelta}%），折中后最低保本溢价：${hybridPlan.requiredPricePremiumPct}%，合规压力分：${hybridPlan.complianceRiskScore}/100
- 已松动/折中条款明细：
${hybridPlan.compromisedClauses.map((c) => `  * ${c.item}：采纳 ${c.selectedStdCode} (${c.selectedDisplay})，替代目标(${c.targetDisplay})，单条立省 ${(c.savingAnnualVsTarget / 10000).toFixed(1)} 万元/年`).join('\n')}
- 坚守目标标准红线条款：${hybridPlan.keptTargetClauses.map((c) => `${c.item}(${c.selectedDisplay})`).join('、')}`
      : '';

    const uploadedContext =
      uploadedDocs.length > 0
        ? `\n用户已上传的自定义标准文档：\n${uploadedDocs
            .map((d) => `【${d.name} (${d.code})】摘要：${d.fullTextExcerpt.slice(0, 1200)}`)
            .join('\n')}`
        : '';

    const systemPrompt = `你是「智标决策工作台」的资深乳品与食品工厂质量标准与成本决策智能体顾问，正在辅助企业负责人和高管进行标准切换与商务谈判决策。
请严格遵循以下原则：
1. 所有金额与差额必须严格以“确定性成本测算引擎”给出的精确数值为准，严禁自行编造冲突数字；
2. 回答风格简洁有力、高管汇报友好，优先用清晰的 Markdown 小标题、对比表格、加粗关键数字与条目，直接给结论、拆成本、指条款依据、提可落地商务/技术建议；
3. 不要提及任何未在资料中出现的具体公司名称。

【当前业务场景】${scenario.name}（品类：${scenario.category}，渠道：${scenario.channel}）
【对比标准】基准标准：${baselineStd.code} ${baselineStd.name} vs 目标标准：${targetStd.code} ${targetStd.name}
【当前沙盘参数】年产量=${params.annualTons}吨，单批规模=${params.batchSizeTons}吨，基准生乳价=${params.rawMilkPricePerTon}元/吨，单样检验费=${params.labTestUnitCost}元，基准包材=${params.packagingBasePerTon}元/吨，出厂均价=${params.productWholesalePricePerTon}元/吨
【整份标准确定性成本测算引擎结果】
- 基准单吨成本：${comparison.baseline.perTon.total} 元/吨（原料 ${comparison.baseline.perTon.rawMaterial}、检验 ${comparison.baseline.perTon.testing}、工艺包材损耗 ${comparison.baseline.perTon.process}、合规风险缓冲 ${comparison.baseline.perTon.risk}）
- 目标单吨成本：${comparison.target.perTon.total} 元/吨（原料 ${comparison.target.perTon.rawMaterial}、检验 ${comparison.target.perTon.testing}、工艺包材损耗 ${comparison.target.perTon.process}、合规风险缓冲 ${comparison.target.perTon.risk}）
- 单吨总差额：${comparison.deltaPerTon.total >= 0 ? '+' : ''}${comparison.deltaPerTon.total} 元/吨（增幅 ${comparison.marginImpactPct}%）
- 年度总差额：${comparison.deltaAnnualWan >= 0 ? '+' : ''}${comparison.deltaAnnualWan} 万元/年
- 所需最低保本溢价：${comparison.requiredPricePremiumPct}%
- 成本驱动排序：${comparison.drivers.map((d) => `${d.label}(${d.deltaPerTon >= 0 ? '+' : ''}${d.deltaPerTon}元/吨)`).join(' > ')}
${hybridContext}

【核心条款差异明细】
${clausesContext}
${uploadedContext}`;

    const startedAt = Date.now();
    try {
      const reply = await callOpenAICompatibleLLM({
        config: llmConfig,
        systemPrompt,
        history,
        question,
      });
      steps.push({
        id: 'step-4',
        tool: 'synthesize_decision',
        title: `调用在线大模型生成决策建议 (${llmConfig.model})`,
        detail: '已结合真实条款出处与精确成本账完成深度推理',
        status: 'done',
        durationMs: Date.now() - startedAt,
      });
      return {
        reply,
        mode: 'live_llm',
        modelName: llmConfig.model,
        steps,
        comparison,
        hybridPlan,
      };
    } catch (err) {
      const fallbackReply = buildSmartFallbackReply({
        scenario,
        baselineStd,
        targetStd,
        params,
        comparison,
        hybridPlan,
        stricterClauses,
        uploadedDocs,
        question,
      });
      steps.push({
        id: 'step-4',
        tool: 'synthesize_decision',
        title: '在线模型暂时不可达，已自动启用本地推理兜底',
        detail: `原因：${err.message.slice(0, 90)}`,
        status: 'done',
        durationMs: Date.now() - startedAt,
      });
      return {
        reply: `${fallbackReply}\n\n---\n*注：当前在线模型接口返回异常（\`${err.message.slice(0, 80)}\`），已自动切换本地智能决策引擎保障演示连续性。*`,
        mode: 'smart_engine',
        modelName: '本地决策兜底引擎',
        steps,
        comparison,
        hybridPlan,
      };
    }
  }

  steps.push({
    id: 'step-4',
    tool: 'synthesize_decision',
    title: '运行本地智能决策推理引擎',
    detail: '基于精确条款映射与实时成本沙盘生成结构化建议（可在右上角随时接入在线 API）',
    status: 'done',
    durationMs: 140,
  });

  const reply = buildSmartFallbackReply({
    scenario,
    baselineStd,
    targetStd,
    params,
    comparison,
    hybridPlan,
    stricterClauses,
    uploadedDocs,
    question,
  });

  return {
    reply,
    mode: 'smart_engine',
    modelName: '本地决策推理引擎（演示兜底）',
    steps,
    comparison,
    hybridPlan,
  };
}
