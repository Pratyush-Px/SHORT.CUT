import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Settings, Sparkles } from 'lucide-react';
import type { CreateUrlRequest } from '../types';

interface UrlFormProps {
  onSubmit: (data: CreateUrlRequest) => Promise<void>;
  isLoading: boolean;
}

export const UrlForm: React.FC<UrlFormProps> = ({ onSubmit, isLoading }) => {
  const [url, setUrl] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customAlias, setCustomAlias] = useState('');
  const [expiryPreset, setExpiryPreset] = useState<string>('never');
  const [customExpiryDays, setCustomExpiryDays] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const shouldReduceMotion = useReducedMotion();

  // Clear validation error when url changes
  useEffect(() => {
    if (url) {
      setValidationError(null);
    }
  }, [url]);

  const validateAndPrepareUrl = (inputUrl: string): string | null => {
    let trimmed = inputUrl.trim();
    if (!trimmed) {
      return 'Please enter a URL';
    }

    // Auto-prepend https:// only if the input lacks a scheme entirely.
    // We do NOT prepend when the user typed something like "htp://…" so
    // that the protocol check below can reject it explicitly.
    if (!/^[a-zA-Z][a-zA-Z0-9+\-.]*:\/\//i.test(trimmed)) {
      trimmed = 'https://' + trimmed;
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null; // triggers "Please enter a valid URL" message
    }

    // Only http / https
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    const hostname = parsed.hostname;
    if (!hostname) return null;

    // Allow IPv6 literals — the URL parser already validates their format
    if (hostname.startsWith('[') && hostname.endsWith(']')) return trimmed;

    // Strip optional trailing dot (FQDN notation)
    const host = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
    const labels = host.split('.');

    // Require at least two labels — rejects bare words like "abc", "localhost"
    if (labels.length < 2) return null;

    // Each label: starts & ends with alphanumeric, may contain hyphens
    const LABEL_RE = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
    for (const label of labels) {
      if (!label || !LABEL_RE.test(label)) return null;
    }

    // TLD must be purely alphabetic and at least 2 chars — rejects ".123", ".c"
    const tld = labels[labels.length - 1];
    if (!/^[a-zA-Z]{2,}$/.test(tld)) return null;

    return trimmed;
  };


  const handleAliasChange = (val: string) => {
    // Only allow alphanumeric, hyphens, and underscores
    const filtered = val.replace(/[^a-zA-Z0-9_-]/g, '');
    setCustomAlias(filtered);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const validatedUrl = validateAndPrepareUrl(url);
    if (validatedUrl === null) {
      setValidationError('Please enter a valid URL (e.g. google.com or https://google.com)');
      return;
    }

    // Double check alias rules if alias is provided
    if (customAlias && (customAlias.length < 3 || customAlias.length > 30)) {
      setValidationError('Custom alias must be between 3 and 30 characters.');
      return;
    }

    let expiresInDays: number | undefined = undefined;
    if (expiryPreset === '1hour') {
      expiresInDays = 1 / 24;
    } else if (expiryPreset === '1day') {
      expiresInDays = 1;
    } else if (expiryPreset === '7days') {
      expiresInDays = 7;
    } else if (expiryPreset === 'custom') {
      const parsed = parseFloat(customExpiryDays);
      if (isNaN(parsed) || parsed <= 0) {
        setValidationError('Expiration days must be a positive number.');
        return;
      }
      expiresInDays = parsed;
    }

    try {
      await onSubmit({
        url: validatedUrl,
        customAlias: customAlias.trim() || undefined,
        expiresInDays,
      });
      // Clear form on success
      setUrl('');
      setCustomAlias('');
      setExpiryPreset('never');
      setCustomExpiryDays('');
    } catch {
      // API error is handled by the parent App component
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div className="bg-obsidian-card border border-gray-matte rounded-xl p-6 md:p-8 shadow-2xl relative overflow-hidden transition-all duration-300 hover:border-gray-medium">
        {/* Neon glow strip top */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-volt to-transparent opacity-60" />

        <div className="flex flex-col space-y-4">
          {/* Main URL Input */}
          <div className="relative">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste your long URL here..."
              disabled={isLoading}
              className="w-full bg-obsidian text-cream placeholder-cream-muted border border-gray-matte rounded-lg px-4 py-4 pr-12 font-mono text-sm md:text-base focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt transition-colors disabled:opacity-50"
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={`p-2 rounded-md transition-colors ${
                  showAdvanced ? 'text-volt bg-obsidian-light border border-gray-matte' : 'text-cream-muted hover:text-cream'
                }`}
                title="Advanced Options"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Validation Error */}
          <AnimatePresence>
            {validationError && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="text-vermilion text-sm font-mono font-medium flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-vermilion" />
                {validationError}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Advanced Drawer */}
          <AnimatePresence>
            {showAdvanced && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="border-t border-gray-matte mt-4 pt-6 space-y-6">
                  {/* Custom Alias */}
                  <div className="flex flex-col space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-mono tracking-wider uppercase text-cream-muted">
                        Custom Alias (Optional)
                      </label>
                      <span className="text-[10px] font-mono text-cream-dark">
                        {customAlias.length}/30 chars
                      </span>
                    </div>
                    <div className="flex rounded-md shadow-sm">
                      <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-matte bg-obsidian text-cream-muted font-mono text-xs select-none">
                        shortCode:
                      </span>
                      <input
                        type="text"
                        value={customAlias}
                        onChange={(e) => handleAliasChange(e.target.value)}
                        placeholder="my-custom-slug"
                        maxLength={30}
                        disabled={isLoading}
                        className="flex-1 min-w-0 bg-obsidian text-cream placeholder-cream-muted border border-gray-matte rounded-r-md px-3 py-2 font-mono text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt transition-colors disabled:opacity-50"
                      />
                    </div>
                    <p className="text-[10px] text-cream-dark font-mono">
                      Must be 3-30 characters. Letters, numbers, hyphens or underscores only.
                    </p>
                  </div>

                  {/* Expiration Settings */}
                  <div className="flex flex-col space-y-2">
                    <label className="text-xs font-mono tracking-wider uppercase text-cream-muted">
                      Link Expiration
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {[
                        { id: 'never', label: 'Never' },
                        { id: '1hour', label: '1 Hour' },
                        { id: '1day', label: '1 Day' },
                        { id: '7days', label: '7 Days' },
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setExpiryPreset(preset.id)}
                          disabled={isLoading}
                          className={`py-2 px-3 text-xs font-mono rounded border transition-colors ${
                            expiryPreset === preset.id
                              ? 'bg-volt text-obsidian border-volt font-medium'
                              : 'bg-obsidian border-gray-matte text-cream-muted hover:text-cream hover:border-gray-medium'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <AnimatePresence>
                      {expiryPreset === 'never' && (
                        <button
                          key="custom-toggle"
                          type="button"
                          onClick={() => setExpiryPreset('custom')}
                          disabled={isLoading}
                          className="w-full text-center text-xs font-mono border border-dashed border-gray-matte text-cream-muted hover:text-cream hover:border-gray-medium py-2 rounded mt-1 transition-colors"
                        >
                          + Set Custom Expiration (Days)
                        </button>
                      )}

                      {expiryPreset === 'custom' && (
                        <motion.div
                          key="custom-input-pane"
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="flex items-center space-x-2 mt-2"
                        >
                          <input
                            type="number"
                            step="any"
                            value={customExpiryDays}
                            onChange={(e) => setCustomExpiryDays(e.target.value)}
                            placeholder="e.g. 0.5 (12 hours) or 30 (30 days)"
                            disabled={isLoading}
                            className="flex-1 bg-obsidian text-cream placeholder-cream-muted border border-gray-matte rounded px-3 py-2 font-mono text-xs focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setExpiryPreset('never');
                              setCustomExpiryDays('');
                            }}
                            className="text-xs font-mono text-cream-muted hover:text-vermilion transition-colors px-2 font-medium"
                          >
                            Cancel
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || !url.trim()}
            className="w-full bg-volt text-obsidian hover:bg-volt-hover border border-volt rounded-lg py-4 font-display font-bold uppercase tracking-wider text-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-volt disabled:opacity-50 disabled:cursor-not-allowed select-none relative overflow-hidden flex items-center justify-center min-h-[56px]"
          >
            {isLoading ? (
              <span className="flex items-center space-x-2 font-mono text-xs tracking-widest font-bold">
                <span className="animate-pulse">SHORTENING LINK</span>
                <span className="flex space-x-1">
                  <span className="animate-bounce" style={{ animationDelay: '0ms' }}>.</span>
                  <span className="animate-bounce" style={{ animationDelay: '150ms' }}>.</span>
                  <span className="animate-bounce" style={{ animationDelay: '300ms' }}>.</span>
                </span>
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Shorten Link
              </span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};
