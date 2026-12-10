import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BookOpenCheck,
  Check,
  Filter,
  Handshake,
  Info,
  Scale,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ClauseItem,
  ClauseSelectionMap,
  CostComparison,
  HybridPlanResult,
  SavedNegotiationPlan,
  ScenarioData,
  StandardDoc,
} from '../types/domain';
import { formatMoney, formatWan } from '../lib/costClient';

interface StandardsCompareViewProps {
  scenario: ScenarioData;
  allStandards: StandardDoc[];
  baselineId: string;
  targetId: string;
  onChangeBaseline: (id: string) => void;
  onChangeTarget: (id: string) => void;
  clauseSelections: ClauseSelectionMap;
  onSelectClauseStd: (clauseId: string, stdId: string) => void;
  onApplyPreset: (preset: 'all_target' | 'recommended' | 'all_baseline') => void;
  comparison: CostComparison;
  hybridPlan: HybridPlanResult;
  savedPlans: SavedNegotiationPlan[];
  onSavePlan: (name: string) => void;
  onLoadPlan: (plan: SavedNegotiationPlan) => void;
  onDeletePlan: (planId: string) => void;
  onAskAgent: (question: string) => void;
}

const DIMENSIONS = ['全部维度', '理化指标', '微生物安全', '工艺冷链', '检验抽样'] as const;

const DRIVER_LABEL: Record<string, { label: string; cls: string }> = {
  raw_material: { label: '驱动原料成本', cls: 'bg-sand-100 text-sand-700 border-sand-300' },
  testing: { label: '驱动检验费用', cls: 'bg-coast-50 text-coast-700 border-coast-200' },
  process: { label: '驱动工艺/包材', cls: 'bg-ivory-200 text-coast-800 border-ivory-300' },
  risk: { label: '驱动合规风险', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const STRICTNESS_STYLE: Record<string, string> = {
  baseline: 'bg-ivory-100 text-slate-700',
  stricter: 'bg-coast-50 text-coast-800 ring-1 ring-coast-200',
  strictest: 'bg-sand-100 text-coast-900 ring-1 ring-sand-300 font-semibold',
  unknown: 'bg-ivory-50 text-slate-400',
};

export const StandardsCompareView: React.FC<StandardsCompareViewProps> = ({
  scenario,
  allStandards,
  baselineId,
  targetId,
  onChangeBaseline,
  onChangeTarget,
  clauseSelections,
  onSelectClauseStd,
  onApplyPreset,
  comparison,
  hybridPlan,
  savedPlans,
  onSavePlan,
  onLoadPlan,
  onDeletePlan,
  onAskAgent,
}) => {
  const [dimension, setDimension] = useState<(typeof DIMENSIONS)[number]>('全部维度');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [activeClause, setActiveClause] = useState<ClauseItem | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [planNameInput, setPlanNameInput] = useState('');

  const baselineStd = allStandards.find((s) => s.id === baselineId) || scenario.standards[0];
  const targetStd =
    allStandards.find((s) => s.id === targetId) ||
    scenario.standards[scenario.standards.length - 1];

  const columns = useMemo(() => {
    const ids = Array.from(
      new Set([scenario.standards[0]?.id, baselineStd.id, targetStd.id].filter(Boolean))
    );
    return ids
      .map((id) => allStandards.find((s) => s.id === id))
      .filter((s): s is StandardDoc => Boolean(s));
  }, [scenario.standards, baselineStd.id, targetStd.id, allStandards]);

  const impactByClauseId = useMemo(() => {
    const map = new Map(hybridPlan.clauseImpacts.map((ci) => [ci.clauseId, ci]));
    return map;
  }, [hybridPlan.clauseImpacts]);

  const filteredClauses = useMemo(() => {
    return scenario.clauses.filter((c) => {
      if (dimension !== '全部维度' && c.dimension !== dimension) return false;
      if (keyword.trim()) {
        const kw = keyword.trim().toLowerCase();
        const hay = `${c.item} ${c.method} ${c.impactSummary} ${Object.values(c.values)
          .map((v) => v.display)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      if (onlyDiff) {
        const bv = c.values[baselineStd.id]?.display;
        const tv = c.values[targetStd.id]?.display;
        if (bv && tv && bv === tv) return false;
      }
      return true;
    });
  }, [scenario.clauses, dimension, keyword, onlyDiff, baselineStd.id, targetStd.id]);

  const scenarioSavedPlans = useMemo(
    () => savedPlans.filter((p) => p.scenarioId === scenario.id),
    [savedPlans, scenario.id]
  );

  const getCellValue = (clause: ClauseItem, std: StandardDoc) => {
    if (clause.values[std.id]) return clause.values[std.id];
    if (std.sourceType === 'uploaded' && std.extractedMetrics) {
      const matched = std.extractedMetrics.find(
        (m) =>
          clause.item.includes(m.item.slice(0, 2)) ||
          m.item.includes(clause.item.slice(0, 2))
      );
      if (matched) {
        return {
          display: matched.value,
          strictness: 'stricter' as const,
          citation: `${std.fileName || std.name}（自动提取）`,
          excerpt: matched.snippet,
        };
      }
    }
    return {
      display: '未在文档中检出明确条款',
      strictness: 'unknown' as const,
      citation: std.code,
      excerpt: '当前导入标准未自动匹配到对应量化条款，可点击右侧 AI 副驾驶进行全文语义核查。',
    };
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = planNameInput.trim();
    if (!trimmed) return;
    onSavePlan(trimmed);
    setPlanNameInput('');
    setSaveDialogOpen(false);
  };

  const handleAskNegotiationStrategy = () => {
    const compromisedNames = hybridPlan.compromisedClauses
      .map((c) => `${c.item}（改用${c.selectedStdLabel}）`)
      .join('、');
    const q = hybridPlan.isActive
      ? `我已定制了一份条款级折中谈判方案，将「${compromisedNames}」从目标标准松动，较全盘接受立省 ${hybridPlan.savingAnnualWanVsTarget.toFixed(1)} 万元/年。请帮我整理一份面向客户的商务谈判话术、技术论证理由与让步底线清单。`
      : `请基于当前 ${baselineStd.code} → ${targetStd.code} 的全部差异条款，推荐一套既守住食品安全底线又能最大幅度降本的商务折中谈判方案。`;
    onAskAgent(q);
  };

  const isAllTarget = hybridPlan.compromisedClauses.length === 0;
  const isAllBaseline = hybridPlan.clauseImpacts.every((c) => c.selectedStdId === baselineStd.id);

  return (
    <div className="space-y-5">
      {/* 顶部标准智能调用栏 */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-coast-700" />
              <h1 className="text-lg font-bold text-coast-800">标准调用比对与逐条折中谈判沙盘</h1>
              <span className="rounded-full border border-sand-300 bg-sand-50 px-2.5 py-0.5 text-[11px] font-semibold text-coast-700">
                V2.0 逐条点击即可实时算账
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              适用范围：{scenario.category} · {scenario.channel} · 单击下方表格任意标准单元格即可切换该条款的采纳口径
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span>基准标准</span>
              <select
                value={baselineStd.id}
                onChange={(e) => onChangeBaseline(e.target.value)}
                className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-1.5 text-xs font-semibold text-coast-800 outline-none focus:border-coast-600 focus:bg-white"
              >
                {allStandards.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel} ({s.code})
                  </option>
                ))}
              </select>
            </label>
            <span className="text-xs font-bold text-sand-600">VS</span>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span>目标标准</span>
              <select
                value={targetStd.id}
                onChange={(e) => onChangeTarget(e.target.value)}
                className="rounded-xl border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-semibold text-coast-800 outline-none focus:border-coast-600 focus:bg-white"
              >
                {allStandards.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel} ({s.code})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* 维度过滤 + 搜索 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ivory-200 pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {DIMENSIONS.map((dim) => (
              <button
                key={dim}
                onClick={() => setDimension(dim)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  dimension === dim
                    ? 'bg-coast-700 text-ivory-50 shadow-sm'
                    : 'bg-ivory-100 text-coast-800 hover:bg-ivory-200'
                }`}
              >
                {dim}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 select-none">
              <input
                type="checkbox"
                checked={onlyDiff}
                onChange={(e) => setOnlyDiff(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-ivory-400 text-coast-700 focus:ring-coast-600"
              />
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              仅显示差异项
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="筛选指标或检测方法..."
                className="w-48 rounded-lg border border-ivory-300 bg-ivory-50 py-1.5 pl-8 pr-3 text-xs text-coast-900 outline-none focus:border-coast-600 focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 吸顶：实时折中谈判财务算账栏 */}
      <div className="sticky top-0 z-20 rounded-2xl border border-sand-300/75 bg-gradient-to-r from-coast-800 via-coast-700 to-[#204c7a] p-4 text-ivory-50 shadow-elevated">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-sand-300 px-2.5 py-1 text-xs font-bold text-coast-950">
              <Handshake className="h-3.5 w-3.5" />
              折中谈判算账条
            </span>
            <button
              onClick={() => onApplyPreset('all_target')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                isAllTarget
                  ? 'bg-white text-coast-900 shadow-sm'
                  : 'border border-white/20 bg-white/10 text-ivory-100 hover:bg-white/20'
              }`}
            >
              全盘接受目标
            </button>
            <button
              onClick={() => onApplyPreset('recommended')}
              className="rounded-lg border border-sand-300/80 bg-sand-300/20 px-2.5 py-1 text-xs font-semibold text-sand-200 transition hover:bg-sand-300 hover:text-coast-950"
            >
              ★ 一键推荐商务折中
            </button>
            <button
              onClick={() => onApplyPreset('all_baseline')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                isAllBaseline
                  ? 'bg-white text-coast-900 shadow-sm'
                  : 'border border-white/20 bg-white/10 text-ivory-100 hover:bg-white/20'
              }`}
            >
              退守基准企标
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setPlanNameInput(`折中方案-${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`);
                setSaveDialogOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-ivory-50 transition hover:bg-white/20"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-sand-300" />
              保存方案
            </button>
            <button
              onClick={handleAskNegotiationStrategy}
              className="inline-flex items-center gap-1 rounded-xl bg-sand-300 px-3 py-1.5 text-xs font-bold text-coast-950 shadow-sm transition hover:bg-sand-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI 生成谈判话术
            </button>
          </div>
        </div>

        {/* 4 项实时联动财务指标 */}
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 lg:grid-cols-4">
          <div className="rounded-xl bg-white/[0.07] px-3 py-2">
            <div className="text-[11px] text-coast-100/75">全盘接受目标年增量</div>
            <div className="mt-0.5 text-sm font-bold text-ivory-50 tabular-nums">
              {formatWan(comparison.deltaAnnual.total, true)}
              <span className="ml-1.5 text-[11px] font-normal text-coast-200">
                ({formatMoney(comparison.deltaPerTon.total, true)} 元/吨)
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.07] px-3 py-2">
            <div className="text-[11px] text-coast-100/75">当前勾选方案年增量</div>
            <div className="mt-0.5 text-sm font-bold text-sand-200 tabular-nums">
              {formatWan(hybridPlan.deltaAnnualVsBaseline.total, true)}
              <span className="ml-1.5 text-[11px] font-normal text-coast-200">
                ({formatMoney(hybridPlan.deltaPerTonVsBaseline.total, true)} 元/吨)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-sand-300/40 bg-sand-300/15 px-3 py-2">
            <div className="text-[11px] font-medium text-sand-200">较全盘接受立省</div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
              <span className="text-base font-extrabold text-sand-300">
                {hybridPlan.savingAnnualVsTarget >= 0
                  ? formatWan(hybridPlan.savingAnnualVsTarget)
                  : `多增 ${formatWan(Math.abs(hybridPlan.savingAnnualVsTarget))}`}
              </span>
              {hybridPlan.savingPctOfTargetDelta > 0 && (
                <span className="rounded bg-sand-300 px-1.5 py-0.5 text-[10px] font-bold text-coast-950">
                  降幅 {hybridPlan.savingPctOfTargetDelta}%
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.07] px-3 py-2">
            <div className="text-[11px] text-coast-100/75">折中后保本溢价 / 合规压力</div>
            <div className="mt-0.5 text-sm font-bold text-ivory-50 tabular-nums">
              {hybridPlan.requiredPricePremiumPct >= 0 ? '+' : ''}
              {hybridPlan.requiredPricePremiumPct}%
              <span className="mx-1.5 text-white/30">|</span>
              <span className="text-sand-300">{hybridPlan.complianceRiskScore}</span>
              <span className="text-[11px] font-normal text-coast-200"> /100</span>
            </div>
          </div>
        </div>

        {/* 快捷保存输入行 */}
        {saveDialogOpen && (
          <form
            onSubmit={handleConfirmSave}
            className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/20 bg-coast-950/45 p-2.5"
          >
            <input
              type="text"
              value={planNameInput}
              onChange={(e) => setPlanNameInput(e.target.value)}
              placeholder="输入方案名称，例如：二轮商务谈判底线方案"
              className="min-w-[220px] flex-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-coast-200/70 focus:border-sand-300 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-sand-300 px-3 py-1.5 text-xs font-bold text-coast-950 hover:bg-sand-200"
            >
              确认保存到本机浏览器
            </button>
            <button
              type="button"
              onClick={() => setSaveDialogOpen(false)}
              className="rounded-lg px-2.5 py-1.5 text-xs text-coast-200 hover:bg-white/10"
            >
              取消
            </button>
          </form>
        )}

        {/* 已保存的折中方案胶囊列表 */}
        {scenarioSavedPlans.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5 text-[11px]">
            <span className="text-coast-200">已存方案：</span>
            {scenarioSavedPlans.map((plan) => (
              <div
                key={plan.id}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 pl-2.5 pr-1 py-0.5"
              >
                <button
                  onClick={() => onLoadPlan(plan)}
                  className="font-medium text-ivory-50 hover:text-sand-300"
                  title={`点击加载（保存于 ${plan.savedAt}）`}
                >
                  {plan.name}
                  <span className="ml-1 text-sand-300">
                    (省 {plan.savingAnnualWan.toFixed(1)}万)
                  </span>
                </button>
                <button
                  onClick={() => onDeletePlan(plan.id)}
                  className="rounded-full p-0.5 text-coast-200 hover:bg-white/15 hover:text-rose-300"
                  title="删除方案"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 结构化条款对比与逐条勾选矩阵 */}
      <div className="overflow-hidden rounded-2xl border border-ivory-300 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-xs font-semibold text-coast-800">
                <th className="w-[180px] px-3.5 py-3.5">检验项目 / 方法</th>
                {columns.map((col) => (
                  <th key={col.id} className="px-3.5 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-coast-900">{col.shortLabel}</span>
                      {col.id === baselineStd.id && (
                        <span className="whitespace-nowrap rounded bg-coast-900 px-1.5 py-0.5 text-[10px] text-ivory-50">
                          基准
                        </span>
                      )}
                      {col.id === targetStd.id && (
                        <span className="whitespace-nowrap rounded bg-sand-300 px-1.5 py-0.5 text-[10px] font-bold text-coast-900">
                          目标
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] font-normal text-slate-400">
                      {col.code} · 点击单元格采纳
                    </div>
                  </th>
                ))}
                <th className="w-[205px] px-3.5 py-3.5">当前条款账单与依据</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 text-xs">
              {filteredClauses.map((clause) => {
                const driver = DRIVER_LABEL[clause.costDriver] || DRIVER_LABEL.process;
                const chosenStdId = clauseSelections[clause.id] || targetStd.id;
                const impact = impactByClauseId.get(clause.id);
                const isDrawerSelected = activeClause?.id === clause.id;

                return (
                  <tr
                    key={clause.id}
                    className={`transition ${isDrawerSelected ? 'bg-sand-50/70' : 'hover:bg-ivory-50/60'}`}
                  >
                    <td className="px-3.5 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-ivory-100 px-1.5 py-0.5 text-[10px] font-medium text-coast-700">
                          {clause.dimension}
                        </span>
                        {impact?.isCompromised && (
                          <span className="rounded bg-sand-100 px-1.5 py-0.5 text-[10px] font-semibold text-sand-700">
                            已折中
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-semibold text-coast-900">{clause.item}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {clause.method} · 单位：{clause.unit}
                      </div>
                    </td>

                    {columns.map((col) => {
                      const val = getCellValue(clause, col);
                      const isChosen = chosenStdId === col.id;
                      return (
                        <td key={col.id} className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => onSelectClauseStd(clause.id, col.id)}
                            className={`group relative w-full rounded-xl border p-2.5 text-left transition ${
                              isChosen
                                ? 'border-coast-700 bg-coast-50/80 ring-2 ring-coast-700/20 shadow-sm'
                                : 'border-transparent bg-transparent hover:border-ivory-300 hover:bg-ivory-50'
                            }`}
                          >
                            {isChosen && (
                              <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-coast-700 px-2 py-0.5 text-[10px] font-semibold text-sand-300">
                                <Check className="h-2.5 w-2.5" />
                                当前采纳
                              </span>
                            )}
                            <div>
                              <span
                                className={`inline-block rounded-lg px-2 py-1 text-xs leading-snug ${
                                  STRICTNESS_STYLE[val.strictness] || STRICTNESS_STYLE.baseline
                                }`}
                              >
                                {val.display}
                              </span>
                            </div>
                            <div className="mt-1.5 text-[11px] text-slate-400">{val.citation}</div>
                          </button>
                        </td>
                      );
                    })}

                    <td className="px-3.5 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${driver.cls}`}
                        >
                          {driver.label}
                        </span>
                      </div>

                      {impact && (
                        <div className="mt-2 rounded-lg border border-ivory-200 bg-ivory-50 px-2.5 py-1.5 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">本条较基准</span>
                            <strong
                              className={
                                impact.deltaPerTonVsBaseline > 0
                                  ? 'text-sand-700'
                                  : impact.deltaPerTonVsBaseline < 0
                                    ? 'text-emerald-700'
                                    : 'text-coast-800'
                              }
                            >
                              {formatMoney(impact.deltaPerTonVsBaseline, true)} 元/吨
                            </strong>
                          </div>
                          {impact.savingPerTonVsTarget > 0.05 && (
                            <div className="mt-0.5 flex items-center justify-between gap-2 text-emerald-700">
                              <span>较全盘立省</span>
                              <strong>{formatWan(impact.savingAnnualVsTarget)}/年</strong>
                            </div>
                          )}
                        </div>
                      )}

                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                        {clause.negotiationTip || clause.impactSummary}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveClause(clause)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-coast-700 hover:text-coast-900"
                      >
                        <BookOpenCheck className="h-3 w-3" />
                        查看原文摘录
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredClauses.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 2} className="px-6 py-10 text-center text-sm text-slate-400">
                    当前筛选条件下无匹配条款，请尝试切换维度或清空关键词。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 原文依据侧滑抽屉 */}
      {activeClause && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-elevated">
            <div className="flex items-start justify-between border-b border-ivory-300 px-6 py-4">
              <div>
                <span className="rounded-md bg-sand-100 px-2 py-0.5 text-[11px] font-semibold text-coast-800">
                  {activeClause.dimension} · 原文依据核验
                </span>
                <h3 className="mt-1.5 text-base font-bold text-coast-900">{activeClause.item}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  检测方法：{activeClause.method} · 计量单位：{activeClause.unit}
                </p>
              </div>
              <button
                onClick={() => setActiveClause(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-ivory-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="rounded-xl border border-sand-300 bg-sand-50 p-3.5 text-xs leading-relaxed text-coast-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Info className="h-4 w-4 text-sand-600" />
                  成本与谈判建议
                </div>
                <p className="mt-1">{activeClause.impactSummary}</p>
                {activeClause.negotiationTip && (
                  <p className="mt-1 font-medium text-coast-800">谈判提示：{activeClause.negotiationTip}</p>
                )}
              </div>

              {columns.map((col) => {
                const val = getCellValue(activeClause, col);
                const isChosen = (clauseSelections[activeClause.id] || targetStd.id) === col.id;
                return (
                  <div
                    key={col.id}
                    className={`rounded-xl border p-4 ${
                      isChosen ? 'border-coast-700 bg-coast-50/50' : 'border-ivory-300 bg-ivory-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-coast-900">{col.shortLabel}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-500">{col.code}</span>
                        <button
                          type="button"
                          onClick={() => onSelectClauseStd(activeClause.id, col.id)}
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                            isChosen
                              ? 'bg-coast-700 text-sand-300'
                              : 'border border-ivory-300 bg-white text-coast-800 hover:border-coast-600'
                          }`}
                        >
                          {isChosen ? '已采纳' : '采纳此标准'}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-coast-700 shadow-sm">
                      <Check className="h-3.5 w-3.5" />
                      要求值：{val.display}
                    </div>
                    <div className="mt-2.5 rounded-lg border border-ivory-200 bg-white p-3 text-xs leading-relaxed text-slate-700">
                      <div className="mb-1 text-[11px] font-semibold text-slate-400">
                        原文出处：{val.citation}
                      </div>
                      “{val.excerpt}”
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-ivory-300 bg-ivory-50 px-6 py-3.5">
              <button
                onClick={() => setActiveClause(null)}
                className="rounded-xl border border-ivory-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-ivory-100"
              >
                关闭
              </button>
              <button
                onClick={() => {
                  const q = `请针对「${activeClause.item}」条款，详细分析从 ${baselineStd.code} 升级到 ${targetStd.code} 的成本影响与可行折中方案。`;
                  setActiveClause(null);
                  onAskAgent(q);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-coast-700 px-4 py-2 text-xs font-semibold text-ivory-50 shadow-sm hover:bg-coast-800"
              >
                <Sparkles className="h-3.5 w-3.5 text-sand-300" />
                让 AI 深度解读该条款
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
