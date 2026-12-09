import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
}) => {
  const modalRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = modalRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <dialog ref={modalRef} className={`workspace-dialog ${maxWidths[maxWidth]}`} aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : 'Details'} onCancel={onClose}
      onClick={event => { if (event.target === modalRef.current) onClose(); }}>
      <div className="flex flex-col max-h-[85dvh]">
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-nexus-border/80 bg-nexus-elevated/30">
            <h3 id={titleId} className="font-bold text-nexus-text text-base tracking-tight">{title}</h3>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </dialog>
  );
};
