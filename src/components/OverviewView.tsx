import React from 'react';
import {
  ArrowRight,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Compass,
  FileCheck2,
  Handshake,
  Layers,
  Scale,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { EditorialWaveAccent } from './BrandMark';

interface OverviewViewProps {
  scenarios: ScenarioData[];
  scenario: ScenarioData;
  onSelectScenario: (id: string) => void;
  baselineStd: StandardDoc;
  targetStd: StandardDoc;
  comparison: CostComparison;
  hybridPlan: HybridPlanResult;
  params: CostParams;
  onNavigate: (tab: 'overview' | 'compare' | 'simulator' | 'library') => void;
  onAskAgent: (question: string) => void;
  onOpenReport: () => void;
}

const TIER_BADGE: Record<string, string> = {
  national: 'bg-ivory-200 text-coast-800 border-ivory-300',
  industry: 'bg-coast-50 text-coast-700 border-coast-200',
  enterprise: 'bg-coast-100/70 text-coast-800 border-coast-200',
  customer: 'bg-sand-100 text-sand-700 border-sand-300',
  custom: 'bg-sand-50 text-coast-700 border-sand-200',
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  scenarios,
  scenario,
  onSelectScenario,
  baselineStd,
  targetStd,
  comparison,
  hybridPlan,
  params,
  onNavigate,
  onAskAgent,
  onOpenReport,
}) => {
  const hasHybrid = hybridPlan.isActive;
  const diffClausesCount = scenario.clauses.filter((c) => {
    const b = c.values[baselineStd.id];
    const t = c.values[targetStd.id];
    return b && t && b.display !== t.display;
  }).length;

  const chartData = [
    {
      name: '原料配方',
      基准标准: comparison.baseline.perTon.rawMaterial,
      折中方案: hybridPlan.perTon.rawMaterial,
      目标标准: comparison.target.perTon.rawMaterial,
    },
    {
      name: '工艺包材',
      基准标准: comparison.baseline.perTon.process,
      折中方案: hybridPlan.perTon.process,
      目标标准: comparison.target.perTon.process,
    },
    {
      name: '检验检测',
      基准标准: comparison.baseline.perTon.testing,
      折中方案: hybridPlan.perTon.testing,
      目标标准: comparison.target.perTon.testing,
    },
    {
      name: '合规缓冲',
      基准标准: comparison.baseline.perTon.risk,
      折中方案: hybridPlan.perTon.risk,
      目标标准: comparison.target.perTon.risk,
    },
  ];

  const riskScore = comparison.target.complianceRiskScore;
  const riskLabel =
    riskScore >= 55 ? '中高风险 · 需重点前置验证' : riskScore >= 30 ? '中等可控' : '低风险 · 裕度充足';
  const riskColor =
    riskScore >= 55 ? 'text-sand-600' : riskScore >= 30 ? 'text-coast-700' : 'text-emerald-700';

  return (
    <div className="space-y-6">
      {/* 顶部编辑部级场景总览卡（#FFFBEE + #1A3E65 + #F0D393） */}
      <div className="relative overflow-hidden rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <EditorialWaveAccent />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-sand-50 px-3 py-1 text-xs font-semibold text-coast-700">
              <Compass className="h-3.5 w-3.5 text-sand-600" />
              <span>鲜活乳品全产业链 · 标准调用与成本决策沙盘</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-coast-800">{scenario.name}</h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600">{scenario.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigate('compare')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2 text-xs font-semibold text-coast-800 shadow-sm transition hover:bg-sand-100"
            >
              <Handshake className="h-4 w-4 text-sand-600" />
              {hasHybrid
                ? `折中方案已省 ${formatWan(hybridPlan.savingAnnualVsTarget)}`
                : '逐条折中谈判'}
            </button>
            <button
              onClick={onOpenReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 py-2 text-xs font-semibold text-coast-800 shadow-sm transition hover:border-coast-400 hover:bg-white"
            >
              <FileCheck2 className="h-4 w-4 text-coast-700" />
              生成决策简报
            </button>
            <button
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-coast-700 px-4 py-2 text-xs font-semibold text-ivory-50 shadow-sm transition hover:bg-coast-800"
            >
              进入成本测算沙盘
              <ArrowRight className="h-3.5 w-3.5 text-sand-300" />
            </button>
          </div>
        </div>

        {/* 3 大实战场景快捷切换 */}
        <div className="relative mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {scenarios.map((sc) => {
            const active = sc.id === scenario.id;
            return (
              <button
                key={sc.id}
                onClick={() => onSelectScenario(sc.id)}
                className={`group rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-coast-700 bg-coast-50/75 ring-1 ring-coast-700/20'
                    : 'border-ivory-300 bg-ivory-50/80 hover:border-sand-400 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs font-semibold ${
                      active ? 'text-coast-800' : 'text-slate-700'
                    }`}
                  >
                    {sc.shortName}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium shadow-sm ${
                      active
                        ? 'bg-sand-100 text-coast-800 ring-1 ring-sand-300'
                        : 'bg-white text-slate-500 ring-1 ring-ivory-300/70'
                    }`}
                  >
                    {sc.category}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs text-slate-500">
                  渠道：{sc.channel}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 高管视角 4 张核心 KPI 卡片 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">单吨综合成本差额</span>
            <TrendingUp className="h-4 w-4 shrink-0 text-sand-500" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span
              className={`whitespace-nowrap text-2xl font-bold tracking-tight ${
                comparison.deltaPerTon.total > 0 ? 'text-sand-600' : 'text-emerald-700'
              }`}
            >
              {formatMoney(comparison.deltaPerTon.total, true)}
            </span>
            <span className="whitespace-nowrap text-xs font-medium text-slate-500">元/吨</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {baselineStd.shortLabel} → {targetStd.shortLabel}（
            {comparison.marginImpactPct >= 0 ? '+' : ''}
            {comparison.marginImpactPct}%）
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">年化总成本影响</span>
            <BarChart3 className="h-4 w-4 shrink-0 text-coast-700" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span
              className={`whitespace-nowrap text-2xl font-bold tracking-tight ${
                comparison.deltaAnnual.total > 0 ? 'text-coast-800' : 'text-emerald-700'
              }`}
            >
              {formatWan(comparison.deltaAnnual.total, true)}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            按年产 {params.annualTons.toLocaleString()} 吨 · 最低保本溢价{' '}
            <strong className="text-coast-800">
              {comparison.requiredPricePremiumPct >= 0 ? '+' : ''}
              {comparison.requiredPricePremiumPct}%
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">召回标准与差异条款</span>
            <Scale className="h-4 w-4 shrink-0 text-coast-600" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className="whitespace-nowrap text-2xl font-bold tracking-tight text-coast-800">
              {diffClausesCount}
            </span>
            <span className="whitespace-nowrap text-xs font-medium text-slate-500">项核心差异条款</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            自动匹配 {scenario.standards.length} 层标准 · 100% 附带原文条款出处
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">目标标准合规压力</span>
            <AlertTriangle className="h-4 w-4 shrink-0 text-sand-500" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className={`whitespace-nowrap text-2xl font-bold tracking-tight ${riskColor}`}>
              {riskScore}
            </span>
            <span className="whitespace-nowrap text-xs font-medium text-slate-400">/ 100</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">{riskLabel}</p>
        </div>
      </div>

      {/* 主体两栏：左图右标准层级与AI结论 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 四维单吨成本对比图 */}
        <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-coast-800">单吨成本四维构成对比（元/吨）</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                对比 {baselineStd.code} 与 {targetStd.code} 在原料、工艺包材、检验及合规缓冲的逐项差异
              </p>
            </div>
            <button
              onClick={() => onNavigate('simulator')}
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-coast-700 hover:text-coast-900"
            >
              调整产线参数 →
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ece4cf" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fontSize: 12, fill: '#2c4663' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#697b8f' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(250, 240, 210, 0.45)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e6dcc0',
                    backgroundColor: '#fffdf7',
                    boxShadow: '0 8px 24px rgba(26,62,101,0.1)',
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v.toLocaleString()} 元/吨`]}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar dataKey="基准标准" name={`基准：${baselineStd.shortLabel}`} fill="#9eb5cc" radius={[6, 6, 0, 0]} maxBarSize={32} />
                {hasHybrid && (
                  <Bar dataKey="折中方案" name="当前折中谈判方案" fill="#c89530" radius={[6, 6, 0, 0]} maxBarSize={32} />
                )}
                <Bar dataKey="目标标准" name={`目标：${targetStd.shortLabel}`} fill="#1a3e65" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 成本增量 Top 归因条 */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-ivory-200 pt-4 sm:grid-cols-4">
            {comparison.drivers.map((d) => (
              <div key={d.key} className="rounded-xl border border-ivory-200 bg-ivory-50 px-3 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">{d.label}</div>
                <div
                  className={`mt-1 text-sm font-bold tabular-nums ${
                    d.deltaPerTon > 0
                      ? 'text-sand-600'
                      : d.deltaPerTon < 0
                        ? 'text-emerald-700'
                        : 'text-coast-800'
                  }`}
                >
                  {formatMoney(d.deltaPerTon, true)} 元/吨
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {formatWan(d.deltaAnnual, true)}/年
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧：智能召回的标准栈 + 高管一键提问 */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-coast-700" />
                <h2 className="text-sm font-bold text-coast-800">当前场景自动召回标准栈</h2>
              </div>
              <button
                onClick={() => onNavigate('compare')}
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-coast-700 hover:text-coast-900"
              >
                逐条比对 →
              </button>
            </div>
            <div className="space-y-2.5">
              {scenario.standards.map((std) => {
                const isBase = std.id === baselineStd.id;
                const isTarget = std.id === targetStd.id;
                return (
                  <div
                    key={std.id}
                    className={`rounded-xl border p-3 transition ${
                      isTarget
                        ? 'border-coast-300 bg-coast-50/55'
                        : isBase
                          ? 'border-ivory-300 bg-ivory-50'
                          : 'border-ivory-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-coast-800">{std.code}</span>
                      <div className="flex items-center gap-1.5">
                        {isBase && (
                          <span className="whitespace-nowrap rounded-full bg-coast-900 px-2 py-0.5 text-[10px] font-semibold text-ivory-50">
                            基准
                          </span>
                        )}
                        {isTarget && (
                          <span className="whitespace-nowrap rounded-full bg-sand-300 px-2 py-0.5 text-[10px] font-bold text-coast-900">
                            目标
                          </span>
                        )}
                        <span
                          className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            TIER_BADGE[std.tier] || TIER_BADGE.custom
                          }`}
                        >
                          {std.tierLabel}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-700">{std.name}</div>
                    <div className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                      {std.costProfile.rawMaterialNote}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-sand-300/40 bg-gradient-to-br from-coast-700 via-coast-800 to-coast-900 p-5 text-ivory-50 shadow-card">
            <div className="flex items-center gap-2 text-xs font-semibold text-sand-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>AI 决策副驾驶 · 高管汇报一键追问</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-coast-100/85">
              点击下方任意业务问题，智能体将自动联动当前条款矩阵与精确成本沙盘，展示完整工具调用链路并给出可执行建议：
            </p>
            <div className="mt-3 space-y-2">
              {scenario.recommendedQuestions.slice(0, 3).map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => onAskAgent(q)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-sand-300/20 bg-white/[0.07] px-3 py-2.5 text-left text-xs text-ivory-50 transition hover:border-sand-300/70 hover:bg-white/[0.13]"
                >
                  <span className="line-clamp-2 leading-relaxed">{q}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-sand-300" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
