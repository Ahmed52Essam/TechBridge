import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { apiUrl } from '../lib/api';
import {
  formatEgp,
  getCategoryLabel,
  MAX_ITEM_QUANTITY,
  type CartItem,
  type Product,
  type QuoteRequestResponse,
} from '../lib/store';

type CartProps = {
  user: { id: number; name: string; email: string } | null;
  cart: CartItem[];
  onUpdateQuantity: (productId: number, quantity: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
};

export default function Cart({
  user,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<QuoteRequestResponse | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      setIsLoading(true);
      setLoadError('');
      try {
        const response = await fetch(apiUrl('/products'), { credentials: 'include' });
        if (!response.ok) {
          if (active) setLoadError('Could not load product prices. Please try again.');
          return;
        }
        const data: Product[] = await response.json();
        if (active) setProducts(data);
      } catch {
        if (active) setLoadError('Could not reach the server. Please try again.');
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadProducts();
    return () => {
      active = false;
    };
  }, []);

  const productsById = useMemo(() => {
    const map = new Map<number, Product>();
    for (const product of products) {
      map.set(product.id, product);
    }
    return map;
  }, [products]);

  const resolvedItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = productsById.get(item.productId);
        if (!product) return null;
        return {
          product,
          quantity: item.quantity,
          lineTotal: product.monthly_price_egp * item.quantity,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, productsById]);

  const estimatedTotal = useMemo(() => {
    return resolvedItems.reduce((sum, entry) => sum + entry.lineTotal, 0);
  }, [resolvedItems]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || resolvedItems.length === 0) return;

    const form = new FormData(event.currentTarget);
    const payload = {
      items: resolvedItems.map((entry) => ({
        product_id: entry.product.id,
        quantity: entry.quantity,
      })),
      company_name: String(form.get('company_name') ?? ''),
      phone: String(form.get('phone') ?? ''),
      notes: String(form.get('notes') ?? ''),
    };

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const response = await fetch(apiUrl('/requests'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const result: QuoteRequestResponse & { detail?: string } = await response.json();
      if (!response.ok) {
        setSubmitError(result.detail ?? 'Could not submit your request. Please try again.');
        return;
      }
      setSubmittedRequest(result);
      onClearCart();
    } catch {
      setSubmitError('Could not reach the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submittedRequest) {
    return (
      <section className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-emerald-200 bg-white">
          <CardHeader>
            <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold">
              <CheckCircle2 className="h-5 w-5" />
              <span>Quote request #{submittedRequest.id} submitted</span>
            </div>
            <CardTitle className="mt-2 text-2xl text-dark">
              {submittedRequest.message ??
                'Request received! Our sales team will contact you to confirm your order.'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="divide-y divide-slate-100 text-sm">
              {submittedRequest.items.map((item) => (
                <li key={item.product_id} className="flex items-center justify-between py-2.5">
                  <span className="text-slate-700">
                    {item.quantity} × {item.product_name}
                  </span>
                  <span className="font-semibold text-dark">
                    {formatEgp(item.line_total_egp)} / mo
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
              <span className="text-sm font-medium text-slate-600">Estimated monthly total</span>
              <span className="text-xl font-bold text-dark">
                {formatEgp(submittedRequest.estimated_monthly_egp)} / mo
              </span>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/my-requests"
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
              >
                View my requests
              </Link>
              <Link
                to="/store"
                className="inline-flex h-10 items-center justify-center rounded-md border-2 border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:border-slate-300 transition-colors"
              >
                Back to store
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 md:px-6 py-12">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-dark">Your request cart</h1>
          <p className="mt-2 text-sm text-slate-600">
            Review your selected devices and submit a quote request. Final pricing is calculated on
            our server and confirmed by our sales team.
          </p>
        </div>
        <Link to="/store" className="text-sm font-semibold text-primary hover:underline shrink-0">
          Continue browsing
        </Link>
      </div>

      {isLoading && (
        <p className="mt-8 text-slate-600" role="status">
          Loading cart...
        </p>
      )}

      {!isLoading && loadError && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          {loadError}
        </div>
      )}

      {!isLoading && !loadError && resolvedItems.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <ShoppingCart className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-slate-700 font-medium">Your cart is empty.</p>
          <p className="mt-1 text-sm text-slate-500">
            Pick PC bundles or workstation laptops from the store to estimate your monthly cost.
          </p>
          <Link
            to="/store"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
          >
            Browse hardware
          </Link>
        </div>
      )}

      {!isLoading && !loadError && resolvedItems.length > 0 && (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {resolvedItems.map(({ product, quantity, lineTotal }) => (
              <Card key={product.id} className="border-slate-200 bg-white">
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-primary">
                      {getCategoryLabel(product.category)}
                    </p>
                    <h2 className="text-lg font-semibold text-dark">{product.name}</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {product.cpu} · {product.gpu} · {product.ram_gb} GB RAM
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      {formatEgp(product.monthly_price_egp)} / mo each
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="flex items-center rounded-md border border-slate-300">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${product.name}`}
                        onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                        className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold text-dark">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${product.name}`}
                        disabled={quantity >= MAX_ITEM_QUANTITY}
                        onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                        className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="w-28 text-end">
                      <p className="text-sm font-bold text-dark">{formatEgp(lineTotal)}</p>
                      <p className="text-xs text-slate-500">per month</p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${product.name}`}
                      onClick={() => onRemoveItem(product.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div>
            <Card className="border-slate-200 bg-white">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg text-dark">Estimated quote</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-4">
                  <span className="text-sm text-slate-600 whitespace-nowrap">Monthly estimate</span>
                  <span className="text-xl font-bold text-dark whitespace-nowrap">
                    {formatEgp(estimatedTotal)}
                    <span className="text-xs font-normal text-slate-500"> / mo</span>
                  </span>
                </div>

                {user ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <Input
                      id="company_name"
                      name="company_name"
                      label="Company name (optional)"
                      maxLength={120}
                      autoComplete="organization"
                    />
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      label="Phone number (optional)"
                      maxLength={40}
                      autoComplete="tel"
                    />
                    <div className="space-y-1.5">
                      <label htmlFor="notes" className="text-sm font-medium text-slate-700">
                        Notes (optional)
                      </label>
                      <textarea
                        id="notes"
                        name="notes"
                        rows={3}
                        maxLength={1000}
                        placeholder="Delivery location, preferred timeline, software needs..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-dark placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary"
                      />
                    </div>
                    <Button type="submit" className="w-full" isLoading={isSubmitting}>
                      Submit quote request
                    </Button>
                    {submitError && (
                      <p className="text-sm text-red-600" role="alert">
                        {submitError}
                      </p>
                    )}
                  </form>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600">
                      Sign in or create an account to submit your quote request. Your cart items
                      will stay saved while you log in.
                    </p>
                    <div className="flex flex-col gap-2">
                      <Link
                        to="/login?next=/cart"
                        className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
                      >
                        Log in to request quote
                      </Link>
                      <Link
                        to="/signup?next=/cart"
                        className="inline-flex h-10 w-full items-center justify-center rounded-md border-2 border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:border-slate-300 transition-colors"
                      >
                        Create an account
                      </Link>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </section>
  );
}
