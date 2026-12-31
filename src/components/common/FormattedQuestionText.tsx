import React from 'react';

interface FormattedQuestionTextProps {
  text: string;
  className?: string;
}

const COMMAND_LINE_PATTERN = /^(\$|#|>>>|PS\s+[A-Z]:\\.*>|C:\\.*>|[a-z0-9._-]+@[a-z0-9._-]+:.*[$#])\s+/i;

/**
 * Safely renders multiline questions, CLI commands, command outputs, hex values,
 * IP addresses, cryptographic notation, and Unicode symbols as pure React text nodes.
 */
export const FormattedQuestionText: React.FC<FormattedQuestionTextProps> = ({
  text,
  className = '',
}) => {
  if (!text) return null;

  const inline = (value: string) => value.split(/(`[^`\n]+`)/g).map((part, i) => part.startsWith('`') && part.endsWith('`') && part.length > 2 ? <code key={i} className="rounded bg-nexus-elevated px-1 font-mono text-[.9em]">{part.slice(1,-1)}</code> : part);
  if (!text.includes('\n')) {
    if (COMMAND_LINE_PATTERN.test(text.trim())) return <code className={`block font-mono whitespace-pre-wrap break-words ${className}`}>{text}</code>;
    return <span className={`whitespace-pre-wrap break-words ${className}`}>{inline(text)}</span>;
  }

  const lines = text.split('\n');
  const blocks: { kind: 'text' | 'code'; lines: string[] }[] = [];

  let fenced = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) { fenced = !fenced; continue; }
    const isCodeLike =
      fenced ||
      COMMAND_LINE_PATTERN.test(line.trim()) ||
      /^\s{2,}\S/.test(line) ||
      /^(0x[0-9a-f]{2,}\b|\|[-\s+|]+\||HTTP\/1\.[01]\s+\d{3})/i.test(line.trim());

    const kind = isCodeLike ? 'code' : 'text';
    const prev = blocks[blocks.length - 1];
    if (prev && prev.kind === kind) {
      prev.lines.push(line);
    } else {
      blocks.push({ kind, lines: [line] });
    }
  }

  return (
    <div className={`space-y-2 break-words ${className}`}>
      {blocks.map((block, idx) =>
        block.kind === 'code' ? (
          <pre
            key={idx}
            className="p-3 rounded-lg bg-nexus-bg border border-nexus-border font-mono text-xs sm:text-[13px] leading-relaxed text-nexus-text overflow-x-auto whitespace-pre-wrap"
          >
            {block.lines.join('\n')}
          </pre>
        ) : (
          <p key={idx} className="whitespace-pre-wrap">
            {inline(block.lines.join('\n'))}
          </p>
        )
      )}
    </div>
  );
};
