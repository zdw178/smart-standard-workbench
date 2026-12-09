import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { StandardDoc } from '../types/domain';
import { deleteCustomStandard, uploadStandardFile } from '../lib/api';

interface DocumentLibraryViewProps {
  presetStandards: StandardDoc[];
  customStandards: StandardDoc[];
  onUploaded: (doc: StandardDoc) => void;
  onDeleted: (id: string) => void;
  onUseAsTarget: (doc: StandardDoc) => void;
  onAskAgent: (question: string) => void;
}

export const DocumentLibraryView: React.FC<DocumentLibraryViewProps> = ({
  presetStandards,
  customStandards,
  onUploaded,
  onDeleted,
  onUseAsTarget,
  onAskAgent,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewDoc, setPreviewDoc] = useState<StandardDoc | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setErrorMsg('');
    setUploading(true);
    try {
      const doc = await uploadStandardFile(file);
      onUploaded(doc);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '上传解析失败');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCustomStandard(id);
      onDeleted(id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '删除失败');
    }
  };

  return (
    <div className="space-y-6">
      {/* 极简拖拽即用上传区 */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-coast-800">标准文档库 · 拖拽即用</h1>
            <p className="mt-1 text-xs text-slate-500">
              告别繁琐人工逐字段确认：拖入真实标准文档（PDF / Word / TXT / Excel），系统自动提取标准号、类别与理化/微生物/抽检指标，立即可用于比对、成本测算与 AI 问答。
            </p>
          </div>
          <span className="rounded-full border border-sand-300 bg-sand-50 px-3 py-1 text-xs font-semibold text-coast-700">
            支持现场导入真实标准演示
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${
            dragging
              ? 'border-coast-600 bg-coast-50/75'
              : 'border-ivory-400 bg-ivory-50 hover:border-coast-500 hover:bg-sand-50/50'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          {uploading ? (
            <>
              <Loader2 className="h-9 w-9 animate-spin text-coast-700" />
              <p className="mt-3 text-sm font-semibold text-coast-800">
                正在自动解析原文并抽取标准指标...
              </p>
            </>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-sand-300">
                <UploadCloud className="h-6 w-6 text-coast-700" />
              </div>
              <p className="mt-3 text-sm font-semibold text-coast-900">
                把标准文档拖到这里，或点击选择本地文件
              </p>
              <p className="mt-1 text-xs text-slate-500">
                支持可复制文字的 PDF、Word (.docx)、TXT、Excel (.xlsx/.csv)，单文件最大 15MB
              </p>
            </>
          )}
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}
      </div>

      {/* 已上传的真实标准 */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-coast-800">
            已导入的真实标准文档{' '}
            <span className="ml-1 rounded-full bg-sand-100 px-2 py-0.5 text-xs text-coast-700">
              {customStandards.length}
            </span>
          </h2>
        </div>

        {customStandards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ivory-400 bg-ivory-50 px-4 py-7 text-center text-xs text-slate-400">
            暂未导入外部文档。上方拖入任意标准文件后，将自动出现在这里并同步进入“标准比对”和“AI 副驾驶”上下文。
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {customStandards.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-xl border border-ivory-300 bg-ivory-50/70 p-4 transition hover:border-coast-400 hover:bg-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-coast-700" />
                      <span className="font-mono text-xs font-bold text-coast-900">{doc.code}</span>
                      <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-semibold text-coast-800">
                        <CheckCircle2 className="mr-0.5 inline h-3 w-3" />
                        自动解析就绪
                      </span>
                    </div>
                    <button
                      onClick={() => handleDelete(doc.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="移除此文档"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-coast-900">{doc.name}</div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {doc.tierLabel} · 提取正文 {(doc.charCount || 0).toLocaleString()} 字 · 自动抽取{' '}
                    {doc.extractedMetrics?.length || 0} 项核心指标
                  </div>

                  {doc.extractedMetrics && doc.extractedMetrics.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {doc.extractedMetrics.slice(0, 4).map((m, i) => (
                        <span
                          key={i}
                          className="rounded-md border border-ivory-300 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                        >
                          {m.item}：{m.value.slice(0, 20)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ivory-200 pt-3">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="rounded-lg border border-ivory-300 bg-white px-2.5 py-1.5 text-xs font-medium text-coast-800 hover:bg-ivory-50"
                  >
                    查看提取原文
                  </button>
                  <button
                    onClick={() => onUseAsTarget(doc)}
                    className="inline-flex items-center gap-1 rounded-lg bg-coast-700 px-3 py-1.5 text-xs font-semibold text-ivory-50 hover:bg-coast-800"
                  >
                    设为目标标准测算
                    <ArrowRight className="h-3 w-3 text-sand-300" />
                  </button>
                  <button
                    onClick={() =>
                      onAskAgent(`请解读我刚上传的标准文档《${doc.name}》，指出它与当前基准标准的关键差异和成本影响。`)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-sand-300 bg-sand-100 px-2.5 py-1.5 text-xs font-semibold text-coast-800 hover:bg-sand-200"
                  >
                    <Sparkles className="h-3 w-3 text-sand-600" />
                    AI 解读
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 预置实战标准库 */}
      <div className="rounded-2xl border border-ivory-300 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-sm font-bold text-coast-800">
          当前场景预置实战标准（汇报演示底库）
        </h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {presetStandards.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-ivory-300 bg-ivory-50/70 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-coast-700">{doc.code}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-coast-800 ring-1 ring-ivory-300">
                    {doc.tierLabel}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-coast-900">{doc.name}</div>
                <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-500">
                  {doc.costProfile.rawMaterialNote}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-ivory-200 pt-2.5">
                <span className="truncate text-[11px] text-slate-400">版本：{doc.version}</span>
                <button
                  onClick={() => setPreviewDoc(doc)}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-coast-700 hover:text-coast-900"
                >
                  <FileText className="h-3.5 w-3.5" />
                  阅读原文
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 原文阅读弹窗 */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-elevated">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="font-mono text-xs font-bold text-blue-700">{previewDoc.code}</div>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">{previewDoc.name}</h3>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-700">
                {previewDoc.fullTextExcerpt}
              </pre>
            </div>
            <div className="flex justify-end border-t border-slate-200 px-6 py-3">
              <button
                onClick={() => setPreviewDoc(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                关闭阅读
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
