import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  Filter,
  Info,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ClauseItem, ScenarioData, StandardDoc } from '../types/domain';

interface StandardsCompareViewProps {
  scenario: ScenarioData;
  allStandards: StandardDoc[];
  baselineId: string;
  targetId: string;
  onChangeBaseline: (id: string) => void;
  onChangeTarget: (id: string) => void;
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
  onAskAgent,
}) => {
  const [dimension, setDimension] = useState<(typeof DIMENSIONS)[number]>('全部维度');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [activeClause, setActiveClause] = useState<ClauseItem | null>(null);

  const baselineStd = allStandards.find((s) => s.id === baselineId) || scenario.standards[0];
  const targetStd = allStandards.find((s) => s.id === targetId) || scenario.standards[scenario.standards.length - 1];

  // 横向最多展示 3 列：国标底线 + 当前基准 + 当前目标（去重）
  const columns = useMemo(() => {
    const ids = Array.from(new Set([scenario.standards[0]?.id, baselineStd.id, targetStd.id].filter(Boolean)));
    return ids
      .map((id) => allStandards.find((s) => s.id === id))
      .filter((s): s is StandardDoc => Boolean(s));
  }, [scenario.standards, baselineStd.id, targetStd.id, allStandards]);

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

  // 如果选择了用户上传的自定义标准，额外提取它自动识别的指标映射到单元格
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

  return (
    <div className="space-y-5">
      {/* 顶部标准智能调用栏 */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-coast-700" />
              <h1 className="text-lg font-bold text-coast-800">标准智能调用与多维条款对比</h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              适用范围：{scenario.category} · {scenario.channel} · {scenario.process}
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

      {/* 结构化条款对比矩阵 */}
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
                      {col.code}
                    </div>
                  </th>
                ))}
                <th className="w-[185px] px-3.5 py-3.5">成本驱动与依据</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 text-xs">
              {filteredClauses.map((clause) => {
                const driver = DRIVER_LABEL[clause.costDriver] || DRIVER_LABEL.process;
                const isSelected = activeClause?.id === clause.id;
                return (
                  <tr
                    key={clause.id}
                    onClick={() => setActiveClause(clause)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-sand-50' : 'hover:bg-ivory-50'
                    }`}
                  >
                    <td className="px-3.5 py-3.5 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-ivory-100 px-1.5 py-0.5 text-[10px] font-medium text-coast-700">
                          {clause.dimension}
                        </span>
                      </div>
                      <div className="mt-1 font-semibold text-coast-900">{clause.item}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {clause.method} · 单位：{clause.unit}
                      </div>
                    </td>

                    {columns.map((col) => {
                      const val = getCellValue(clause, col);
                      return (
                        <td key={col.id} className="px-3.5 py-3.5 align-top">
                          <div
                            className={`inline-block rounded-lg px-2.5 py-1.5 text-xs leading-snug ${
                              STRICTNESS_STYLE[val.strictness] || STRICTNESS_STYLE.baseline
                            }`}
                          >
                            {val.display}
                          </div>
                          <div className="mt-1.5 text-[11px] text-slate-400">{val.citation}</div>
                        </td>
                      );
                    })}

                    <td className="px-3.5 py-3.5 align-top">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${driver.cls}`}
                      >
                        {driver.label}
                      </span>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                        {clause.impactSummary}
                      </p>
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-coast-700">
                        <BookOpenCheck className="h-3 w-3" />
                        点击查看原文摘录
                      </span>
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
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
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
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Info className="h-4 w-4 text-amber-600" />
                  成本与工艺影响解读
                </div>
                <p className="mt-1">{activeClause.impactSummary}</p>
              </div>

              {columns.map((col) => {
                const val = getCellValue(activeClause, col);
                return (
                  <div
                    key={col.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{col.shortLabel}</span>
                      <span className="font-mono text-[11px] text-slate-500">{col.code}</span>
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-coast-700 shadow-sm">
                      <Check className="h-3.5 w-3.5" />
                      要求值：{val.display}
                    </div>
                    <div className="mt-2.5 rounded-lg border border-slate-200/80 bg-white p-3 text-xs leading-relaxed text-slate-700">
                      <div className="mb-1 text-[11px] font-semibold text-slate-400">
                        原文出处：{val.citation}
                      </div>
                      “{val.excerpt}”
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                onClick={() => setActiveClause(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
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
