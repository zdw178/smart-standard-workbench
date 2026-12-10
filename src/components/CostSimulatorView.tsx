import React from 'react';
import {
  Calculator,
  FileDown,
  Handshake,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CostComparison,
  CostParams,
  HybridPlanResult,
  ScenarioData,
  StandardDoc,
} from '../types/domain';
import { formatMoney, formatWan } from '../lib/costClient';

interface CostSimulatorViewProps {
  scenario: ScenarioData;
  allStandards: StandardDoc[];
  baselineStd: StandardDoc;
  targetStd: StandardDoc;
  onChangeBaseline: (id: string) => void;
  onChangeTarget: (id: string) => void;
  params: CostParams;
  onChangeParam: (key: keyof CostParams, value: number) => void;
  onResetParams: () => void;
  comparison: CostComparison;
  hybridPlan: HybridPlanResult;
  onResetHybrid: () => void;
  onGoNegotiate: () => void;
  onOpenReport: () => void;
  onAskAgent: (question: string) => void;
}

export const CostSimulatorView: React.FC<CostSimulatorViewProps> = ({
  scenario,
  allStandards,
  baselineStd,
  targetStd,
  onChangeBaseline,
  onChangeTarget,
  params,
  onChangeParam,
  onResetParams,
  comparison,
  hybridPlan,
  onResetHybrid,
  onGoNegotiate,
  onOpenReport,
  onAskAgent,
}) => {
  const paramKeys = Object.keys(scenario.paramMeta) as Array<keyof CostParams>;
  const hasHybrid = hybridPlan.isActive;

  const compareChartData = [
    {
      name: '原料配方',
      基准: comparison.baseline.perTon.rawMaterial,
      折中方案: hybridPlan.perTon.rawMaterial,
      目标: comparison.target.perTon.rawMaterial,
    },
    {
      name: '工艺包材',
      基准: comparison.baseline.perTon.process,
      折中方案: hybridPlan.perTon.process,
      目标: comparison.target.perTon.process,
    },
    {
      name: '检验检测',
      基准: comparison.baseline.perTon.testing,
      折中方案: hybridPlan.perTon.testing,
      目标: comparison.target.perTon.testing,
    },
    {
      name: '合规缓冲',
      基准: comparison.baseline.perTon.risk,
      折中方案: hybridPlan.perTon.risk,
      目标: comparison.target.perTon.risk,
    },
  ];

  const activeDeltaPerTon = hasHybrid
    ? hybridPlan.deltaPerTonVsBaseline
    : comparison.deltaPerTon;
  const activeDeltaAnnual = hasHybrid
    ? hybridPlan.deltaAnnualVsBaseline
    : comparison.deltaAnnual;
  const activePremiumPct = hasHybrid
    ? hybridPlan.requiredPricePremiumPct
    : comparison.requiredPricePremiumPct;

  const deltaDriverData = (
    hasHybrid
      ? [
          {
            label: '原料与配方成本',
            deltaPerTon: hybridPlan.deltaPerTonVsBaseline.rawMaterial,
            deltaAnnual: hybridPlan.deltaAnnualVsBaseline.rawMaterial,
          },
          {
            label: '检验检测成本',
            deltaPerTon: hybridPlan.deltaPerTonVsBaseline.testing,
            deltaAnnual: hybridPlan.deltaAnnualVsBaseline.testing,
          },
          {
            label: '工艺包材与冷链损耗',
            deltaPerTon: hybridPlan.deltaPerTonVsBaseline.process,
            deltaAnnual: hybridPlan.deltaAnnualVsBaseline.process,
          },
          {
            label: '合规风险缓冲',
            deltaPerTon: hybridPlan.deltaPerTonVsBaseline.risk,
            deltaAnnual: hybridPlan.deltaAnnualVsBaseline.risk,
          },
        ].sort((a, b) => Math.abs(b.deltaPerTon) - Math.abs(a.deltaPerTon))
      : comparison.drivers
  ).map((d) => ({
    name: d.label,
    deltaPerTon: d.deltaPerTon,
    deltaAnnualWan: Math.round((d.deltaAnnual / 10000) * 10) / 10,
  }));

  return (
    <div className="space-y-5">
      {/* 顶部控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <div>
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-coast-700" />
            <h1 className="text-lg font-bold text-coast-800">标准切换成本差异测算沙盘</h1>
            <span className="rounded-full border border-sand-300 bg-sand-50 px-2.5 py-0.5 text-[11px] font-semibold text-coast-700">
              确定性程序精确核算
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            拖动左侧产线与财务参数，右侧成本拆解、图表与年化总账零延迟联动更新，适合汇报现场即时试算。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={baselineStd.id}
            onChange={(e) => onChangeBaseline(e.target.value)}
            className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs font-semibold text-coast-800"
          >
            {allStandards.map((s) => (
              <option key={s.id} value={s.id}>
                基准：{s.shortLabel}
              </option>
            ))}
          </select>
          <span className="text-xs font-bold text-sand-600">→</span>
          <select
            value={targetStd.id}
            onChange={(e) => onChangeTarget(e.target.value)}
            className="rounded-xl border border-sand-300 bg-sand-50 px-3 py-2 text-xs font-semibold text-coast-800"
          >
            {allStandards.map((s) => (
              <option key={s.id} value={s.id}>
                目标：{s.shortLabel}
              </option>
            ))}
          </select>
          <button
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-coast-700 px-3.5 py-2 text-xs font-semibold text-ivory-50 shadow-sm transition hover:bg-coast-800"
          >
            <FileDown className="h-3.5 w-3.5 text-sand-300" />
            导出决策简报
          </button>
        </div>
      </div>

      {/* 折中方案生效状态横幅 */}
      {hasHybrid && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand-300 bg-sand-50 px-5 py-3.5 text-xs shadow-card">
          <div className="flex flex-wrap items-center gap-2 text-coast-900">
            <span className="inline-flex items-center gap-1 rounded-full bg-coast-700 px-2.5 py-0.5 text-[11px] font-bold text-sand-300">
              <Handshake className="h-3 w-3" />
              条款级折中方案已联动
            </span>
            <span>
              已调整 <strong>{hybridPlan.compromisedClauses.length}</strong> 条条款，较全盘接受目标标准
              <strong className="mx-1 text-emerald-700">
                立省 {formatWan(hybridPlan.savingAnnualVsTarget)}/年
              </strong>
              （单吨少增 {formatMoney(hybridPlan.savingPerTonVsTarget)} 元/吨，降幅 {hybridPlan.savingPctOfTargetDelta}%）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onGoNegotiate}
              className="rounded-lg border border-coast-300 bg-white px-2.5 py-1 text-xs font-semibold text-coast-800 hover:bg-coast-50"
            >
              微调条款勾选
            </button>
            <button
              onClick={onResetHybrid}
              className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-ivory-200 hover:text-coast-900"
            >
              切回全盘对比
            </button>
          </div>
        </div>
      )}

      {/* 主体：左滑块沙盘 + 右图表与明细 */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* 左侧参数控制面板 */}
        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card xl:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-coast-700" />
              <h2 className="text-sm font-bold text-coast-800">产线与财务参数沙盘</h2>
            </div>
            <button
              onClick={onResetParams}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-ivory-100 hover:text-coast-800"
            >
              <RotateCcw className="h-3 w-3" />
              恢复默认
            </button>
          </div>

          <div className="space-y-4">
            {paramKeys.map((key) => {
              const meta = scenario.paramMeta[key];
              const value = params[key];
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{meta.label}</span>
                    <span className="font-mono font-bold text-coast-700 tabular-nums">
                      {value.toLocaleString('zh-CN')} <span className="font-sans text-[11px] font-normal text-slate-400">{meta.unit}</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    className="studio-slider"
                    min={meta.min}
                    max={meta.max}
                    step={meta.step}
                    value={value}
                    onChange={(e) => onChangeParam(key, Number(e.target.value))}
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                    <span>{meta.min.toLocaleString()}</span>
                    <span>{meta.max.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 rounded-xl border border-ivory-300 bg-ivory-50 p-3.5 text-xs text-slate-600">
            <div className="font-semibold text-coast-800">当前年度批次规模</div>
            <div className="mt-1 flex items-center justify-between tabular-nums">
              <span>年生产批次数</span>
              <strong>{Math.round(comparison.target.batchesPerYear).toLocaleString()} 批/年</strong>
            </div>
            <div className="mt-1 flex items-center justify-between tabular-nums">
              <span>单批实验室检测费（基准→目标）</span>
              <strong>
                ¥{comparison.baseline.perTonBreakdown.labPerBatch.toLocaleString()} → ¥
                {comparison.target.perTonBreakdown.labPerBatch.toLocaleString()}
              </strong>
            </div>
          </div>
        </div>

        {/* 右侧：实时计算结果 + 双图表 + 敏感性表 */}
        <div className="space-y-5 xl:col-span-8">
          {/* 三张财务焦点卡 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-sand-300/45 bg-gradient-to-br from-coast-700 via-coast-800 to-coast-900 p-4 text-ivory-50 shadow-card">
              <div className="text-xs font-medium text-sand-200">
                {hasHybrid ? '折中方案单吨成本差额' : '单吨综合成本差额'}
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-1 tabular-nums">
                <span className="whitespace-nowrap text-2xl font-bold tracking-tight text-sand-300">
                  {formatMoney(activeDeltaPerTon.total, true)}
                </span>
                <span className="whitespace-nowrap text-xs text-ivory-200">元/吨</span>
              </div>
              <div className="mt-2 text-xs text-coast-100/85 tabular-nums">
                {hasHybrid
                  ? `全盘目标为 ${formatMoney(comparison.deltaPerTon.total, true)} 元/吨（立省 ${formatMoney(hybridPlan.savingPerTonVsTarget)}）`
                  : `${comparison.baseline.perTon.total.toLocaleString()} → ${comparison.target.perTon.total.toLocaleString()} 元/吨`}
              </div>
            </div>

            <div className="rounded-2xl border border-ivory-300 bg-white p-4 shadow-card">
              <div className="text-xs font-medium text-slate-500">
                {hasHybrid ? '折中方案年度总差额' : '年度总成本差额'}
              </div>
              <div
                className={`mt-2 whitespace-nowrap text-2xl font-bold tracking-tight tabular-nums ${
                  activeDeltaAnnual.total > 0 ? 'text-sand-600' : 'text-emerald-700'
                }`}
              >
                {formatWan(activeDeltaAnnual.total, true)}
              </div>
              <div className="mt-2 text-xs text-slate-500 tabular-nums">
                {hasHybrid
                  ? `较全盘目标 (${formatWan(comparison.deltaAnnual.total, true)}) 省 ${formatWan(hybridPlan.savingAnnualVsTarget)}`
                  : `基准 ${formatWan(comparison.baseline.annual.total)} → 目标 ${formatWan(comparison.target.annual.total)}`}
              </div>
            </div>

            <div className="rounded-2xl border border-ivory-300 bg-white p-4 shadow-card">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="whitespace-nowrap">
                  {hasHybrid ? '折中后最低保本溢价' : '最低保本渠道溢价'}
                </span>
                <TrendingUp className="h-4 w-4 shrink-0 text-coast-700" />
              </div>
              <div className="mt-2 whitespace-nowrap text-2xl font-bold tracking-tight text-coast-800 tabular-nums">
                {activePremiumPct >= 0 ? '+' : ''}
                {activePremiumPct}%
              </div>
              <div className="mt-2 text-xs text-slate-500 tabular-nums">
                建议出厂结算价 ≥{' '}
                <strong className="text-coast-800">
                  ¥{Math.round(params.productWholesalePricePerTon + Math.max(0, activeDeltaPerTon.total)).toLocaleString()}
                </strong>
                /吨
              </div>
            </div>
          </div>

          {/* 双图表区 */}
          <div className="grid grid-cols-1 gap-5 2xl:grid-cols-2">
            <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-coast-800">成本增量归因拆解（元/吨）</h3>
              <p className="mt-0.5 text-xs text-slate-500">正值代表目标标准导致成本上升，负值代表降本</p>
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deltaDriverData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece4cf" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#697b8f' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={108}
                      tick={{ fontSize: 11, fill: '#2c4663' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine x={0} stroke="#9eb5cc" />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #e6dcc0', backgroundColor: '#fffdf7', fontSize: 12 }}
                      formatter={(v: number) => [`${v >= 0 ? '+' : ''}${v} 元/吨`, '单吨差额']}
                    />
                    <Bar dataKey="deltaPerTon" radius={[0, 6, 6, 0]} maxBarSize={22}>
                      {deltaDriverData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.deltaPerTon >= 0 ? '#c89530' : '#244f7d'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
              <h3 className="text-sm font-bold text-coast-800">
                {hasHybrid ? '四维单吨成本三档对照（基准 / 折中 / 全盘）' : '四维单吨成本结构对照'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {hasHybrid
                  ? '一目了然查看折中谈判方案在各科目上的成本回落效果'
                  : '基准标准 vs 目标标准各成本科目绝对值'}
              </p>
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={compareChartData} margin={{ top: 4, right: 10, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece4cf" vertical={false} />
                    <XAxis dataKey="name" interval={0} tick={{ fontSize: 11, fill: '#2c4663' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#697b8f' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #e6dcc0', backgroundColor: '#fffdf7', fontSize: 12 }}
                      formatter={(v: number) => [`${v.toLocaleString()} 元/吨`]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="基准" fill="#9eb5cc" radius={[5, 5, 0, 0]} maxBarSize={24} />
                    {hasHybrid && (
                      <Bar dataKey="折中方案" fill="#c89530" radius={[5, 5, 0, 0]} maxBarSize={24} />
                    )}
                    <Bar dataKey="目标" name={hasHybrid ? '全盘目标' : '目标'} fill="#1a3e65" radius={[5, 5, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 扩产规模敏感性测算表 */}
          <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-coast-800">产能规模敏感性测算表</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  展示不同年产量水平下，固定第三方审核费摊薄后的单吨成本差与年度总投入
                </p>
              </div>
              <button
                onClick={() =>
                  onAskAgent(
                    `当前年产 ${params.annualTons} 吨下，从 ${baselineStd.code} 切换到 ${targetStd.code} 年增成本 ${comparison.deltaAnnualWan} 万元。请给出最划算的降本谈判策略与保本溢价建议。`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-semibold text-coast-800 hover:bg-sand-100"
              >
                <Sparkles className="h-3.5 w-3.5 text-sand-600" />
                让 AI 评估降本谈判方案
              </button>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-ivory-300 text-slate-500">
                    <th className="py-2.5 font-semibold">模拟年产量</th>
                    <th className="py-2.5 font-semibold">单吨成本差额</th>
                    <th className="py-2.5 font-semibold">年度综合成本差额</th>
                    <th className="py-2.5 font-semibold">与当前规模关系</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200 tabular-nums">
                  {comparison.volumeScenarios.map((vs, idx) => {
                    const isCurrent = Math.abs(vs.tons - params.annualTons) < 500;
                    return (
                      <tr key={idx} className={isCurrent ? 'bg-sand-50 font-semibold' : ''}>
                        <td className="py-2.5 text-coast-900">
                          {vs.tons.toLocaleString()} 吨/年
                          {isCurrent && (
                            <span className="ml-2 rounded bg-coast-700 px-1.5 py-0.5 text-[10px] text-ivory-50">
                              当前设定
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-slate-700">
                          {formatMoney(vs.deltaPerTon, true)} 元/吨
                        </td>
                        <td
                          className={`py-2.5 font-semibold ${
                            vs.deltaAnnualWan > 0 ? 'text-sand-600' : 'text-emerald-700'
                          }`}
                        >
                          {vs.deltaAnnualWan >= 0 ? '+' : ''}
                          {vs.deltaAnnualWan.toFixed(1)} 万元/年
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {idx === 0
                            ? '0.5× 试点规模'
                            : idx === 1
                              ? '1.0× 基准产线'
                              : idx === 2
                                ? '1.5× 放量期'
                                : '2.5× 多线满产'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
