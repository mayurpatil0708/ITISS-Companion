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

  if (!text.includes('\n')) {
    return <span className={`whitespace-pre-wrap break-words ${className}`}>{text}</span>;
  }

  const lines = text.split('\n');
  const blocks: { kind: 'text' | 'code'; lines: string[] }[] = [];

  for (const line of lines) {
    const isCodeLike =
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
            {block.lines.join('\n')}
          </p>
        )
      )}
    </div>
  );
};
