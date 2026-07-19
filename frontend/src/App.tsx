import { useState, useEffect } from 'react';
import { UrlForm } from './components/UrlForm';
import { ResultCard } from './components/ResultCard';
import { HistoryList } from './components/HistoryList';
import { StatsModal } from './components/StatsModal';
import { createShortUrl, deleteShortUrl } from './services/api';
import type { CreateUrlRequest, CreateUrlResponse, UrlRecord } from './types';
import { AlertTriangle, Terminal } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

function App() {
  const [history, setHistory] = useState<UrlRecord[]>([]);
  const [activeResult, setActiveResult] = useState<CreateUrlResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [statsShortCode, setStatsShortCode] = useState<string | null>(null);

  const shouldReduceMotion = useReducedMotion();

  // Load history from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('url_shortener_history');
    if (stored) {
      try {
        setHistory(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse local history', e);
      }
    }
  }, []);

  // Save history to localStorage whenever it changes
  const saveHistory = (updatedHistory: UrlRecord[]) => {
    setHistory(updatedHistory);
    localStorage.setItem('url_shortener_history', JSON.stringify(updatedHistory));
  };

  const handleShortenSubmit = async (data: CreateUrlRequest) => {
    setIsLoading(true);
    setError(null);
    setActiveResult(null);

    try {
      const response = await createShortUrl(data);
      setActiveResult(response);

      // Handle History De-duplication and Merge logic
      const existingIndex = history.findIndex((item) => item.shortCode === response.shortCode);
      let updatedHistory = [...history];

      if (existingIndex > -1) {
        // Exists: merge and move to top
        const existingRecord = history[existingIndex];
        const mergedRecord: UrlRecord = {
          ...response,
          // Preserve existing delete token if we have one and the API response doesn't provide one
          deleteToken: response.deleteToken || existingRecord.deleteToken,
        };
        updatedHistory.splice(existingIndex, 1);
        updatedHistory.unshift(mergedRecord);
      } else {
        // Fresh Insert
        const newRecord: UrlRecord = {
          shortCode: response.shortCode,
          shortUrl: response.shortUrl,
          originalUrl: response.originalUrl,
          createdAt: response.createdAt,
          expiresAt: response.expiresAt,
          deleteToken: response.deleteToken,
        };
        updatedHistory.unshift(newRecord);
      }

      saveHistory(updatedHistory);
    } catch (err: any) {
      setError({
        message: err.message || 'An unexpected error occurred.',
        status: err.status,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteLink = async (shortCode: string, deleteToken: string) => {
    try {
      await deleteShortUrl(shortCode, deleteToken);
      
      // Remove from history
      const updatedHistory = history.filter((item) => item.shortCode !== shortCode);
      saveHistory(updatedHistory);

      // If active result is the deleted one, clear it
      if (activeResult && activeResult.shortCode === shortCode) {
        setActiveResult(null);
      }
    } catch (err) {
      // Re-throw the original error unchanged so callers (e.g. HistoryList) can
      // inspect its type and status code (HttpError) vs. a true network failure (TypeError).
      throw err;
    }
  };

  const handleRemoveLocally = (shortCode: string) => {
    const updatedHistory = history.filter((item) => item.shortCode !== shortCode);
    saveHistory(updatedHistory);
    
    // If active result is the removed one, clear it
    if (activeResult && activeResult.shortCode === shortCode) {
      setActiveResult(null);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian text-cream flex flex-col justify-between selection:bg-volt selection:text-obsidian pb-12">
      {/* Top Header Row */}
      <header className="border-b border-gray-matte py-6 px-4 md:px-8">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-volt flex items-center justify-center rounded">
              <Terminal className="w-4 h-4 text-obsidian" />
            </div>
            <span className="font-display font-bold tracking-widest text-lg md:text-xl">
              SHORT.CUT //
            </span>
          </div>
          <span className="text-[10px] font-mono text-cream-dark border border-gray-matte px-2.5 py-1 rounded bg-obsidian-card">
            v1.0.0_STABLE
          </span>
        </div>
      </header>

      {/* Main Core View */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-12 md:py-20 flex flex-col space-y-12">
        {/* Hero Section */}
        <section className="text-left max-w-3xl space-y-4">
          <motion.h1 
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="font-display text-4xl md:text-6xl font-bold uppercase tracking-tight text-cream leading-[1.05]"
          >
            Smarter Links.<br />
            <span className="text-volt">Zero Slop.</span>
          </motion.h1>
          <motion.p 
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="font-sans text-base md:text-lg text-cream-muted leading-relaxed"
          >
            A high-fidelity URL shortener engineered for designers and developers. 
            All links are stored locally in your browser memory for immediate, secure management.
          </motion.p>
        </section>

        {/* Console Action Panel */}
        <section className="space-y-6">
          <UrlForm onSubmit={handleShortenSubmit} isLoading={isLoading} />

          {/* Error Display Drawer */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden w-full max-w-2xl mx-auto"
              >
                <div className="bg-vermilion/5 border border-vermilion/30 rounded-lg p-5 font-mono text-left flex items-start gap-4">
                  <div className="p-2 bg-vermilion/15 border border-vermilion/30 rounded text-vermilion shrink-0">
                    <AlertTriangle className="w-5 h-5 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs uppercase font-bold text-vermilion">
                      Console Error {error.status ? `[HTTP_${error.status}]` : '[ERR_CONN]'}
                    </h3>
                    <p className="text-xs text-cream leading-relaxed font-semibold">
                      {error.message}
                    </p>
                    <p className="text-[10px] text-cream-dark">
                      {error.status === 429 
                        ? 'System cooldown: Rate limits prevent excessive queries. Please try again shortly.'
                        : 'Review the endpoint criteria or verify connection status and try again.'}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Ticket Reveal Area */}
          <AnimatePresence>
            {activeResult && (
              <ResultCard key={activeResult.shortCode} result={activeResult} />
            )}
          </AnimatePresence>
        </section>

        {/* History Area */}
        <section>
          <HistoryList 
            history={history} 
            onShowStats={setStatsShortCode} 
            onDelete={handleDeleteLink} 
            onRemoveLocally={handleRemoveLocally}
          />
        </section>
      </main>

      {/* Analytics Modal Portal Overlay */}
      <AnimatePresence>
        {statsShortCode && (
          <StatsModal 
            shortCode={statsShortCode} 
            onClose={() => setStatsShortCode(null)} 
          />
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-6xl w-full mx-auto border-t border-gray-matte pt-8 px-4 md:px-8 mt-16 text-left flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-[10px] font-mono text-cream-dark">
        <span>© {new Date().getFullYear()} SHORT.CUT INC. ALL RIGHTS RESERVED.</span>
        <span>DESIGNED WITH SYSTEMIC PRECISION. NO COOKIES. LOCAL STORAGE PERSISTENCE ONLY.</span>
      </footer>
    </div>
  );
}

export default App;
