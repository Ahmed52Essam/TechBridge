import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Laptop, Monitor, ShoppingCart, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../components/ui/Card';
import { apiUrl } from '../lib/api';
import {
  formatEgp,
  formatStorage,
  getCategoryLabel,
  getUseCaseLabel,
  MAX_ITEM_QUANTITY,
  type Product,
  type ProductCategory,
  type UseCase,
} from '../lib/store';
import Logo from '/TechBridgelogo.png';

type StoreProps = {
  cartCount: number;
  onAddToCart: (productId: number, quantity: number) => void;
  onOpenAiBuddy: () => void;
};

const CATEGORY_FILTERS: Array<{ value: 'all' | ProductCategory; label: string }> = [
  { value: 'all', label: 'All hardware' },
  { value: 'pc_bundle', label: 'PC Bundles' },
  { value: 'laptop_workstation', label: 'Laptop Workstations' },
];

const USE_CASE_FILTERS: Array<{ value: 'all' | UseCase; label: string }> = [
  { value: 'all', label: 'All workloads' },
  { value: 'cad', label: 'CAD' },
  { value: 'programming', label: 'Programming' },
  { value: 'graphic_design', label: 'Graphic Design' },
  { value: 'video_editing', label: 'Video Editing' },
];

export default function Store({ cartCount, onAddToCart, onOpenAiBuddy }: StoreProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [useCaseFilter, setUseCaseFilter] = useState<'all' | UseCase>('all');
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [addedId, setAddedId] = useState<number | null>(null);

  async function fetchProducts() {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/products'), { credentials: 'include' });
      if (!response.ok) {
        setError('Could not load hardware catalog. Please try again.');
        return;
      }
      const data: Product[] = await response.json();
      setProducts(data);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (categoryFilter !== 'all' && product.category !== categoryFilter) {
        return false;
      }
      if (
        useCaseFilter !== 'all' &&
        !product.use_cases.map((tag) => tag.toLowerCase()).includes(useCaseFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [products, categoryFilter, useCaseFilter]);

  function getQuantity(productId: number): number {
    return quantities[productId] ?? 1;
  }

  function setQuantity(productId: number, value: number) {
    const clamped = Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.floor(value) || 1));
    setQuantities((prev) => ({ ...prev, [productId]: clamped }));
  }

  function handleAdd(productId: number) {
    onAddToCart(productId, getQuantity(productId));
    setAddedId(productId);
    window.setTimeout(() => {
      setAddedId((current) => (current === productId ? null : current));
    }, 1500);
  }

  return (
    <section className="mx-auto max-w-6xl px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-primary">TechBridge Store</p>
          <h1 className="mt-1 text-3xl md:text-4xl font-bold tracking-tight text-dark">
            Hardware bundles & workstations
          </h1>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Browse PC bundles and workstation laptops priced monthly in EGP. Add the devices your
            team needs to your cart and submit a quote request—our sales team will confirm availability
            and final pricing.
          </p>
        </div>
        <Link
          to="/cart"
          className="inline-flex items-center justify-center gap-2 rounded-md border-2 border-slate-200 bg-white px-4 h-10 text-sm font-semibold text-dark hover:border-primary hover:text-primary transition-colors shrink-0 self-start md:self-auto"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Cart ({cartCount})</span>
        </Link>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-primary/20 bg-gradient-to-r from-sky-50/80 via-white to-indigo-50/60 px-4 py-3.5 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary via-sky-500 to-indigo-600 p-[2px] shrink-0">
            <div className="flex h-full w-full items-center justify-center rounded-full bg-white">
              <img src={Logo} alt="" className="h-5 w-5 object-contain" />
            </div>
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white"
            >
              <Sparkles className="h-2.5 w-2.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-dark">Not sure what to pick?</p>
            <p className="text-xs text-slate-600">
              TechBridge AI Buddy can recommend the right bundles for your team and budget.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={onOpenAiBuddy}
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          className="shrink-0 self-start sm:self-auto"
        >
          Ask AI Buddy
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
          {CATEGORY_FILTERS.map((filter) => {
            const active = categoryFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setCategoryFilter(filter.value)}
                className={
                  active
                    ? 'rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white'
                    : 'rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary'
                }
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by workload">
          {USE_CASE_FILTERS.map((filter) => {
            const active = useCaseFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setUseCaseFilter(filter.value)}
                className={
                  active
                    ? 'rounded-full bg-dark px-3.5 py-1 text-xs font-medium text-white'
                    : 'rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-400'
                }
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && (
        <p className="mt-10 text-slate-600" role="status">
          Loading hardware catalog...
        </p>
      )}

      {!isLoading && error && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={fetchProducts}>
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !error && filteredProducts.length === 0 && (
        <div className="mt-8 rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-slate-600">No hardware matches the selected filters.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setCategoryFilter('all');
              setUseCaseFilter('all');
            }}
          >
            Clear filters
          </Button>
        </div>
      )}

      {!isLoading && !error && filteredProducts.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const isLaptop = product.category === 'laptop_workstation';
            const justAdded = addedId === product.id;

            return (
              <Card key={product.id} className="flex flex-col border-slate-200 bg-white shadow-sm">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5 text-primary">
                      {isLaptop ? <Laptop className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                      {getCategoryLabel(product.category)}
                    </span>
                  </div>
                  <CardTitle className="mt-2 text-xl text-dark">{product.name}</CardTitle>
                  <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {product.use_cases.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {getUseCaseLabel(tag)}
                      </span>
                    ))}
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-4 text-xs">
                    <div>
                      <dt className="text-slate-500">CPU</dt>
                      <dd className="font-medium text-dark">{product.cpu}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">GPU</dt>
                      <dd className="font-medium text-dark">{product.gpu}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Memory</dt>
                      <dd className="font-medium text-dark">{product.ram_gb} GB RAM</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Storage</dt>
                      <dd className="font-medium text-dark">{formatStorage(product.storage_gb)}</dd>
                    </div>
                  </dl>
                </CardContent>

                <CardFooter className="flex flex-col items-stretch gap-3 border-t border-slate-100 pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-500">Estimated subscription</span>
                    <span className="text-lg font-bold text-dark">
                      {formatEgp(product.monthly_price_egp)}
                      <span className="text-xs font-normal text-slate-500"> / mo</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`qty-${product.id}`} className="sr-only">
                      Quantity for {product.name}
                    </label>
                    <input
                      id={`qty-${product.id}`}
                      type="number"
                      min={1}
                      max={MAX_ITEM_QUANTITY}
                      value={getQuantity(product.id)}
                      onChange={(event) => setQuantity(product.id, Number(event.target.value))}
                      className="h-10 w-20 rounded-md border border-slate-300 bg-white px-3 text-sm text-center font-medium text-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary"
                    />
                    <Button
                      className="flex-1"
                      onClick={() => handleAdd(product.id)}
                      leftIcon={justAdded ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
                    >
                      {justAdded ? 'Added' : 'Add to cart'}
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-8 text-xs text-slate-500">
        Prices shown are monthly estimates in EGP per device. Final quotes depend on team size,
        contract duration, and stock confirmation by our sales team.
      </p>
    </section>
  );
}
