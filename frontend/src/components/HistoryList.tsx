import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Trash2, BarChart2, Copy, Check, ExternalLink, AlertCircle, WifiOff, BanIcon } from 'lucide-react';
import type { UrlRecord } from '../types';
import { getUrlStats, HttpError } from '../services/api';
import { ConfirmModal } from './ConfirmModal';
import type { ConfirmModalVariant } from './ConfirmModal';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface HistoryListProps {
  history: UrlRecord[];
  onShowStats: (shortCode: string) => void;
  onDelete: (shortCode: string, deleteToken: string) => Promise<void>;
  onRemoveLocally: (shortCode: string) => void;
}

/**
 * The possible "dead link" states discovered from proactive checks or
 * delete/stats attempt failures.
 *
 * - 'dead'   : server confirmed 404/410 — link is definitively gone
 * - 'orphan' : server confirmed 403    — link exists but token is stale
 * - 'live'   : server confirmed alive
 */
type LinkServerStatus = 'live' | 'dead' | 'orphan' | 'unknown';

interface ModalState {
  isOpen: boolean;
  variant: ConfirmModalVariant;
  shortCode: string;
  /** Populated only when actually hitting the server delete endpoint */
  deleteToken?: string;
}

const CLOSED_MODAL: ModalState = {
  isOpen: false,
  variant: 'delete-confirm',
  shortCode: '',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** 
 * Extract HTTP status from an error thrown by the API service.
 * Returns null for true network failures (TypeError from fetch — server unreachable)
 * or any non-HTTP error. Only HttpError objects carry a guaranteed status code.
 */
function getErrorStatus(err: unknown): number | null {
  if (err instanceof HttpError) return err.status;
  return null;
}

/** Return true for status codes that definitively confirm the link is gone. */
function isConfirmedDead(status: number | null): boolean {
  return status === 404 || status === 410;
}

/** Return true for status codes that indicate a token/permission mismatch. */
function isTokenMismatch(status: number | null): boolean {
  return status === 403;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const HistoryList: React.FC<HistoryListProps> = ({
  history,
  onShowStats,
  onDelete,
  onRemoveLocally,
}) => {
  const [copyCode, setCopyCode] = useState<string | null>(null);
  const [deletingCodes, setDeletingCodes] = useState<Record<string, boolean>>({});
  const [modal, setModal] = useState<ModalState>(CLOSED_MODAL);
  const shouldReduceMotion = useReducedMotion();

  // ---- Point 3: proactive dead-link detection ----------------------------
  // Tracks per-session server status for each short code.
  // Only populated once per history load — never re-checked on re-renders.
  const [serverStatus, setServerStatus] = useState<Record<string, LinkServerStatus>>({});
  // Keep a ref to avoid stale closure issues in the async checks
  const checkedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (history.length === 0) return;

    // Only fire checks for codes we haven't checked yet this session
    const toCheck = history.filter((r) => !checkedRef.current.has(r.shortCode));
    if (toCheck.length === 0) return;

    toCheck.forEach((record) => {
      checkedRef.current.add(record.shortCode);

      getUrlStats(record.shortCode)
        .then(() => {
          setServerStatus((prev) => ({ ...prev, [record.shortCode]: 'live' }));
        })
        .catch((err: unknown) => {
          const status = getErrorStatus(err);
          if (isConfirmedDead(status)) {
            setServerStatus((prev) => ({ ...prev, [record.shortCode]: 'dead' }));
          } else if (isTokenMismatch(status)) {
            // 403 on stats means the endpoint requires auth we don't have —
            // treat as live (can't confirm dead) unless it's a delete token issue
            setServerStatus((prev) => ({ ...prev, [record.shortCode]: 'live' }));
          } else {
            // Network error / 5xx / unknown — don't mark as dead
            setServerStatus((prev) => ({ ...prev, [record.shortCode]: 'unknown' }));
          }
        });
    });
  // Only re-run when the set of short codes changes (not every history object mutation)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.map((r) => r.shortCode).join(',')]);

  // ---- Copy handler ------------------------------------------------------
  const handleCopy = async (shortCode: string, shortUrl: string) => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopyCode(shortCode);
      setTimeout(() => setCopyCode(null), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // ---- Delete flow -------------------------------------------------------

  /**
   * Entry point for the trash button. Decides which modal variant to open
   * without hitting the server yet (that only happens on confirm).
   */
  const handleDeleteClick = (record: UrlRecord) => {
    if (deletingCodes[record.shortCode]) return;

    if (!record.deleteToken) {
      // No token stored — can only offer local removal
      setModal({ isOpen: true, variant: 'no-token', shortCode: record.shortCode });
      return;
    }

    // We have a token — show the standard destructive confirmation
    setModal({
      isOpen: true,
      variant: 'delete-confirm',
      shortCode: record.shortCode,
      deleteToken: record.deleteToken,
    });
  };

  /**
   * Called when the user confirms inside any modal variant.
   * For 'delete-confirm' this hits the server.
   * For all others it just removes locally.
   */
  const handleModalConfirm = async () => {
    const { variant, shortCode, deleteToken } = modal;
    setModal(CLOSED_MODAL);

    if (variant === 'delete-confirm' && deleteToken) {
      // Hit the server delete endpoint
      try {
        setDeletingCodes((prev) => ({ ...prev, [shortCode]: true }));
        await onDelete(shortCode, deleteToken);
        // Success — history is updated by parent; clear server status entry
        setServerStatus((prev) => {
          const next = { ...prev };
          delete next[shortCode];
          return next;
        });
      } catch (err: unknown) {
        const status = getErrorStatus(err);

        if (isConfirmedDead(status)) {
          // Server definitively says the link is gone — offer local removal
          setModal({ isOpen: true, variant: 'confirmed-dead', shortCode });
        } else if (isTokenMismatch(status)) {
          // 403 — link exists but token is stale
          setModal({ isOpen: true, variant: 'token-mismatch', shortCode });
        } else {
          // Transient failure (network down, 5xx, timeout…)
          // Do NOT offer local removal — the link may still be alive.
          // We surface this via the inline error toast instead.
          setTransientError({
            shortCode,
            message:
              "Couldn't reach the server to check this link's status — try again in a moment.",
          });
        }
      } finally {
        setDeletingCodes((prev) => ({ ...prev, [shortCode]: false }));
      }
    } else {
      // confirmed-dead / token-mismatch / no-token → local removal only
      onRemoveLocally(shortCode);
      setServerStatus((prev) => {
        const next = { ...prev };
        delete next[shortCode];
        return next;
      });
    }
  };

  const handleModalCancel = () => setModal(CLOSED_MODAL);

  // ---- Transient error toast state ---------------------------------------
  const [transientError, setTransientError] = useState<{
    shortCode: string;
    message: string;
  } | null>(null);

  // Auto-dismiss transient error after 5 seconds
  useEffect(() => {
    if (!transientError) return;
    const t = setTimeout(() => setTransientError(null), 5000);
    return () => clearTimeout(t);
  }, [transientError]);

  // ---- Expiration helpers ------------------------------------------------
  const getExpirationStatus = (expiresAtStr: string | null) => {
    if (!expiresAtStr) {
      return { text: 'NEVER EXPIRES', isExpired: false, classes: 'text-cream-dark border-gray-matte' };
    }

    const expiresAt = new Date(expiresAtStr).getTime();
    const now = Date.now();
    const diff = expiresAt - now;

    if (diff <= 0) {
      return {
        text: 'EXPIRED',
        isExpired: true,
        classes: 'text-vermilion border-vermilion/30 bg-vermilion/5 font-semibold',
      };
    }

    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) {
      return {
        text: `EXPIRES IN ${minutes} MIN${minutes !== 1 ? 'S' : ''}`,
        isExpired: false,
        classes: 'text-volt border-volt/30 bg-volt/5 font-semibold',
      };
    }

    const hours = Math.floor(diff / 3600000);
    if (hours < 24) {
      const remainingMins = Math.floor((diff % 3600000) / 60000);
      return {
        text: `EXPIRES IN ${hours}H ${remainingMins}M`,
        isExpired: false,
        classes: 'text-volt border-volt/30 bg-volt/5 font-semibold',
      };
    }

    const days = Math.floor(diff / 86400000);
    return {
      text: `EXPIRES IN ${days} DAY${days !== 1 ? 'S' : ''}`,
      isExpired: false,
      classes: 'text-volt border-volt/30 bg-volt/5 font-semibold',
    };
  };

  // ---- Render ------------------------------------------------------------
  return (
    <>
      <div className="w-full max-w-4xl mx-auto mt-16 font-mono text-left">
        <div className="flex justify-between items-center mb-6 border-b border-gray-matte pb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-cream">
            Console History Log ({history.length})
          </h2>
          <span className="text-[10px] text-cream-dark uppercase">Local Storage Cache</span>
        </div>

        {/* Transient error toast */}
        <AnimatePresence>
          {transientError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-4 flex items-start gap-3 bg-obsidian-card border border-gray-matte rounded-lg px-4 py-3"
            >
              <WifiOff className="w-4 h-4 text-cream-muted shrink-0 mt-0.5" />
              <div className="flex-1 space-y-0.5">
                <span className="text-[10px] uppercase tracking-widest font-bold text-cream-dark">
                  Network Error — /{transientError.shortCode}
                </span>
                <p className="text-xs text-cream-muted">{transientError.message}</p>
              </div>
              <button
                onClick={() => setTransientError(null)}
                className="text-cream-dark hover:text-cream transition-colors focus:outline-none"
                aria-label="Dismiss"
              >
                <BanIcon className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {history.length === 0 ? (
          /* Empty State */
          <div className="border border-dashed border-gray-matte rounded-xl p-12 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 rounded-full border border-dashed border-gray-medium flex items-center justify-center text-cream-dark relative">
              <AlertCircle className="w-6 h-6 animate-pulse" />
              <div className="absolute inset-0 rounded-full border border-volt/20 scale-125 animate-ping opacity-25" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-cream uppercase">Log Empty</h3>
              <p className="text-xs text-cream-muted max-w-sm mx-auto leading-relaxed">
                No shortened URLs stored in this browser session. Create your first link above and
                see it recorded in this local console.
              </p>
            </div>
          </div>
        ) : (
          /* History List Grid */
          <div className="grid grid-cols-1 gap-4">
            <AnimatePresence initial={false}>
              {history.map((record) => {
                const expiry = getExpirationStatus(record.expiresAt);
                const isCopied = copyCode === record.shortCode;
                const isDeleting = deletingCodes[record.shortCode] || false;
                const status = serverStatus[record.shortCode];
                const isDead = status === 'dead';
                const hasTransientError = transientError?.shortCode === record.shortCode;

                return (
                  <motion.div
                    key={record.shortCode}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -50 }}
                    transition={{ duration: 0.3 }}
                    className={`bg-obsidian-card border rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300 ${
                      isDead
                        ? 'opacity-50 border-gray-matte bg-obsidian-card/40'
                        : expiry.isExpired
                        ? 'opacity-65 border-gray-matte bg-obsidian-card/40'
                        : hasTransientError
                        ? 'border-gray-medium'
                        : 'border-gray-matte hover:border-gray-medium'
                    }`}
                  >
                    {/* Left Column: Link details */}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={record.shortUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-sm md:text-base font-bold flex items-center gap-1.5 transition-colors ${
                            isDead || expiry.isExpired
                              ? 'text-cream-dark hover:text-cream line-through'
                              : 'text-volt hover:text-volt-hover'
                          }`}
                        >
                          {record.shortCode}
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>

                        {/* Expiration badge */}
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 border rounded uppercase ${expiry.classes}`}
                        >
                          {expiry.text}
                        </span>

                        {/* Dead-link badge (proactive detection) */}
                        {isDead && (
                          <span className="text-[9px] font-bold px-2 py-0.5 border border-gray-medium rounded uppercase text-cream-dark bg-obsidian">
                            NO LONGER ACTIVE
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-cream-muted truncate max-w-md break-all">
                        {record.originalUrl}
                      </p>

                      <div className="text-[10px] text-cream-dark">
                        Created: {new Date(record.createdAt).toLocaleString()}
                      </div>
                    </div>

                    {/* Right Column: Actions */}
                    <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
                      {/* Copy Button */}
                      <button
                        onClick={() => handleCopy(record.shortCode, record.shortUrl)}
                        className={`p-2.5 border rounded transition-colors text-xs flex items-center justify-center gap-1.5 ${
                          isCopied
                            ? 'bg-volt border-volt text-obsidian font-bold'
                            : 'bg-obsidian border-gray-matte text-cream-muted hover:text-cream hover:border-gray-medium'
                        }`}
                        title="Copy Short URL"
                      >
                        {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span className="sr-only">Copy</span>
                      </button>

                      {/* Stats Button */}
                      <button
                        onClick={() => onShowStats(record.shortCode)}
                        className="p-2.5 bg-obsidian border border-gray-matte rounded text-cream-muted hover:text-cream hover:border-gray-medium transition-colors text-xs flex items-center justify-center"
                        title="View Analytics"
                      >
                        <BarChart2 className="w-4 h-4" />
                        <span className="sr-only">Stats</span>
                      </button>

                      {/* Delete / Forget Button */}
                      <button
                        onClick={() => handleDeleteClick(record)}
                        disabled={isDeleting}
                        className={`p-2.5 bg-obsidian border border-gray-matte rounded hover:border-gray-medium transition-colors text-xs flex items-center justify-center disabled:opacity-50 ${
                          record.deleteToken
                            ? 'text-cream-muted hover:text-vermilion hover:border-vermilion/50'
                            : 'text-cream-dark hover:text-cream'
                        }`}
                        title={record.deleteToken ? 'Delete from Server' : 'Remove from Local History'}
                      >
                        {isDeleting ? (
                          <div className="w-4 h-4 border border-vermilion border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        <span className="sr-only">Delete</span>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {modal.isOpen && (
          <ConfirmModal
            variant={modal.variant}
            shortCode={modal.shortCode}
            onConfirm={handleModalConfirm}
            onCancel={handleModalCancel}
          />
        )}
      </AnimatePresence>
    </>
  );
};
