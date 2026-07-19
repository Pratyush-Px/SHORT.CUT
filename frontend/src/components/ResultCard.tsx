import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Copy, Check, Lock, Unlock, Eye, EyeOff } from 'lucide-react';
import type { CreateUrlResponse } from '../types';

interface ResultCardProps {
  result: CreateUrlResponse;
}

export const ResultCard: React.FC<ResultCardProps> = ({ result }) => {
  const [copied, setCopied] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const hasDeleteRights = !!result.deleteToken;
  const formattedDate = new Date(result.createdAt).toLocaleString();

  // Define animation states
  const ticketVariants = {
    hidden: { 
      y: shouldReduceMotion ? 0 : -30, 
      scaleY: shouldReduceMotion ? 1 : 0.9, 
      opacity: 0 
    },
    visible: { 
      y: 0, 
      scaleY: 1, 
      opacity: 1,
      transition: { 
        duration: shouldReduceMotion ? 0.2 : 0.6, 
        ease: [0.16, 1, 0.3, 1] as const
      }
    }
  };

  return (
    <motion.div
      variants={ticketVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-2xl mx-auto mt-8 font-mono relative"
    >
      {/* Outer Ticket Container */}
      <div 
        className={`bg-obsidian-card border-x border-gray-matte perforated-top perforated-bottom p-6 md:p-8 shadow-2xl transition-all duration-500 relative ${
          copied ? 'border-volt shadow-[0_0_20px_rgba(197,255,68,0.07)]' : 'border-gray-matte'
        }`}
      >
        {/* Flash Effect Overlay */}
        {copied && (
          <motion.div 
            initial={{ opacity: 0.2 }}
            animate={{ opacity: 0 }}
            className="absolute inset-0 bg-volt pointer-events-none z-10"
            transition={{ duration: 0.6 }}
          />
        )}

        {/* Ticket Header */}
        <div className="flex justify-between items-center text-[10px] text-cream-dark border-b border-dashed border-gray-matte pb-4 mb-6">
          <span>TICKET // LINK_ACQUISITION_LOG</span>
          <span>{formattedDate}</span>
        </div>

        {/* Shortened URL Display */}
        <div className="flex flex-col space-y-4 mb-6">
          <span className="text-xs uppercase text-cream-muted tracking-wider text-left">
            Shortened URL
          </span>
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <div className="flex-1 bg-obsidian border border-gray-matte rounded px-4 py-3 flex items-center overflow-x-auto no-scrollbar font-mono text-sm md:text-base text-volt select-all">
              {result.shortUrl}
            </div>
            <button
              onClick={handleCopy}
              className={`px-6 py-3 font-display uppercase font-bold text-xs tracking-wider border rounded flex items-center justify-center gap-2 select-none transition-all ${
                copied
                  ? 'bg-volt text-obsidian border-volt'
                  : 'bg-obsidian-light text-cream hover:bg-obsidian border-gray-matte hover:border-gray-medium'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy URL
                </>
              )}
            </button>
          </div>
        </div>

        {/* Original Destination */}
        <div className="flex flex-col space-y-2 mb-6 border-b border-dashed border-gray-matte pb-6 text-left">
          <span className="text-xs uppercase text-cream-muted tracking-wider">
            Original Destination
          </span>
          <a
            href={result.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-cream hover:text-volt transition-colors break-all underline decoration-gray-medium underline-offset-4"
          >
            {result.originalUrl}
          </a>
        </div>

        {/* Permissions & Expiration Section */}
        <div className="text-left space-y-4">
          <div className="flex flex-col space-y-1">
            <span className="text-xs uppercase text-cream-muted tracking-wider">
              Management Status
            </span>
            {hasDeleteRights ? (
              <div className="flex items-start gap-2 bg-volt/5 border border-volt/20 rounded p-4 text-xs">
                <Unlock className="w-4 h-4 text-volt shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="text-volt font-semibold">
                    DELETE PERMISSION GRANTED
                  </p>
                  <p className="text-cream-muted text-[11px] leading-relaxed">
                    You created this short URL. Keep the token below safe if you want to delete this link later (it has also been saved to your browser's local history).
                  </p>
                  
                  {/* Delete Token Console */}
                  <div className="flex items-center gap-2 mt-2 bg-obsidian border border-gray-matte rounded px-3 py-2">
                    <span className="text-[10px] text-cream-dark uppercase">token:</span>
                    <input
                      type={showToken ? 'text' : 'password'}
                      readOnly
                      value={result.deleteToken}
                      className="bg-transparent text-cream font-mono text-[11px] flex-1 outline-none select-all"
                    />
                    <button
                      onClick={() => setShowToken(!showToken)}
                      className="text-cream-muted hover:text-cream transition-colors p-1"
                      title={showToken ? 'Hide Token' : 'Show Token'}
                    >
                      {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 bg-vermilion/5 border border-vermilion/20 rounded p-4 text-xs">
                <Lock className="w-4 h-4 text-vermilion shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-vermilion font-semibold">
                    READ-ONLY (DUPLICATE DETECTED)
                  </p>
                  <p className="text-cream-muted text-[11px] leading-relaxed">
                    This short URL was previously created. It will function normally and stats are viewable, but you cannot delete it because you do not own the original delete token.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between items-center text-[10px] text-cream-dark pt-2">
            <span>EXPIRATION: {result.expiresAt ? new Date(result.expiresAt).toLocaleDateString() : 'NEVER'}</span>
            <span>CODE: {result.shortCode}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
