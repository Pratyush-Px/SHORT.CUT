import React, { useEffect, useState, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { X, BarChart3, ExternalLink, Calendar, MousePointerClick } from 'lucide-react';
import { getUrlStats } from '../services/api';
import type { UrlStats } from '../types';

interface StatsModalProps {
  shortCode: string;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ shortCode, onClose }) => {
  const [stats, setStats] = useState<UrlStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        const data = await getUrlStats(shortCode);
        if (active) {
          setStats(data);
          setError(null);
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Failed to fetch statistics');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    fetchStats();

    return () => {
      active = false;
    };
  }, [shortCode]);

  // Focus trap & Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex="0"]'
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    // Save previous active element
    const previousActiveElement = document.activeElement as HTMLElement;

    // Prevent background scroll
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    // Initial focus on close button
    const initialFocusTimer = setTimeout(() => {
      const closeBtn = modalRef.current?.querySelector('.close-btn') as HTMLElement;
      if (closeBtn) closeBtn.focus();
    }, 50);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(initialFocusTimer);
      // Restore focus on close
      if (previousActiveElement) {
        previousActiveElement.focus();
      }
    };
  }, [onClose]);

  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 }
  };

  const containerVariants = {
    hidden: { 
      opacity: 0, 
      y: shouldReduceMotion ? 0 : 50,
      scale: shouldReduceMotion ? 1 : 0.95 
    },
    visible: { 
      opacity: 1, 
      y: 0,
      scale: 1,
      transition: { 
        duration: shouldReduceMotion ? 0.2 : 0.4, 
        ease: [0.16, 1, 0.3, 1] as const
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        variants={overlayVariants}
        initial="hidden"
        animate="visible"
        exit="hidden"
        onClick={onClose}
        className="fixed inset-0 bg-obsidian/80 backdrop-blur-sm"
      />

      {/* Modal Dialog */}
      <motion.div
        ref={modalRef}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        exit="hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="bg-obsidian-card border border-gray-matte rounded-xl p-6 md:p-8 max-w-lg w-full shadow-2xl relative z-10 font-mono"
      >
        {/* Decorative Grid Line */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-volt to-transparent opacity-60" />

        {/* Modal Header */}
        <div className="flex justify-between items-center border-b border-gray-matte pb-4 mb-6">
          <div className="flex items-center space-x-2 text-volt">
            <BarChart3 className="w-5 h-5" />
            <h2 id="modal-title" className="text-sm font-bold uppercase tracking-wider text-cream">
              Link Analytics
            </h2>
          </div>
          <button
            onClick={onClose}
            className="close-btn p-1.5 rounded-md border border-gray-matte bg-obsidian text-cream-muted hover:text-cream hover:border-gray-medium transition-colors focus:outline-none focus:ring-1 focus:ring-volt"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <div className="w-8 h-8 border-2 border-volt border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-cream-muted uppercase tracking-wider animate-pulse">
              Retrieving stats...
            </span>
          </div>
        )}

        {error && (
          <div className="text-center py-8 space-y-4">
            <span className="w-2.5 h-2.5 rounded-full bg-vermilion inline-block animate-ping mr-2" />
            <p className="text-vermilion text-sm font-semibold uppercase">Error</p>
            <p className="text-cream-muted text-xs leading-relaxed max-w-xs mx-auto">
              {error}
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-matte hover:border-gray-medium text-xs rounded transition-colors"
            >
              Close Console
            </button>
          </div>
        )}

        {stats && !isLoading && (
          <div className="space-y-6 text-left">
            {/* Click Count Hero */}
            <div className="bg-obsidian border border-gray-matte rounded-lg p-6 flex flex-col items-center justify-center text-center relative overflow-hidden group">
              <div className="absolute top-2 right-2 text-cream-dark group-hover:text-volt transition-colors">
                <MousePointerClick className="w-4 h-4" />
              </div>
              <span className="text-xs text-cream-muted uppercase tracking-widest mb-1">
                Total Redirections
              </span>
              <span className="text-5xl font-bold font-display text-volt select-all">
                {stats.clickCount}
              </span>
            </div>

            {/* General Info */}
            <div className="space-y-4 text-xs">
              <div className="flex flex-col space-y-1">
                <span className="text-cream-dark uppercase tracking-wider text-[10px]">
                  Short Code
                </span>
                <span className="text-cream bg-obsidian border border-gray-matte px-3 py-1.5 rounded text-volt font-semibold">
                  {stats.shortCode}
                </span>
              </div>

              <div className="flex flex-col space-y-1">
                <span className="text-cream-dark uppercase tracking-wider text-[10px]">
                  Original URL
                </span>
                <a
                  href={stats.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cream hover:text-volt bg-obsidian border border-gray-matte px-3 py-2 rounded break-all flex justify-between items-center gap-2 group transition-colors"
                >
                  <span className="truncate">{stats.originalUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-cream-muted group-hover:text-volt transition-colors" />
                </a>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="flex flex-col space-y-1">
                  <span className="text-cream-dark uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Created
                  </span>
                  <span className="text-cream-muted">
                    {new Date(stats.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex flex-col space-y-1">
                  <span className="text-cream-dark uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Expiration
                  </span>
                  <span className="text-cream-muted">
                    {stats.expiresAt ? new Date(stats.expiresAt).toLocaleDateString() : 'NEVER'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
