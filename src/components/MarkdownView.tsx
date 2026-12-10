import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-coast-900">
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

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export const MarkdownView: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();

    if (!line.trim()) {
      blocks.push(<div key={`sp-${i}`} className="h-1.5" />);
      continue;
    }

    // 识别 Markdown 表格
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      i -= 1;

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-ivory-300 bg-ivory-50/50"
        >
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-ivory-300 bg-sand-50 text-coast-800">
                {headers.map((h, hi) => (
                  <th key={hi} className="whitespace-nowrap px-2.5 py-2 font-semibold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200 bg-white">
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-2.5 py-2 align-top leading-relaxed text-slate-700">
                      {renderInline(r[ci] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={i} className="mt-2.5 mb-1.5 text-[14.5px] font-bold text-coast-900">
          {renderInline(line.slice(3))}
        </h2>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={i} className="mt-2 mb-1.5 text-[14px] font-bold text-coast-900">
          {renderInline(line.slice(4))}
        </h3>
      );
      continue;
    }

    if (line.startsWith('#### ')) {
      blocks.push(
        <h4 key={i} className="mt-2.5 mb-1 text-[13px] font-semibold text-coast-800">
          {renderInline(line.slice(5))}
        </h4>
      );
      continue;
    }

    if (line.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={i}
          className="my-2 rounded-r-lg border-l-[3px] border-sand-400 bg-sand-50 px-3 py-2 text-[12.5px] leading-relaxed text-coast-900"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
      continue;
    }

    if (line === '---') {
      blocks.push(<hr key={i} className="my-2.5 border-ivory-300" />);
      continue;
    }

    const bulletMatch = line.match(/^\s*[-•]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push(
        <div key={i} className="flex gap-2 pl-1 text-[13px] leading-relaxed text-slate-700">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coast-600" />
          <div className="flex-1">{renderInline(bulletMatch[1])}</div>
        </div>
      );
      continue;
    }

    const numMatch = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numMatch) {
      blocks.push(
        <div key={i} className="flex gap-2 pl-0.5 text-[13px] leading-relaxed text-slate-700">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sand-100 text-[11px] font-semibold text-coast-800">
            {numMatch[1]}
          </span>
          <div className="flex-1">{renderInline(numMatch[2])}</div>
        </div>
      );
      continue;
    }

    blocks.push(
      <p key={i} className="text-[13px] leading-relaxed text-slate-700">
        {renderInline(line)}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
};
