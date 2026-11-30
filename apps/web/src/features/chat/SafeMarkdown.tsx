import React, { useState } from 'react';
import { CheckIcon, CopyIcon } from '../../components/Icons.js';

function safeExternalHref(raw: string): string | null {
  if (raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const token = /(`[^`\n]+`|\[[^\]]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  const nodes: React.ReactNode[] = [];
  let offset = 0;
  let index = 0;
  for (const match of text.matchAll(token)) {
    const value = match[0];
    const start = match.index ?? 0;
    if (start > offset) nodes.push(text.slice(offset, start));
    const key = `${keyPrefix}-${index++}`;
    if (value.startsWith('`')) {
      nodes.push(<code key={key} className="g-markdown-inline-code">{value.slice(1, -1)}</code>);
    } else if (value.startsWith('[')) {
      const parsed = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(value);
      const href = parsed ? safeExternalHref(parsed[2]) : null;
      nodes.push(href
        ? <a key={key} href={href} target="_blank" rel="noopener noreferrer">{parsed?.[1]}</a>
        : value);
    } else if (value.startsWith('**')) {
      nodes.push(<strong key={key}>{value.slice(2, -2)}</strong>);
    } else {
      nodes.push(<em key={key}>{value.slice(1, -1)}</em>);
    }
    offset = start + value.length;
  }
  if (offset < text.length) nodes.push(text.slice(offset));
  return nodes;
}

const CodeBlock: React.FC<{ code: string; language: string }> = ({ code, language }) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    window.setTimeout(() => setCopyState('idle'), 1800);
  };
  return (
    <div className="g-markdown-code-block">
      <div className="g-markdown-code-header">
        <span>{language || 'Code'}</span>
        <button type="button" onClick={copy} aria-label="Copy code">
          {copyState === 'copied' ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
          {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy code'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
};

export const SafeMarkdown: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let code: string[] | null = null;
  let language = '';
  let key = 0;
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${key++}`}>{renderInline(paragraph.join(' '), `p-${key}`)}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push(<ul key={`ul-${key++}`}>{list.map((item, index) => <li key={index}>{renderInline(item, `li-${key}-${index}`)}</li>)}</ul>);
      list = [];
    }
  };

  for (const line of lines) {
    const fence = /^```\s*([\w+-]*)\s*$/.exec(line);
    if (fence) {
      flushParagraph();
      flushList();
      if (code === null) {
        code = [];
        language = fence[1] || '';
      } else {
        blocks.push(<CodeBlock key={`code-${key++}`} code={code.join('\n')} language={language} />);
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(line);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const children = renderInline(heading[2], `h-${key}`);
      const level = heading[1].length;
      blocks.push(level === 1 ? <h3 key={`h-${key++}`}>{children}</h3> : level === 2 ? <h4 key={`h-${key++}`}>{children}</h4> : <h5 key={`h-${key++}`}>{children}</h5>);
      continue;
    }
    const bullet = /^\s*[-*+]\s+(.+)$/.exec(line);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  if (code !== null) blocks.push(<CodeBlock key={`code-${key++}`} code={code.join('\n')} language={language} />);
  flushParagraph();
  flushList();
  return <div className="g-markdown">{blocks}</div>;
};
