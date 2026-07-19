import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { X, Trash2, AlertTriangle, ShieldAlert } from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * 'confirmed-dead' — server returned 404 or 410: link definitively gone.
 * 'token-mismatch'  — server returned 403: link exists but our token is stale.
 * 'no-token'        — record was saved without a delete token (duplicate / imported).
 * 'delete-confirm'  — normal pre-delete confirmation before hitting the server.
 */
export type ConfirmModalVariant =
  | 'confirmed-dead'
  | 'token-mismatch'
  | 'no-token'
  | 'delete-confirm';

export interface ConfirmModalProps {
  variant: ConfirmModalVariant;
  shortCode: string;
  /** Called when the user confirms the destructive action */
  onConfirm: () => void;
  /** Called when the user cancels / dismisses */
  onCancel: () => void;
}

// ---------------------------------------------------------------------------
// Content map — keeps JSX clean
// ---------------------------------------------------------------------------

interface VariantContent {
  Icon: React.FC<{ className?: string }>;
  iconColorClass: string;
  badgeLabel: string;
  badgeColorClass: string;
  title: string;
  description: string;
  confirmLabel: string;
  confirmColorClass: string;
}

const VARIANT_CONTENT: Record<ConfirmModalVariant, VariantContent> = {
  'delete-confirm': {
    Icon: Trash2,
    iconColorClass: 'text-vermilion',
    badgeLabel: 'DESTRUCTIVE ACTION',
    badgeColorClass: 'border-vermilion/40 text-vermilion bg-vermilion/5',
    title: 'Permanently Delete Link',
    description:
      'This will permanently delete this short link from the server and remove it from your local history. This action cannot be undone.',
    confirmLabel: 'Delete Permanently',
    confirmColorClass:
      'bg-vermilion/10 border-vermilion/50 text-vermilion hover:bg-vermilion/20 hover:border-vermilion focus:ring-vermilion',
  },
  'confirmed-dead': {
    Icon: AlertTriangle,
    iconColorClass: 'text-volt',
    badgeLabel: 'LINK NOT FOUND ON SERVER',
    badgeColorClass: 'border-volt/40 text-volt bg-volt/5',
    title: 'Link No Longer Exists',
    description:
      'The server confirmed this short link no longer exists — it was likely deleted or has expired and been cleaned up. It is safe to remove it from your local history.',
    confirmLabel: 'Remove from History',
    confirmColorClass:
      'bg-volt/10 border-volt/40 text-volt hover:bg-volt/20 hover:border-volt focus:ring-volt',
  },
  'token-mismatch': {
    Icon: ShieldAlert,
    iconColorClass: 'text-amber-400',
    badgeLabel: 'PERMISSION MISMATCH',
    badgeColorClass: 'border-amber-400/40 text-amber-400 bg-amber-400/5',
    title: 'Saved Permissions No Longer Valid',
    description:
      'This link still exists on the server, but your saved deletion permissions for it are no longer valid (they may have been reset during development or maintenance). The link cannot be deleted remotely. You can remove it from your local history instead.',
    confirmLabel: 'Remove from History',
    confirmColorClass:
      'bg-amber-400/10 border-amber-400/40 text-amber-400 hover:bg-amber-400/20 hover:border-amber-400 focus:ring-amber-400',
  },
  'no-token': {
    Icon: ShieldAlert,
    iconColorClass: 'text-cream-muted',
    badgeLabel: 'NO DELETE RIGHTS',
    badgeColorClass: 'border-gray-medium text-cream-muted bg-obsidian',
    title: 'Cannot Delete from Server',
    description:
      'You do not have ownership delete rights for this link (it may have been created in another session or added as a duplicate). You can remove it from your local browser history without affecting the server.',
    confirmLabel: 'Remove from History',
    confirmColorClass:
      'bg-obsidian border-gray-medium text-cream hover:border-gray-light hover:text-cream focus:ring-volt',
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  variant,
  shortCode,
  onConfirm,
  onCancel,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const content = VARIANT_CONTENT[variant];
  const { Icon } = content;

  // Escape key + focus trap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex="0"]'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    const prev = document.activeElement as HTMLElement;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    // Auto-focus the cancel button on open (safer default for destructive dialogs)
    const timer = setTimeout(() => {
      const cancelBtn = modalRef.current?.querySelector<HTMLElement>('.cancel-btn');
      cancelBtn?.focus();
    }, 50);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
      prev?.focus();
    };
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
        className="fixed inset-0 bg-obsidian/85 backdrop-blur-sm"
      />

      {/* Dialog */}
      <motion.div
        ref={modalRef}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
        className="relative z-10 bg-obsidian-card border border-gray-matte rounded-xl p-6 md:p-8 max-w-md w-full shadow-2xl font-mono"
      >
        {/* Accent top bar */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-gray-medium to-transparent opacity-40 rounded-t-xl" />

        {/* Header row: badge + close button */}
        <div className="flex justify-between items-start mb-5">
          <span
            className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border rounded ${content.badgeColorClass}`}
          >
            {content.badgeLabel}
          </span>
          <button
            onClick={onCancel}
            className="cancel-btn p-1.5 rounded-md border border-gray-matte bg-obsidian text-cream-muted hover:text-cream hover:border-gray-medium transition-colors focus:outline-none focus:ring-1 focus:ring-volt ml-2 shrink-0"
            aria-label="Cancel and close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Icon + Title block */}
        <div className="flex items-start gap-4 mb-5">
          <div
            className={`p-2.5 rounded-lg border border-gray-matte bg-obsidian shrink-0 ${content.iconColorClass}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <h2
              id="confirm-modal-title"
              className="text-sm font-bold text-cream uppercase tracking-wider"
            >
              {content.title}
            </h2>
            <span className="inline-block text-[10px] font-semibold text-volt font-mono bg-obsidian border border-gray-matte px-2 py-0.5 rounded">
              /{shortCode}
            </span>
          </div>
        </div>

        {/* Description */}
        <p
          id="confirm-modal-desc"
          className="text-xs text-cream-muted leading-relaxed mb-6"
        >
          {content.description}
        </p>

        {/* Divider */}
        <div className="border-t border-gray-matte mb-5" />

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-xs uppercase tracking-wider font-bold border border-gray-matte rounded text-cream-muted hover:text-cream hover:border-gray-medium transition-colors focus:outline-none focus:ring-1 focus:ring-volt"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-xs uppercase tracking-wider font-bold border rounded transition-colors focus:outline-none focus:ring-1 ${content.confirmColorClass}`}
          >
            {content.confirmLabel}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
