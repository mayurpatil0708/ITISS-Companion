import React from 'react';
import { Keyboard } from 'lucide-react';
import { Modal } from './Modal';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Global Navigation',
    items: [
      { keys: 'Ctrl+K / Cmd+K', description: 'Open global search & command palette' },
      { keys: 'Esc', description: 'Close active dialog, menu, or search palette' },
      { keys: '?', description: 'Open this keyboard shortcuts guide' },
    ],
  },
  {
    title: 'Practice & Examination',
    items: [
      { keys: 'A / B / C / D  or  1–4', description: 'Select answer option' },
      { keys: '← / →', description: 'Previous / Next question' },
      { keys: 'Enter', description: 'Advance to next question (practice/exam)' },
      { keys: 'E', description: 'Expand or collapse option explanations (practice)' },
      { keys: 'F', description: 'Toggle distraction-free question view' },
      { keys: 'R / M', description: 'Mark / unmark current question for review' },
      { keys: 'K  or  Shift+B', description: 'Bookmark question (avoids conflict with option B)' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-nexus-accent" />
          Keyboard Shortcuts
        </span>
      }
      maxWidth="md"
    >
      <div className="space-y-5">
        <p className="text-xs text-nexus-text-secondary">
          Shortcuts are automatically disabled while typing in search fields, note editors, or form inputs.
        </p>
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title} className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-nexus-text-muted">
              {group.title}
            </h4>
            <div className="divide-y divide-nexus-border/50 rounded-xl border border-nexus-border bg-nexus-elevated/30">
              {group.items.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs">
                  <span className="text-nexus-text-secondary">{item.description}</span>
                  <kbd className="px-2 py-0.5 rounded bg-nexus-surface border border-nexus-border font-mono text-[11px] text-nexus-text whitespace-nowrap shrink-0">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};
