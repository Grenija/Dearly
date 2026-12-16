import React from 'react';

/**
 * Safely renders bold (**text**) and italic (*text*) inline segments without dangerouslySetInnerHTML.
 * Unmatched asterisks stay literal (e.g., "2 * 3"), while malformed standalone markdown wrappers are cleaned.
 */
function renderInlineTokens(line, keyPrefix = 'seg') {
  const tokens = [];
  const pattern = /(\*\*(.+?)\*\*|\*([^\s*][^*]*?[^\s*]|\S)\*)/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined) {
      tokens.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-cocoa">
          {match[2]}
        </strong>
      );
    } else if (match[3] !== undefined) {
      tokens.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {match[3]}
        </em>
      );
    }
    idx += 1;
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }
  return tokens;
}

export default function LumiSafeText({ text = '' }) {
  const normalized = String(text || '').replace(/\r\n/g, '\n');
  if (!normalized) return null;

  const blocks = normalized.split(/\n{2,}/);

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trimEnd());
        const isBulletList = lines.length > 0 && lines.every((l) => /^\s*[-*•]\s+/.test(l));
        const isNumberList = lines.length > 0 && lines.every((l) => /^\s*\d+[.)]\s+/.test(l));

        if (isBulletList) {
          return (
            <ul key={`b-${bIdx}`} className="list-disc pl-4 space-y-1">
              {lines.map((l, lIdx) => (
                <li key={`li-${bIdx}-${lIdx}`}>
                  {renderInlineTokens(l.replace(/^\s*[-*•]\s+/, ''), `ul-${bIdx}-${lIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (isNumberList) {
          return (
            <ol key={`b-${bIdx}`} className="list-decimal pl-4 space-y-1">
              {lines.map((l, lIdx) => (
                <li key={`ol-${bIdx}-${lIdx}`}>
                  {renderInlineTokens(l.replace(/^\s*\d+[.)]\s+/, ''), `ol-${bIdx}-${lIdx}`)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${bIdx}`} className="whitespace-pre-line">
            {lines.map((l, lIdx) => (
              <React.Fragment key={`ln-${bIdx}-${lIdx}`}>
                {renderInlineTokens(l, `p-${bIdx}-${lIdx}`)}
                {lIdx < lines.length - 1 && '\n'}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
