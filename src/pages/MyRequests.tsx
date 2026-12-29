import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { apiUrl } from '../lib/api';
import { formatEgp, getRequestStatusMeta, type QuoteRequestResponse } from '../lib/store';

type MyRequestsProps = {
  user: { id: number; name: string; email: string } | null;
};

function formatSubmittedAt(value: string): string {
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).toLocaleString('en-US');
}

export default function MyRequests({ user }: MyRequestsProps) {
  const [requests, setRequests] = useState<QuoteRequestResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadRequests() {
    if (!user) return;
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/requests/me'), { credentials: 'include' });
      if (!response.ok) {
        setError('Could not load your quote requests. Please try again.');
        return;
      }
      const data: QuoteRequestResponse[] = await response.json();
      setRequests(data);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [user?.id]);

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">My quote requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">Log in to view your submitted hardware quote requests.</p>
            <Link
              to="/login?next=/my-requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              Log in
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-4 md:px-6 py-12">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-dark">My quote requests</h1>
          <p className="mt-2 text-sm text-slate-600">
            Track the hardware requests you've submitted to the TechBridge sales team.
          </p>
        </div>
        <Link
          to="/store"
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-dark transition-colors shrink-0"
        >
          New request
        </Link>
      </div>

      {isLoading && (
        <p className="mt-8 text-slate-600" role="status">
          Loading your requests...
        </p>
      )}

      {!isLoading && error && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadRequests}>
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !error && requests.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-slate-700 font-medium">You haven't submitted any quote requests yet.</p>
          <Link
            to="/store"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
          >
            Browse store
          </Link>
        </div>
      )}

      {!isLoading && !error && requests.length > 0 && (
        <div className="mt-8 space-y-5">
          {requests.map((request) => {
            const statusMeta = getRequestStatusMeta(request.status);
            return (
              <Card key={request.id} className="border-slate-200 bg-white">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-lg text-dark">Request #{request.id}</CardTitle>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                <p className="text-xs text-slate-500">
                  Submitted {formatSubmittedAt(request.created_at)}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="divide-y divide-slate-100 text-sm">
                  {request.items.map((item) => (
                    <li key={item.product_id} className="flex items-center justify-between py-2">
                      <span className="text-slate-700">
                        {item.quantity} × {item.product_name}{' '}
                        <span className="text-xs text-slate-500">
                          ({formatEgp(item.unit_price_egp)}/mo)
                        </span>
                      </span>
                      <span className="font-semibold text-dark">
                        {formatEgp(item.line_total_egp)} / mo
                      </span>
                    </li>
                  ))}
                </ul>

                {(request.company_name || request.phone || request.notes) && (
                  <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                    {request.company_name && (
                      <p>
                        <span className="font-semibold text-slate-700">Company:</span>{' '}
                        {request.company_name}
                      </p>
                    )}
                    {request.phone && (
                      <p>
                        <span className="font-semibold text-slate-700">Phone:</span> {request.phone}
                      </p>
                    )}
                    {request.notes && (
                      <p>
                        <span className="font-semibold text-slate-700">Notes:</span> {request.notes}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
                  <span className="text-sm text-slate-600">Estimated monthly total</span>
                  <span className="text-lg font-bold text-dark">
                    {formatEgp(request.estimated_monthly_egp)} / mo
                  </span>
                </div>
              </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
