import React from 'react';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.875em] text-[#4338CA]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let codeLines: string[] | null = null;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`${keyPrefix}-list-${blocks.length}`}
        className={`my-2.5 space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 ${
          isOrdered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineFormatting(item.text)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  for (let index = 0; index < lines.length; index++) {
    const rawLine = lines[index];
    const line = rawLine.trimEnd();

    if (line.trim().startsWith('```')) {
      flushList(`line-${index}`);
      if (codeLines === null) {
        codeLines = [];
      } else {
        blocks.push(
          <pre
            key={`code-${index}`}
            className="my-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = null;
      }
      continue;
    }

    if (codeLines !== null) {
      codeLines.push(rawLine);
      continue;
    }

    if (!line.trim()) {
      flushList(`empty-${index}`);
      continue;
    }

    if (line.startsWith('### ')) {
      flushList(`h3-${index}`);
      blocks.push(
        <h4
          key={`h3-${index}`}
          className="mt-4 mb-1.5 text-sm font-semibold text-[#0F172A]"
        >
          {renderInlineFormatting(line.slice(4))}
        </h4>
      );
      continue;
    }

    if (line.startsWith('## ')) {
      flushList(`h2-${index}`);
      blocks.push(
        <h3
          key={`h2-${index}`}
          className="mt-4 mb-2 text-base font-semibold text-[#0F172A]"
        >
          {renderInlineFormatting(line.slice(3))}
        </h3>
      );
      continue;
    }

    if (line.startsWith('# ')) {
      flushList(`h1-${index}`);
      blocks.push(
        <h2
          key={`h1-${index}`}
          className="mt-4 mb-2 text-lg font-bold text-[#0F172A]"
        >
          {renderInlineFormatting(line.slice(2))}
        </h2>
      );
      continue;
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) {
        flushList(`switch-${index}`);
      }
      listItems.push({ ordered: false, text: bulletMatch[1] });
      continue;
    }

    const orderedMatch = line.match(/^\s*\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) {
        flushList(`switch-${index}`);
      }
      listItems.push({ ordered: true, text: orderedMatch[1] });
      continue;
    }

    flushList(`p-${index}`);
    blocks.push(
      <p key={`p-${index}`} className="my-2 text-sm leading-relaxed text-slate-700">
        {renderInlineFormatting(line)}
      </p>
    );
  }

  flushList('end');
  if (codeLines !== null && codeLines.length > 0) {
    blocks.push(
      <pre
        key="code-end"
        className="my-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
