import React, { useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import type {
  CostComparison,
  CostParams,
  HybridPlanResult,
  ScenarioData,
  StandardDoc,
} from '../types/domain';
import { formatMoney, formatWan } from '../lib/costClient';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioData;
  baselineStd: StandardDoc;
  targetStd: StandardDoc;
  params: CostParams;
  comparison: CostComparison;
  hybridPlan: HybridPlanResult;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  open,
  onClose,
  scenario,
  baselineStd,
  targetStd,
  params,
  comparison,
  hybridPlan,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const today = new Date().toISOString().slice(0, 10);
  const hasHybrid = hybridPlan.isActive;
  const diffClauses = scenario.clauses.filter((c) => {
    const b = c.values[baselineStd.id];
    const t = c.values[targetStd.id];
    return b && t && b.display !== t.display;
  });

  const buildMarkdown = () => {
    const lines = [
      `# 标准切换与成本差异决策分析简报`,
      ``,
      `- **评估场景**：${scenario.name}`,
      `- **生成日期**：${today}`,
      `- **标准切换路径**：\`${baselineStd.code}\`（${baselineStd.shortLabel}） → \`${targetStd.code}\`（${targetStd.shortLabel}）`,
      `- **测算产线口径**：年产量 ${params.annualTons.toLocaleString()} 吨 · 单批 ${params.batchSizeTons} 吨 · 基准原奶价 ${params.rawMilkPricePerTon} 元/吨`,
      ``,
      `## 一、核心财务结论`,
      hasHybrid
        ? `| 核心指标 | 基准标准 | 折中谈判方案 | 全盘目标标准 | 折中较全盘立省 |\n|---|---:|---:|---:|---:|\n| 单吨综合成本 | ${comparison.baseline.perTon.total} 元/吨 | **${hybridPlan.perTon.total} 元/吨** | ${comparison.target.perTon.total} 元/吨 | **${formatMoney(hybridPlan.savingPerTonVsTarget)} 元/吨** |\n| 年度总成本 | ${formatWan(comparison.baseline.annual.total)} | **${formatWan(hybridPlan.annual.total)}** | ${formatWan(comparison.target.annual.total)} | **${formatWan(hybridPlan.savingAnnualVsTarget)}** |\n| 最低保本溢价 | - | **+${hybridPlan.requiredPricePremiumPct}%** | +${comparison.requiredPricePremiumPct}% | 降幅 **${hybridPlan.savingPctOfTargetDelta}%** |`
        : `| 核心指标 | 基准标准 | 目标标准 | 差异变化 |\n|---|---:|---:|---:|\n| 单吨综合质量与标准成本 | ${comparison.baseline.perTon.total} 元/吨 | ${comparison.target.perTon.total} 元/吨 | **${formatMoney(comparison.deltaPerTon.total, true)} 元/吨** |\n| 年度总成本 | ${formatWan(comparison.baseline.annual.total)} | ${formatWan(comparison.target.annual.total)} | **${formatWan(comparison.deltaAnnual.total, true)}** |\n| 最低保本渠道溢价 | - | - | **${comparison.requiredPricePremiumPct >= 0 ? '+' : ''}${comparison.requiredPricePremiumPct}%** |`,
      ``,
      ...(hasHybrid
        ? [
            `## 二、商务谈判逐条折中与让步边界清单`,
            `### 争取松动条款（共 ${hybridPlan.compromisedClauses.length} 项）`,
            ...hybridPlan.compromisedClauses.map(
              (c) =>
                `- **${c.item}（${c.dimension}）**：改用 \`${c.selectedDisplay}\`（${c.selectedStdCode}），替代目标 \`${c.targetDisplay}\` —— 单条立省 **${formatWan(c.savingAnnualVsTarget)}/年**`
            ),
            `### 坚守质量红线条款（共 ${hybridPlan.keptTargetClauses.length} 项）`,
            ...hybridPlan.keptTargetClauses.map(
              (c) => `- **${c.item}（${c.dimension}）**：坚守 \`${c.selectedDisplay}\`（${c.selectedStdCode}）`
            ),
            ``,
          ]
        : [
            `## 二、四维成本增量拆解`,
            ...comparison.drivers.map(
              (d, idx) =>
                `${idx + 1}. **${d.label}**：单吨 ${formatMoney(d.deltaPerTon, true)} 元/吨，年化 ${formatWan(d.deltaAnnual, true)}`
            ),
            ``,
          ]),
      `## 三、关键差异条款依据`,
      ...diffClauses.map(
        (c) =>
          `- **${c.item}（${c.dimension}）**：${c.values[baselineStd.id]?.display} → ${c.values[targetStd.id]?.display}（出处：${c.values[targetStd.id]?.citation}）`
      ),
      ``,
      `> 本简报由「智标决策工作台」确定性成本引擎结合标准原文自动生成，供管理层商务谈判与质量策划决策参考。`,
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildMarkdown());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMd = () => {
    const blob = new Blob([buildMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `标准切换决策简报-${scenario.shortName}-${today}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="print-only-modal flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-elevated">
        <div className="no-print flex items-center justify-between border-b border-ivory-300 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-coast-900">高管汇报决策简报预览</h2>
            <p className="text-xs text-slate-500">
              {hasHybrid
                ? '已自动纳入你定制的「条款级折中谈判方案与让步边界表」，可直接打印 PDF'
                : '可直接打印为 PDF，或一键复制/下载 Markdown 汇报稿'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-xl border border-ivory-300 bg-white px-3 py-1.5 text-xs font-semibold text-coast-800 hover:bg-ivory-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已复制' : '复制全文'}
            </button>
            <button
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1 rounded-xl border border-ivory-300 bg-white px-3 py-1.5 text-xs font-semibold text-coast-800 hover:bg-ivory-50"
            >
              <Download className="h-3.5 w-3.5" />
              导出 .md
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-xl bg-coast-700 px-3.5 py-1.5 text-xs font-semibold text-ivory-50 hover:bg-coast-800"
            >
              <Printer className="h-3.5 w-3.5 text-sand-300" />
              打印 / 另存 PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-ivory-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-8 text-slate-800">
          <div className="border-b-2 border-coast-700 pb-4">
            <div className="text-xs font-semibold uppercase tracking-widest text-sand-600">
              智标决策工作台 · 管理层决策简报 {hasHybrid ? '（含折中谈判方案）' : ''}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-coast-900">{scenario.name}</h1>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
              <span>日期：{today}</span>
              <span>
                切换路径：{baselineStd.code} → {targetStd.code}
              </span>
              <span>
                年产规模：{params.annualTons.toLocaleString()} 吨（{Math.round(comparison.target.batchesPerYear)} 批/年）
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-4">
              <div className="text-xs text-slate-500">
                {hasHybrid ? '折中方案单吨增量' : '单吨综合成本差额'}
              </div>
              <div className="mt-1 text-xl font-bold text-coast-900 tabular-nums">
                {formatMoney(
                  hasHybrid ? hybridPlan.deltaPerTonVsBaseline.total : comparison.deltaPerTon.total,
                  true
                )}{' '}
                元/吨
              </div>
            </div>
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-4">
              <div className="text-xs text-slate-500">
                {hasHybrid ? '较全盘接受年立省' : '年度总成本影响'}
              </div>
              <div
                className={`mt-1 text-xl font-bold tabular-nums ${
                  hasHybrid ? 'text-emerald-700' : 'text-sand-600'
                }`}
              >
                {hasHybrid
                  ? formatWan(hybridPlan.savingAnnualVsTarget)
                  : formatWan(comparison.deltaAnnual.total, true)}
              </div>
            </div>
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-4">
              <div className="text-xs text-slate-500">最低保本渠道溢价</div>
              <div className="mt-1 text-xl font-bold text-coast-700 tabular-nums">
                {(hasHybrid ? hybridPlan.requiredPricePremiumPct : comparison.requiredPricePremiumPct) >= 0
                  ? '+'
                  : ''}
                {hasHybrid ? hybridPlan.requiredPricePremiumPct : comparison.requiredPricePremiumPct}%
              </div>
            </div>
          </div>

          {hasHybrid ? (
            <div>
              <h3 className="mb-2 text-sm font-bold text-coast-900">
                一、三档方案财务对比（基准 / 折中谈判 / 全盘目标）
              </h3>
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-ivory-300 text-slate-500">
                    <th className="py-2">成本维度</th>
                    <th className="py-2 text-right">基准标准</th>
                    <th className="py-2 text-right text-sand-700">折中方案</th>
                    <th className="py-2 text-right">全盘目标</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  <tr>
                    <td className="py-2 font-medium">原料与配方</td>
                    <td className="py-2 text-right">{comparison.baseline.perTon.rawMaterial} 元/吨</td>
                    <td className="py-2 text-right font-bold text-coast-800">{hybridPlan.perTon.rawMaterial} 元/吨</td>
                    <td className="py-2 text-right">{comparison.target.perTon.rawMaterial} 元/吨</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium">工艺包材与损耗</td>
                    <td className="py-2 text-right">{comparison.baseline.perTon.process} 元/吨</td>
                    <td className="py-2 text-right font-bold text-coast-800">{hybridPlan.perTon.process} 元/吨</td>
                    <td className="py-2 text-right">{comparison.target.perTon.process} 元/吨</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium">检验检测</td>
                    <td className="py-2 text-right">{comparison.baseline.perTon.testing} 元/吨</td>
                    <td className="py-2 text-right font-bold text-coast-800">{hybridPlan.perTon.testing} 元/吨</td>
                    <td className="py-2 text-right">{comparison.target.perTon.testing} 元/吨</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium">合规风险缓冲</td>
                    <td className="py-2 text-right">{comparison.baseline.perTon.risk} 元/吨</td>
                    <td className="py-2 text-right font-bold text-coast-800">{hybridPlan.perTon.risk} 元/吨</td>
                    <td className="py-2 text-right">{comparison.target.perTon.risk} 元/吨</td>
                  </tr>
                  <tr className="bg-sand-50 font-bold">
                    <td className="py-2">单吨合计 / 年化总额</td>
                    <td className="py-2 text-right">{comparison.baseline.perTon.total} 元/吨</td>
                    <td className="py-2 text-right text-coast-900">
                      {hybridPlan.perTon.total} 元/吨 ({formatWan(hybridPlan.annual.total)})
                    </td>
                    <td className="py-2 text-right">
                      {comparison.target.perTon.total} 元/吨 ({formatWan(comparison.target.annual.total)})
                    </td>
                  </tr>
                </tbody>
              </table>

              <h3 className="mt-5 mb-2 text-sm font-bold text-coast-900">
                二、商务谈判松动条款明细（共 {hybridPlan.compromisedClauses.length} 项）
              </h3>
              <div className="space-y-2">
                {hybridPlan.compromisedClauses.map((c) => (
                  <div
                    key={c.clauseId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sand-300 bg-sand-50/70 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <strong className="text-coast-900">
                        [{c.dimension}] {c.item}
                      </strong>
                      <span className="ml-2 text-slate-600">
                        采纳 <code className="rounded bg-white px-1.5 py-0.5 text-coast-800">{c.selectedDisplay}</code>（替代 {c.targetDisplay}）
                      </span>
                    </div>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      立省 {formatWan(c.savingAnnualVsTarget)}/年
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <h3 className="mb-2 text-sm font-bold text-coast-900">一、四维成本增量拆解</h3>
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-ivory-300 text-slate-500">
                    <th className="py-2">成本科目</th>
                    <th className="py-2 text-right">单吨差额</th>
                    <th className="py-2 text-right">年度总差额</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  {comparison.drivers.map((d) => (
                    <tr key={d.key}>
                      <td className="py-2 font-medium text-slate-800">{d.label}</td>
                      <td className="py-2 text-right font-semibold">
                        {formatMoney(d.deltaPerTon, true)} 元/吨
                      </td>
                      <td className="py-2 text-right font-semibold">{formatWan(d.deltaAnnual, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-bold text-coast-900">
              {hasHybrid ? '三、全量核心条款原文依据' : '二、核心条款变化与原文出处'}
            </h3>
            <div className="space-y-2">
              {diffClauses.slice(0, 8).map((c) => (
                <div key={c.id} className="rounded-lg border border-ivory-300 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-coast-900">
                      [{c.dimension}] {c.item}
                    </strong>
                    <span className="font-mono text-[11px] text-slate-500">
                      {c.values[targetStd.id]?.citation}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-600">
                    基准：<code className="rounded bg-ivory-100 px-1.5 py-0.5">{c.values[baselineStd.id]?.display}</code>{' '}
                    → 目标：<code className="rounded bg-sand-100 px-1.5 py-0.5 text-coast-800">{c.values[targetStd.id]?.display}</code>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="border-t border-ivory-300 pt-3 text-[11px] text-slate-400">
            说明：本简报由「智标决策工作台」基于标准原文与确定性成本模型生成，产品最终放行与商务签约仍须经质量与财务负责人审核确认。
          </p>
        </div>
      </div>
    </div>
  );
};
