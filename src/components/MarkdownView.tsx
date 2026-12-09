import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-sand-50 px-1.5 py-0.5 font-mono text-[12px] text-coast-700 ring-1 ring-sand-200/80"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownView: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      blocks.push(<div key={`sp-${index}`} className="h-1.5" />);
      return;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={index} className="mt-2 mb-1.5 text-[14px] font-bold text-slate-900">
          {renderInline(line.slice(4))}
        </h3>
      );
      return;
    }

    if (line.startsWith('#### ')) {
      blocks.push(
        <h4 key={index} className="mt-2.5 mb-1 text-[13px] font-semibold text-coast-800">
          {renderInline(line.slice(5))}
        </h4>
      );
      return;
    }

    if (line.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={index}
          className="my-2 rounded-r-lg border-l-[3px] border-sand-400 bg-sand-50 px-3 py-2 text-[12.5px] leading-relaxed text-coast-900"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
      return;
    }

    if (line === '---') {
      blocks.push(<hr key={index} className="my-2.5 border-ivory-300" />);
      return;
    }

    const bulletMatch = line.match(/^\s*[-•]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push(
        <div key={index} className="flex gap-2 pl-1 text-[13px] leading-relaxed text-slate-700">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coast-600" />
          <div className="flex-1">{renderInline(bulletMatch[1])}</div>
        </div>
      );
      return;
    }

    const numMatch = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numMatch) {
      blocks.push(
        <div key={index} className="flex gap-2 pl-0.5 text-[13px] leading-relaxed text-slate-700">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-[11px] font-semibold text-slate-700">
            {numMatch[1]}
          </span>
          <div className="flex-1">{renderInline(numMatch[2])}</div>
        </div>
      );
      return;
    }

    blocks.push(
      <p key={index} className="text-[13px] leading-relaxed text-slate-700">
        {renderInline(line)}
      </p>
    );
  });

  return <div className="space-y-1">{blocks}</div>;
};
