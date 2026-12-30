import { useState, type FormEvent } from 'react';
import { Bot, Check, ChevronDown, ChevronUp, RotateCcw, Send, ShoppingCart, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card, CardContent } from '../ui/Card';
import { apiUrl } from '../../lib/api';
import {
  AI_BUDDY_MAX_MESSAGE_LENGTH,
  buildAiBuddyHistory,
  formatEgp,
  type AiBuddyRecommendation,
  type AiBuddyResponse,
} from '../../lib/store';

type AiBuddyPanelProps = {
  onAddToCart: (productId: number, quantity: number) => void;
};

type ChatTurn = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: AiBuddyRecommendation[];
  estimatedMonthlyEgp?: number;
};

const STARTER_PROMPTS = [
  '3 laptops for AutoCAD engineers',
  '5 PCs for software developers',
  'Design & video editing team under 20,000 EGP/month',
];

export function AiBuddyPanel({ onAddToCart }: AiBuddyPanelProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [addedKey, setAddedKey] = useState<string | null>(null);

  async function sendMessage(rawMessage: string) {
    const trimmed = rawMessage.trim();
    if (!trimmed || isLoading) return;

    const history = buildAiBuddyHistory(turns);
    const userTurn: ChatTurn = {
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

      const assistantTurn: ChatTurn = {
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

  return (
    <Card className="mt-6 border-primary/20 bg-gradient-to-br from-slate-50 via-white to-sky-50/60 shadow-sm">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-dark">TechBridge AI Buddy</h2>
            <p className="text-xs text-slate-600">
              Tell us your team size, workload, or monthly budget (English or Arabic) for verified recommendations.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {turns.length > 0 && isOpen && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-dark"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-controls="ai-buddy-body"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-dark"
          >
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <CardContent id="ai-buddy-body" className="p-5 space-y-4">
          {turns.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => sendMessage(prompt)}
                  className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {turns.length > 0 && (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1" aria-live="polite">
              {turns.map((turn) => {
                const isUser = turn.role === 'user';
                const recs = turn.recommendations ?? [];
                const addAllKey = `${turn.id}-all`;

                return (
                  <div
                    key={turn.id}
                    className={isUser ? 'flex justify-end' : 'flex justify-start'}
                  >
                    <div
                      className={
                        isUser
                          ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-white'
                          : 'w-full max-w-[95%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-dark shadow-sm space-y-3'
                      }
                    >
                      {!isUser && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                          <Bot className="h-3.5 w-3.5" />
                          <span>AI Buddy</span>
                        </div>
                      )}
                      <p dir="auto" className="leading-relaxed whitespace-pre-wrap">
                        {turn.content}
                      </p>

                      {!isUser && recs.length > 0 && (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          {recs.map((rec) => {
                            const itemKey = `${turn.id}-${rec.product_id}`;
                            const isAdded = addedKey === itemKey;
                            return (
                              <div
                                key={rec.product_id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-dark">
                                    {rec.quantity} × {rec.product_name}
                                  </p>
                                  <p dir="auto" className="mt-0.5 text-xs text-slate-600">
                                    {rec.reason}
                                  </p>
                                  <p className="mt-1 text-xs font-medium text-slate-700">
                                    {formatEgp(rec.unit_price_egp)} / mo each ·{' '}
                                    <span className="font-bold text-dark">
                                      {formatEgp(rec.line_total_egp)} / mo
                                    </span>
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => handleAddSingle(turn.id, rec)}
                                  leftIcon={
                                    isAdded ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <ShoppingCart className="h-3.5 w-3.5" />
                                    )
                                  }
                                  className="shrink-0"
                                >
                                  {isAdded ? 'Added' : 'Add to cart'}
                                </Button>
                              </div>
                            );
                          })}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <p className="text-xs text-slate-600">
                              Verified estimate:{' '}
                              <span className="font-bold text-dark">
                                {formatEgp(turn.estimatedMonthlyEgp ?? 0)} / mo
                              </span>
                            </p>
                            {recs.length > 1 && (
                              <Button
                                size="sm"
                                variant="outline"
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
          )}

          {error && (
            <div
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="ai-buddy-input" className="sr-only">
              Describe your hardware needs
            </label>
            <input
              id="ai-buddy-input"
              type="text"
              dir="auto"
              value={input}
              maxLength={AI_BUDDY_MAX_MESSAGE_LENGTH}
              onChange={(event) => setInput(event.target.value)}
              placeholder="e.g. We have 4 graphic designers and 2 developers, prefer laptops..."
              className="h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-dark placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary"
            />
            <Button
              type="submit"
              isLoading={isLoading}
              disabled={!input.trim()}
              leftIcon={<Send className="h-4 w-4" />}
              className="shrink-0"
            >
              Ask AI Buddy
            </Button>
          </form>

          <p className="text-[11px] text-slate-500">
            Please don't share personal details (passwords, phone numbers, or emails). Recommendations
            and monthly EGP prices are always verified against our live catalog.
          </p>
        </CardContent>
      )}
    </Card>
  );
}
