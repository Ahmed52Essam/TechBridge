import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Check, RotateCcw, Send, ShoppingCart, Sparkles, X } from 'lucide-react';
import { Button } from './Button';
import { apiUrl } from '../../lib/api';
import {
  AI_BUDDY_MAX_MESSAGE_LENGTH,
  buildAiBuddyHistory,
  formatEgp,
  loadAiBuddyTurns,
  saveAiBuddyTurns,
  type AiBuddyChatTurn,
  type AiBuddyRecommendation,
  type AiBuddyResponse,
} from '../../lib/store';
import Logo from '/TechBridgelogo.png';

type AiBuddyWidgetProps = {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onAddToCart: (productId: number, quantity: number) => void;
};

const TEASER_DISMISSED_KEY = 'techbridge_ai_buddy_teaser_dismissed_v1';

const STARTER_PROMPTS = [
  '3 laptops for AutoCAD engineers',
  '5 PCs for software developers',
  'Design & video editing team under 20,000 EGP/month',
];

function loadTeaserDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(TEASER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveTeaserDismissed(): void {
  try {
    window.sessionStorage.setItem(TEASER_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage errors in privacy mode.
  }
}

export function AiBuddyWidget({
  isOpen,
  onToggle,
  onClose,
  onAddToCart,
}: AiBuddyWidgetProps) {
  const [turns, setTurns] = useState<AiBuddyChatTurn[]>(() => loadAiBuddyTurns());
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const [isTeaserDismissed, setIsTeaserDismissed] = useState<boolean>(() => loadTeaserDismissed());
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    saveAiBuddyTurns(turns);
  }, [turns]);

  useEffect(() => {
    const container = chatScrollRef.current;
    if (container && isOpen) {
      container.scrollTop = container.scrollHeight;
    }
  }, [turns, isLoading, isOpen]);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const nextHeight = Math.min(textarea.scrollHeight, 112);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > 112 ? 'auto' : 'hidden';
  }, [input, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setIsTeaserDismissed(true);
      saveTeaserDismissed();
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  async function sendMessage(rawMessage: string) {
    const trimmed = rawMessage.trim();
    if (!trimmed || isLoading) return;

    const history = buildAiBuddyHistory(turns);
    const userTurn: AiBuddyChatTurn = {
      id: Date.now(),
      role: 'user',
      content: trimmed,
    };

    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(apiUrl('/ai-buddy/recommend'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed.slice(0, AI_BUDDY_MAX_MESSAGE_LENGTH),
          history,
        }),
      });

      const result: Partial<AiBuddyResponse> & { detail?: string } = await response.json();
      if (!response.ok || typeof result.reply !== 'string') {
        setTurns((prev) => prev.filter((turn) => turn.id !== userTurn.id));
        setInput(trimmed);
        setError(result.detail ?? 'TechBridge AI Buddy could not respond. Please try again.');
        return;
      }

      const assistantTurn: AiBuddyChatTurn = {
        id: Date.now() + 1,
        role: 'assistant',
        content: result.reply,
        recommendations: result.recommendations ?? [],
        estimatedMonthlyEgp: result.estimated_monthly_egp ?? 0,
      };
      setTurns((prev) => [...prev, assistantTurn]);
    } catch {
      setTurns((prev) => prev.filter((turn) => turn.id !== userTurn.id));
      setInput(trimmed);
      setError('Could not reach TechBridge AI Buddy. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(input);
  }

  function flashAdded(key: string) {
    setAddedKey(key);
    window.setTimeout(() => {
      setAddedKey((current) => (current === key ? null : current));
    }, 1500);
  }

  function handleAddSingle(turnId: number, rec: AiBuddyRecommendation) {
    onAddToCart(rec.product_id, rec.quantity);
    flashAdded(`${turnId}-${rec.product_id}`);
  }

  function handleAddAll(turnId: number, recs: AiBuddyRecommendation[]) {
    for (const rec of recs) {
      onAddToCart(rec.product_id, rec.quantity);
    }
    flashAdded(`${turnId}-all`);
  }

  function handleReset() {
    setTurns([]);
    setInput('');
    setError('');
  }

  function handleDismissTeaser() {
    setIsTeaserDismissed(true);
    saveTeaserDismissed();
  }

  return (
    <>
      {isOpen && (
        <section
          id="ai-buddy-window"
          role="dialog"
          aria-label="TechBridge AI Buddy chat"
          className="fixed bottom-40 right-4 sm:bottom-24 sm:right-24 z-50 flex w-[calc(100vw-2rem)] sm:w-[400px] max-h-[min(560px,calc(100vh-11rem))] sm:max-h-[min(600px,calc(100vh-7.5rem))] flex-col overflow-hidden rounded-2xl border border-primary/20 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-primary via-sky-600 to-indigo-600 px-4 py-3 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white p-1 shadow-sm shrink-0">
                <img src={Logo} alt="" className="h-6 w-6 object-contain" />
                <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 ring-2 ring-white">
                  <Sparkles className="h-2.5 w-2.5 text-white" aria-hidden="true" />
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold leading-tight truncate">TechBridge AI Buddy</h2>
                <p className="text-[11px] text-white/85 truncate">English &amp; Arabic hardware advisor</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 hover:bg-white/15 hover:text-white transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close TechBridge AI Buddy"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 hover:bg-white/15 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-50/70 to-white p-4 space-y-3"
            aria-live="polite"
          >
            {turns.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm">
                  <p className="font-medium text-dark">Not sure what to pick?</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Tell me your team size, workloads, or preferred form factor (PC vs. laptop) and
                    I&apos;ll recommend verified options from our catalog.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isLoading}
                      onClick={() => sendMessage(prompt)}
                      className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-primary hover:text-primary transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((turn) => {
              const isUser = turn.role === 'user';
              const recs = turn.recommendations ?? [];
              const addAllKey = `${turn.id}-all`;

              return (
                <div key={turn.id} className={isUser ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className={
                      isUser
                        ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-white selection:bg-white selection:text-primary'
                        : 'w-full max-w-[95%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-dark shadow-sm space-y-2.5'
                    }
                  >
                    {!isUser && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>AI Buddy</span>
                      </div>
                    )}
                    <p dir="auto" className="leading-relaxed whitespace-pre-wrap">
                      {turn.content}
                    </p>

                    {!isUser && recs.length > 0 && (
                      <div className="space-y-2 border-t border-slate-100 pt-2.5">
                        {recs.map((rec) => {
                          const itemKey = `${turn.id}-${rec.product_id}`;
                          const isAdded = addedKey === itemKey;
                          return (
                            <div
                              key={rec.product_id}
                              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2.5"
                            >
                              <div>
                                <p className="text-xs font-semibold text-dark">
                                  {rec.quantity} × {rec.product_name}
                                </p>
                                <p dir="auto" className="mt-0.5 text-[11px] text-slate-600 leading-snug">
                                  {rec.reason}
                                </p>
                                <p className="mt-1 text-[11px] font-medium text-slate-700">
                                  {formatEgp(rec.unit_price_egp)} / mo each ·{' '}
                                  <span className="font-bold text-dark">
                                    {formatEgp(rec.line_total_egp)} / mo
                                  </span>
                                </p>
                              </div>
                              <Button
                                size="sm"
                                className="w-full h-8 text-xs"
                                onClick={() => handleAddSingle(turn.id, rec)}
                                leftIcon={
                                  isAdded ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <ShoppingCart className="h-3.5 w-3.5" />
                                  )
                                }
                              >
                                {isAdded ? 'Added' : 'Add to cart'}
                              </Button>
                            </div>
                          );
                        })}

                        <div className="flex flex-col gap-2 pt-0.5">
                          <p className="text-[11px] text-slate-600">
                            Verified estimate:{' '}
                            <span className="font-bold text-dark">
                              {formatEgp(turn.estimatedMonthlyEgp ?? 0)} / mo
                            </span>
                          </p>
                          {recs.length > 1 && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full h-8 text-xs"
                              onClick={() => handleAddAll(turn.id, recs)}
                              leftIcon={
                                addedKey === addAllKey ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <ShoppingCart className="h-3.5 w-3.5" />
                                )
                              }
                            >
                              {addedKey === addAllKey ? 'Added all' : 'Add all recommended'}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <p className="text-xs text-slate-500" role="status">
                TechBridge AI Buddy is checking the catalog...
              </p>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white p-3 space-y-2 shrink-0">
            {error && (
              <div
                className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <label htmlFor="ai-buddy-input" className="sr-only">
                Describe your hardware needs
              </label>
              <textarea
                ref={inputRef}
                id="ai-buddy-input"
                rows={1}
                dir="auto"
                value={input}
                maxLength={AI_BUDDY_MAX_MESSAGE_LENGTH}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage(input);
                  }
                }}
                placeholder="Ask about PC bundles or laptops..."
                className="min-h-9 max-h-28 flex-1 resize-none overflow-hidden rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm leading-snug text-dark placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary focus-visible:bg-white"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send message to TechBridge AI Buddy"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white hover:bg-dark disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            <p className="text-[10px] text-slate-500 text-center">
              Avoid sharing personal info. Prices are verified against our live catalog.
            </p>
          </div>
        </section>
      )}

      {!isOpen && !isTeaserDismissed && (
        <div
          role="status"
          className="fixed bottom-[102px] right-[88px] z-50 max-w-[230px] rounded-2xl border border-primary/20 bg-white px-3.5 py-2.5 shadow-lg"
        >
          <button
            type="button"
            onClick={handleDismissTeaser}
            aria-label="Dismiss AI Buddy message"
            className="absolute -top-2 -left-2 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-100 hover:text-dark"
          >
            <X className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            className="text-left focus-visible:outline-none"
          >
            <p className="text-xs font-semibold text-dark leading-snug">
              Not sure what to pick?
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
              <span className="font-medium text-primary">TechBridge AI Buddy</span> can help you.
            </p>
          </button>
          <span
            aria-hidden="true"
            className="absolute -right-1.5 bottom-5 h-3 w-3 rotate-45 border-r border-t border-primary/20 bg-white"
          />
        </div>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-label={isOpen ? 'Close TechBridge AI Buddy' : 'Open TechBridge AI Buddy'}
        aria-expanded={isOpen}
        aria-controls="ai-buddy-window"
        className="fixed bottom-24 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary via-sky-500 to-indigo-600 p-[3px] shadow-lg hover:scale-105 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-dark"
      >
        <div className="relative flex h-full w-full items-center justify-center rounded-full bg-white">
          {isOpen ? (
            <X className="h-6 w-6 text-primary" aria-hidden="true" />
          ) : (
            <img src={Logo} alt="TechBridge AI Buddy" className="h-7 w-7 object-contain" />
          )}
        </div>
        {!isOpen && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow ring-2 ring-white"
          >
            <Sparkles className="h-3 w-3" />
          </span>
        )}
      </button>
    </>
  );
}
