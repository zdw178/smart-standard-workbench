import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Loader2,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  HybridPlanResult,
  ModelConfigStatus,
  ScenarioData,
  StandardDoc,
} from '../types/domain';
import { MarkdownView } from './MarkdownView';

interface AgentCopilotProps {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioData;
  baselineStd: StandardDoc;
  targetStd: StandardDoc;
  hybridPlan: HybridPlanResult;
  messages: ChatMessage[];
  loading: boolean;
  onSend: (question: string) => void;
  onClear: () => void;
  modelConfig: ModelConfigStatus | null;
  onOpenSettings: () => void;
}

export const AgentCopilot: React.FC<AgentCopilotProps> = ({
  open,
  onClose,
  scenario,
  baselineStd,
  targetStd,
  hybridPlan,
  messages,
  loading,
  onSend,
  onClear,
  modelConfig,
  onOpenSettings,
}) => {
  const [input, setInput] = useState('');
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    onSend(q);
  };

  const toggleSteps = (msgId: string) => {
    setExpandedSteps((prev) => ({ ...prev, [msgId]: !(prev[msgId] ?? true) }));
  };

  return (
    <aside className="no-print fixed right-0 top-0 z-30 flex h-full w-full max-w-[400px] flex-col border-l border-ivory-300 bg-ivory-50 shadow-elevated xl:static xl:z-auto xl:w-[376px] xl:max-w-none xl:shrink-0 xl:shadow-none 2xl:w-[416px]">
      {/* 头部 */}
      <div className="flex items-center justify-between border-b border-ivory-300 bg-white px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-coast-700 to-coast-900 text-sand-300 shadow-sm ring-1 ring-sand-300/40">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-coast-800">AI 标准决策副驾驶</span>
              <span className="rounded bg-sand-100 px-1.5 py-0.5 text-[10px] font-semibold text-coast-700">
                Agent
              </span>
            </div>
            <button
              onClick={onOpenSettings}
              className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 hover:text-coast-700"
            >
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  modelConfig?.configured ? 'bg-emerald-500' : 'bg-sand-500'
                }`}
              />
              {modelConfig?.configured
                ? `在线模型 · ${modelConfig.model}`
                : '本地决策演示引擎 · 点击接入 API'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onOpenSettings}
            title="模型 API 设置"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <Settings2 className="h-4 w-4" />
          </button>
          {messages.length > 0 && (
            <button
              onClick={onClear}
              title="清空对话"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={onClose}
            title="收起副驾驶"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 自动感知的上下文状态条 */}
      <div className="flex items-center justify-between gap-2 border-b border-ivory-300 bg-sand-50 px-4 py-2 text-[11px] text-coast-800">
        <div className="flex items-center gap-1.5 truncate">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-coast-700" />
          <span className="truncate">
            已联动：<strong>{baselineStd.code}</strong> → <strong>{targetStd.code}</strong>
          </span>
        </div>
        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-coast-700 ring-1 ring-sand-300">
          {hybridPlan.isActive
            ? `折中方案 · 省${hybridPlan.savingAnnualWanVsTarget.toFixed(1)}万`
            : '自动同步沙盘'}
        </span>
      </div>

      {/* 对话区 */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-sand-300/80 bg-white p-4 shadow-card">
              <div className="flex items-center gap-1.5 text-xs font-bold text-coast-800">
                <Sparkles className="h-4 w-4 text-sand-500" />
                实时感知当前标准与成本沙盘
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                无需手工勾选文件或重复贴背景。直接提问，我将自动调用「标准条款库」和「成本测算引擎」，给您有据可查的决策建议。
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-coast-400">
                高管汇报推荐追问
              </div>
              {scenario.recommendedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => onSend(q)}
                  className="w-full rounded-xl border border-ivory-300 bg-white p-3 text-left text-xs leading-relaxed text-coast-900 shadow-sm transition hover:border-coast-500 hover:bg-coast-50/40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isOpenSteps = expandedSteps[msg.id] ?? true;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-coast-700 px-3.5 py-2.5 text-xs leading-relaxed text-ivory-50 shadow-sm">
                    {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-2">
                {/* 智能体工具调用步骤卡片 */}
                {msg.steps && msg.steps.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-ivory-300 bg-sand-50/80">
                    <button
                      onClick={() => toggleSteps(msg.id)}
                      className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-coast-800 hover:bg-sand-100/70"
                    >
                      <span className="flex items-center gap-1.5">
                        <Wrench className="h-3.5 w-3.5 text-coast-700" />
                        智能体执行链路（已完成 {msg.steps.length} 步工具调用）
                      </span>
                      {isOpenSteps ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                    {isOpenSteps && (
                      <div className="space-y-1.5 border-t border-ivory-300 px-3 py-2.5">
                        {msg.steps.map((step) => (
                          <div key={step.id} className="flex items-start gap-2 text-[11px]">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coast-700" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-coast-900">{step.title}</span>
                                {step.durationMs !== undefined && (
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {step.durationMs}ms
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] leading-snug text-slate-500">
                                {step.detail}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 回答主体 */}
                <div className="rounded-2xl rounded-tl-sm border border-ivory-300 bg-white px-4 py-3.5 shadow-card">
                  <MarkdownView content={msg.content} />
                  <div className="mt-3 flex items-center justify-between border-t border-ivory-200 pt-2 text-[10px] text-slate-400">
                    <span>引擎：{msg.modelName || '智标决策引擎'}</span>
                    <span>{msg.timestamp}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {loading && (
          <div className="rounded-2xl border border-sand-300 bg-sand-50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-coast-800">
              <Loader2 className="h-4 w-4 animate-spin text-coast-700" />
              正在调取标准库与成本测算引擎...
            </div>
            <p className="mt-1 text-[11px] text-coast-700/80">
              交叉核对条款原文依据并测算单吨/年化差额
            </p>
          </div>
        )}
      </div>

      {/* 输入区 */}
      <form onSubmit={handleSubmit} className="border-t border-ivory-300 bg-white p-3">
        <div className="flex items-end gap-2 rounded-xl border border-ivory-300 bg-ivory-50 p-2 shadow-sm focus-within:border-coast-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-coast-600/15">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="连续追问：例如“只改冷链不改蛋白能省多少？”"
            className="flex-1 resize-none border-0 bg-transparent px-1.5 py-1 text-xs text-coast-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-coast-700 text-sand-300 transition hover:bg-coast-800 disabled:bg-ivory-200 disabled:text-slate-400"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
};
