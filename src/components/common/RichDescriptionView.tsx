import React from 'react';

function renderInlineFormatted(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Safe token regex matching ~~strikethrough~~, __underline__, and **bold**
  const tokenRegex = /(~~[^~]+~~|__[^_]+__|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const inner = token.slice(2, -2);
    if (token.startsWith('~~')) {
      nodes.push(
        <del key={`d-${keyIdx++}`} className="line-through text-flow-muted">
          {inner}
        </del>
      );
    } else if (token.startsWith('__')) {
      nodes.push(
        <u key={`u-${keyIdx++}`} className="underline underline-offset-4 decoration-flow-accent/70">
          {inner}
        </u>
      );
    } else if (token.startsWith('**')) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-flow-ink">
          {inner}
        </strong>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function stripRichFormatting(text: string): string {
  if (!text) return '';
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/^#{1,3}\s+/, '')
        .replace(/^\d+\.\s+/, '')
        .replace(/^[-•▪■]\s+/, '')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .trim()
    )
    .filter(Boolean)
    .join(' · ');
}

interface RichDescriptionViewProps {
  text: string;
  className?: string;
}

export function RichDescriptionView({ text, className = '' }: RichDescriptionViewProps) {
  if (!text) return null;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Heading (# or ## or ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <h4
          key={`h-${blockKey++}`}
          className={`font-bold text-flow-ink pt-1 ${
            level === 1 ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
          }`}
        >
          {renderInlineFormatted(headingMatch[2])}
        </h4>
      );
      i++;
      continue;
    }

    // Numbered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${blockKey++}`} className="list-decimal list-inside space-y-1 pr-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineFormatted(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Square list (▪ item or ■ item)
    if (/^[▪■]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[▪■]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[▪■]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`sq-${blockKey++}`} className="list-[square] list-inside space-y-1 pr-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineFormatted(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Bulleted / disc list (- item or • item)
    if (/^[-•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="list-disc list-inside space-y-1 pr-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineFormatted(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Standard paragraph line
    blocks.push(
      <p key={`p-${blockKey++}`} className="leading-relaxed">
        {renderInlineFormatted(trimmed)}
      </p>
    );
    i++;
  }

  return (
    <div className={`text-sm text-flow-ink/85 leading-relaxed space-y-2 ${className}`}>
      {blocks}
    </div>
  );
}
