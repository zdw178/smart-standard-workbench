import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Calculator,
  FolderOpen,
  LayoutDashboard,
  Loader2,
  Scale,
  Settings2,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import type {
  ChatMessage,
  ClauseSelectionMap,
  CostParams,
  ModelConfigStatus,
  SavedNegotiationPlan,
  ScenarioData,
  StandardDoc,
} from './types/domain';
import {
  askDecisionAgent,
  fetchCustomStandards,
  fetchModelConfig,
  fetchScenarios,
} from './lib/api';
import {
  buildPresetClauseSelectionsClient,
  compareStandardCostsClient,
  evaluateHybridPlanClient,
} from './lib/costClient';
import { loadSavedNegotiationPlans, saveSavedNegotiationPlans } from './lib/browserEngine';
import { OverviewView } from './components/OverviewView';
import { StandardsCompareView } from './components/StandardsCompareView';
import { CostSimulatorView } from './components/CostSimulatorView';
import { DocumentLibraryView } from './components/DocumentLibraryView';
import { AgentCopilot } from './components/AgentCopilot';
import { ModelSettingsModal } from './components/ModelSettingsModal';
import { ReportModal } from './components/ReportModal';

type NavTab = 'overview' | 'compare' | 'simulator' | 'library';

export function App() {
  const [scenarios, setScenarios] = useState<ScenarioData[]>([]);
  const [customStandards, setCustomStandards] = useState<StandardDoc[]>([]);
  const [scenarioId, setScenarioId] = useState<string>('pasteurized-milk');
  const [baselineId, setBaselineId] = useState<string>('');
  const [targetId, setTargetId] = useState<string>('');
  const [params, setParams] = useState<CostParams | null>(null);
  const [clauseSelections, setClauseSelections] = useState<ClauseSelectionMap>({});
  const [savedPlans, setSavedPlans] = useState<SavedNegotiationPlan[]>(() =>
    loadSavedNegotiationPlans()
  );

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [copilotOpen, setCopilotOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agentLoading, setAgentLoading] = useState<boolean>(false);

  const [modelConfig, setModelConfig] = useState<ModelConfigStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [bootError, setBootError] = useState<string>('');

  // 初始化加载全部场景、已上传文档与模型配置
  useEffect(() => {
    Promise.all([fetchScenarios(), fetchCustomStandards(), fetchModelConfig()])
      .then(([scList, customList, cfg]) => {
        setScenarios(scList);
        setCustomStandards(customList);
        setModelConfig(cfg);
        if (scList.length > 0) {
          const first = scList[0];
          setScenarioId(first.id);
          setBaselineId(first.defaultBaselineId);
          setTargetId(first.defaultTargetId);
          setParams({ ...first.defaultParams });
          setClauseSelections(
            buildPresetClauseSelectionsClient(
              first,
              'all_target',
              first.defaultBaselineId,
              first.defaultTargetId
            )
          );
        }
      })
      .catch((err) => {
        setBootError(err instanceof Error ? err.message : '无法连接本地工作台后端服务');
      });
  }, []);

  const currentScenario = useMemo(
    () => scenarios.find((s) => s.id === scenarioId) || scenarios[0] || null,
    [scenarios, scenarioId]
  );

  const allStandards = useMemo(() => {
    if (!currentScenario) return customStandards;
    return [...currentScenario.standards, ...customStandards];
  }, [currentScenario, customStandards]);

  const baselineStd = useMemo(() => {
    if (!currentScenario) return null;
    return (
      allStandards.find((s) => s.id === baselineId) ||
      currentScenario.standards.find((s) => s.id === currentScenario.defaultBaselineId) ||
      currentScenario.standards[0]
    );
  }, [allStandards, baselineId, currentScenario]);

  const targetStd = useMemo(() => {
    if (!currentScenario) return null;
    return (
      allStandards.find((s) => s.id === targetId) ||
      currentScenario.standards.find((s) => s.id === currentScenario.defaultTargetId) ||
      currentScenario.standards[currentScenario.standards.length - 1]
    );
  }, [allStandards, targetId, currentScenario]);

  const comparison = useMemo(() => {
    if (!baselineStd || !targetStd || !params) return null;
    return compareStandardCostsClient(baselineStd, targetStd, params);
  }, [baselineStd, targetStd, params]);

  const hybridPlan = useMemo(() => {
    if (!currentScenario || !baselineStd || !targetStd || !params) return null;
    return evaluateHybridPlanClient(
      currentScenario,
      allStandards,
      baselineStd,
      targetStd,
      clauseSelections,
      params
    );
  }, [currentScenario, allStandards, baselineStd, targetStd, clauseSelections, params]);

  const handleSelectScenario = (id: string) => {
    const next = scenarios.find((s) => s.id === id);
    if (!next) return;
    setScenarioId(next.id);
    setBaselineId(next.defaultBaselineId);
    setTargetId(next.defaultTargetId);
    setParams({ ...next.defaultParams });
    setClauseSelections(
      buildPresetClauseSelectionsClient(
        next,
        'all_target',
        next.defaultBaselineId,
        next.defaultTargetId
      )
    );
    setMessages([]);
  };

  const handleChangeTarget = (newTargetId: string) => {
    setTargetId(newTargetId);
    if (currentScenario && baselineStd) {
      setClauseSelections(
        buildPresetClauseSelectionsClient(currentScenario, 'all_target', baselineStd.id, newTargetId)
      );
    }
  };

  const handleSelectClauseStd = (clauseId: string, stdId: string) => {
    setClauseSelections((prev) => ({ ...prev, [clauseId]: stdId }));
  };

  const handleApplyPreset = (preset: 'all_target' | 'recommended' | 'all_baseline') => {
    if (!currentScenario || !baselineStd || !targetStd) return;
    setClauseSelections(
      buildPresetClauseSelectionsClient(currentScenario, preset, baselineStd.id, targetStd.id)
    );
  };

  const handleSavePlan = (name: string) => {
    if (!currentScenario || !baselineStd || !targetStd || !hybridPlan) return;
    const plan: SavedNegotiationPlan = {
      id: `plan-${Date.now()}`,
      scenarioId: currentScenario.id,
      name,
      savedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      baselineId: baselineStd.id,
      targetId: targetStd.id,
      selections: { ...clauseSelections },
      savingAnnualWan: hybridPlan.savingAnnualWanVsTarget,
    };
    const next = [plan, ...savedPlans].slice(0, 16);
    setSavedPlans(next);
    saveSavedNegotiationPlans(next);
  };

  const handleLoadPlan = (plan: SavedNegotiationPlan) => {
    setBaselineId(plan.baselineId);
    setTargetId(plan.targetId);
    setClauseSelections({ ...plan.selections });
  };

  const handleDeletePlan = (planId: string) => {
    const next = savedPlans.filter((p) => p.id !== planId);
    setSavedPlans(next);
    saveSavedNegotiationPlans(next);
  };

  const handleParamChange = (key: keyof CostParams, value: number) => {
    setParams((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleResetParams = () => {
    if (!currentScenario) return;
    setParams({ ...currentScenario.defaultParams });
  };

  const handleAskAgent = async (question: string) => {
    if (!currentScenario || !baselineStd || !targetStd || !params) return;
    setCopilotOpen(true);
    const nowTime = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: nowTime,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setAgentLoading(true);

    try {
      const res = await askDecisionAgent({
        scenarioId: currentScenario.id,
        baselineId: baselineStd.id,
        targetId: targetStd.id,
        clauseSelections,
        params,
        history: messages.map((m) => ({ role: m.role, content: m.content })),
        question,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        mode: res.mode,
        modelName: res.modelName,
        steps: res.steps,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: `分析请求异常：${err instanceof Error ? err.message : '未知错误'}`,
        timestamp: nowTime,
        modelName: '系统提示',
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setAgentLoading(false);
    }
  };

  if (bootError) {
    return (
      <div className="flex h-full items-center justify-center bg-ivory-100 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-card">
          <h2 className="text-base font-bold text-coast-900">工作台后端服务未就绪</h2>
          <p className="mt-2 text-xs text-slate-500">{bootError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-coast-700 px-4 py-2 text-xs font-semibold text-ivory-50"
          >
            重新连接
          </button>
        </div>
      </div>
    );
  }

  if (!currentScenario || !baselineStd || !targetStd || !params || !comparison || !hybridPlan) {
    return (
      <div className="flex h-full items-center justify-center bg-ivory-100">
        <div className="flex items-center gap-2.5 text-sm font-medium text-coast-700">
          <Loader2 className="h-5 w-5 animate-spin text-coast-700" />
          正在载入智标决策工作台...
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: NavTab; label: string; desc: string; icon: React.ReactNode }> = [
    {
      id: 'overview',
      label: '决策总览',
      desc: '高管汇报首屏',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'compare',
      label: '标准调用比对',
      desc: hybridPlan.isActive ? `折中省 ${hybridPlan.savingAnnualWanVsTarget.toFixed(0)}万` : '逐条谈判与原文',
      icon: <Scale className="h-4 w-4" />,
    },
    {
      id: 'simulator',
      label: '成本测算沙盘',
      desc: '滑块试算与简报',
      icon: <Calculator className="h-4 w-4" />,
    },
    {
      id: 'library',
      label: '标准文档库',
      desc: `拖拽即用 (${customStandards.length})`,
      icon: <FolderOpen className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex h-full overflow-hidden bg-ivory-100">
      {/* 左侧深海奶源蓝高管导航栏（06 海岸编辑部） */}
      <aside className="no-print relative hidden w-56 shrink-0 flex-col bg-gradient-to-b from-coast-700 via-coast-800 to-coast-900 text-ivory-50 md:flex">
        <div className="flex items-center gap-3 border-b border-sand-300/20 px-4 py-5">
          <BrandMark className="h-9 w-9 shrink-0 shadow-md" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-ivory-50">智标决策工作台</div>
            <div className="truncate text-[10.5px] text-sand-300/90">牧场到餐桌 · 鲜活智造</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-sand-300/65">
            全链路决策模块
          </div>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  active
                    ? 'bg-sand-300/18 text-ivory-50 shadow-sm ring-1 ring-sand-300/40'
                    : 'text-coast-100/80 hover:bg-white/[0.06] hover:text-ivory-50'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-sand-300" />
                )}
                <span className={active ? 'text-sand-300' : 'text-coast-200/75'}>{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div
                    className={`text-[10px] ${active ? 'text-sand-200/90' : 'text-coast-200/60'}`}
                  >
                    {item.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* 全链路品质编辑部铭牌 */}
        <div className="mx-3 mb-3 rounded-xl border border-sand-300/20 bg-coast-950/30 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-sand-300">
            <span className="h-1.5 w-1.5 rounded-full bg-sand-300" />
            新鲜品质全链路标准覆盖
          </div>
          <div className="mt-1 text-[10px] leading-relaxed text-coast-100/65">
            生态牧场 · 低温工艺 · 逐批检控 · 全程冷链
          </div>
        </div>

        {/* 底部模型状态卡 */}
        <div className="border-t border-sand-300/15 p-3.5">
          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full rounded-xl border border-sand-300/20 bg-white/[0.06] p-3 text-left transition hover:border-sand-300/55 hover:bg-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ivory-50">
                <span
                  className={`h-2 w-2 rounded-full ${
                    modelConfig?.configured ? 'bg-emerald-400' : 'bg-sand-300'
                  }`}
                />
                {modelConfig?.configured ? '在线大模型已就绪' : '演示推理引擎运行中'}
              </span>
              <Settings2 className="h-3.5 w-3.5 text-sand-300/80" />
            </div>
            <div className="mt-1 truncate text-[11px] text-coast-100/70">
              {modelConfig?.configured
                ? `${modelConfig.model} · 点击修改`
                : '点击接入 DeepSeek / 自定义 API'}
            </div>
          </button>
        </div>
      </aside>

      {/* 中间主工作区 */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* 顶栏（鲜奶白 + 暖金极细底线） */}
        <header className="no-print flex h-14 shrink-0 items-center justify-between border-b border-ivory-300 bg-ivory-50/95 px-5 backdrop-blur-sm">
          <div className="flex items-center gap-3 overflow-x-auto">
            {/* 移动端导航切换 */}
            <div className="flex items-center gap-1 md:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    activeTab === item.id
                      ? 'bg-coast-700 text-ivory-50'
                      : 'text-coast-800 hover:bg-ivory-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="hidden items-center gap-2 text-xs md:flex">
              <span className="font-semibold text-coast-400">当前演示场景</span>
              <span className="text-ivory-400">/</span>
              <span className="font-bold text-coast-800">{currentScenario.shortName}</span>
              <span className="rounded-md border border-sand-300/80 bg-sand-50 px-2 py-0.5 font-mono text-[11px] font-medium text-coast-700">
                {baselineStd.code} → {targetStd.code}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ivory-300 bg-white px-3 py-1.5 text-xs font-medium text-coast-800 transition hover:border-coast-400 hover:bg-coast-50/50"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  modelConfig?.configured ? 'bg-emerald-500' : 'bg-sand-500'
                }`}
              />
              {modelConfig?.configured ? modelConfig.model : '接入 API 模型'}
            </button>
            <button
              onClick={() => setCopilotOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                copilotOpen
                  ? 'border border-sand-300 bg-sand-100 text-coast-800'
                  : 'bg-coast-700 text-ivory-50 shadow-sm hover:bg-coast-800'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {copilotOpen ? '收起 AI 副驾驶' : '打开 AI 副驾驶'}
            </button>
          </div>
        </header>

        {/* 主画布滚动区域 */}
        <main className="flex-1 overflow-y-auto p-5 lg:p-6">
          <div className="mx-auto max-w-[1360px]">
            {activeTab === 'overview' && (
              <OverviewView
                scenarios={scenarios}
                scenario={currentScenario}
                onSelectScenario={handleSelectScenario}
                baselineStd={baselineStd}
                targetStd={targetStd}
                comparison={comparison}
                hybridPlan={hybridPlan}
                params={params}
                onNavigate={setActiveTab}
                onAskAgent={handleAskAgent}
                onOpenReport={() => setReportOpen(true)}
              />
            )}

            {activeTab === 'compare' && (
              <StandardsCompareView
                scenario={currentScenario}
                allStandards={allStandards}
                baselineId={baselineStd.id}
                targetId={targetStd.id}
                onChangeBaseline={setBaselineId}
                onChangeTarget={handleChangeTarget}
                clauseSelections={clauseSelections}
                onSelectClauseStd={handleSelectClauseStd}
                onApplyPreset={handleApplyPreset}
                comparison={comparison}
                hybridPlan={hybridPlan}
                savedPlans={savedPlans}
                onSavePlan={handleSavePlan}
                onLoadPlan={handleLoadPlan}
                onDeletePlan={handleDeletePlan}
                onAskAgent={handleAskAgent}
              />
            )}

            {activeTab === 'simulator' && (
              <CostSimulatorView
                scenario={currentScenario}
                allStandards={allStandards}
                baselineStd={baselineStd}
                targetStd={targetStd}
                onChangeBaseline={setBaselineId}
                onChangeTarget={handleChangeTarget}
                params={params}
                onChangeParam={handleParamChange}
                onResetParams={handleResetParams}
                comparison={comparison}
                hybridPlan={hybridPlan}
                onResetHybrid={() => handleApplyPreset('all_target')}
                onGoNegotiate={() => setActiveTab('compare')}
                onOpenReport={() => setReportOpen(true)}
                onAskAgent={handleAskAgent}
              />
            )}

            {activeTab === 'library' && (
              <DocumentLibraryView
                presetStandards={currentScenario.standards}
                customStandards={customStandards}
                onUploaded={(doc) => setCustomStandards((prev) => [doc, ...prev])}
                onDeleted={(id) => {
                  setCustomStandards((prev) => prev.filter((d) => d.id !== id));
                  if (targetId === id) handleChangeTarget(currentScenario.defaultTargetId);
                  if (baselineId === id) setBaselineId(currentScenario.defaultBaselineId);
                }}
                onUseAsTarget={(doc) => {
                  handleChangeTarget(doc.id);
                  setActiveTab('simulator');
                }}
                onAskAgent={handleAskAgent}
              />
            )}
          </div>
        </main>
      </div>

      {/* 右侧常驻 AI 决策副驾驶 */}
      <AgentCopilot
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        scenario={currentScenario}
        baselineStd={baselineStd}
        targetStd={targetStd}
        hybridPlan={hybridPlan}
        messages={messages}
        loading={agentLoading}
        onSend={handleAskAgent}
        onClear={() => setMessages([])}
        modelConfig={modelConfig}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* API 模型设置弹窗 */}
      <ModelSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={modelConfig}
        onSaved={(next) => setModelConfig(next)}
      />

      {/* 决策简报预览与打印导出弹窗 */}
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        scenario={currentScenario}
        baselineStd={baselineStd}
        targetStd={targetStd}
        params={params}
        comparison={comparison}
        hybridPlan={hybridPlan}
      />
    </div>
  );
}

export default App;
