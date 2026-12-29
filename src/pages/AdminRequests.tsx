import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { apiUrl } from '../lib/api';
import {
  formatEgp,
  getRequestStatusMeta,
  REQUEST_STATUS_META,
  REQUEST_STATUS_OPTIONS,
  type AdminQuoteRequestResponse,
  type RequestStatus,
} from '../lib/store';

type AdminRequestsProps = {
  user: { id: number; name: string; email: string; is_admin?: boolean } | null;
};

const STATUS_FILTERS: Array<{ value: 'all' | RequestStatus; label: string }> = [
  { value: 'all', label: 'All' },
  ...REQUEST_STATUS_OPTIONS.map((status) => ({
    value: status,
    label: REQUEST_STATUS_META[status].label,
  })),
];

function formatSubmittedAt(value: string): string {
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).toLocaleString('en-US');
}

export default function AdminRequests({ user }: AdminRequestsProps) {
  const [requests, setRequests] = useState<AdminQuoteRequestResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [draftStatuses, setDraftStatuses] = useState<Record<number, RequestStatus>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Record<number, { type: 'success' | 'error'; text: string }>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadRequests(selectedStatus: 'all' | RequestStatus = statusFilter) {
    if (!user?.is_admin) return;
    setIsLoading(true);
    setError('');
    try {
      const query = selectedStatus === 'all' ? '' : `?status=${encodeURIComponent(selectedStatus)}`;
      const response = await fetch(apiUrl(`/admin/requests${query}`), {
        credentials: 'include',
      });
      if (!response.ok) {
        if (response.status === 403) {
          setError('Admin access is required to view all quote requests.');
        } else {
          setError('Could not load quote requests. Please try again.');
        }
        return;
      }
      const data: AdminQuoteRequestResponse[] = await response.json();
      setRequests(data);
      const nextDrafts: Record<number, RequestStatus> = {};
      for (const req of data) {
        const normalized = req.status.trim().toLowerCase() as RequestStatus;
        nextDrafts[req.id] = REQUEST_STATUS_OPTIONS.includes(normalized) ? normalized : 'pending';
      }
      setDraftStatuses(nextDrafts);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (user?.is_admin) {
      loadRequests(statusFilter);
    }
  }, [user?.id, user?.is_admin, statusFilter]);

  async function handleStatusUpdate(requestId: number) {
    const nextStatus = draftStatuses[requestId];
    if (!nextStatus) return;

    setSavingId(requestId);
    setFeedback((prev) => {
      const updated = { ...prev };
      delete updated[requestId];
      return updated;
    });

    try {
      const response = await fetch(apiUrl(`/admin/requests/${requestId}/status`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: nextStatus }),
      });
      const result: AdminQuoteRequestResponse & { detail?: string } = await response.json();
      if (!response.ok) {
        setFeedback((prev) => ({
          ...prev,
          [requestId]: {
            type: 'error',
            text: result.detail ?? 'Could not update status.',
          },
        }));
        return;
      }

      if (statusFilter !== 'all' && result.status !== statusFilter) {
        setRequests((prev) => prev.filter((req) => req.id !== requestId));
      } else {
        setRequests((prev) => prev.map((req) => (req.id === requestId ? result : req)));
      }
      setFeedback((prev) => ({
        ...prev,
        [requestId]: {
          type: 'success',
          text: result.message ?? `Status updated to ${result.status}.`,
        },
      }));
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [requestId]: {
          type: 'error',
          text: 'Could not reach the server. Please try again.',
        },
      }));
    } finally {
      setSavingId(null);
    }
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">Admin quote requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">Log in with an admin account to manage quote requests.</p>
            <Link
              to="/login?next=/admin/requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              Log in
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (!user.is_admin) {
    return (
      <section className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-rose-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">Admin access required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">
              Your account ({user.email}) does not have permission to manage all quote requests.
            </p>
            <Link
              to="/my-requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              View my requests
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 md:px-6 py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-sm font-medium text-primary">Admin Panel</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-dark">Manage quote requests</h1>
          <p className="mt-2 text-sm text-slate-600">
            Review incoming customer requests and update their status.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadRequests(statusFilter)}>
          Refresh
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((filter) => {
          const active = statusFilter === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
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

      {isLoading && (
        <p className="mt-8 text-slate-600" role="status">
          Loading quote requests...
        </p>
      )}

      {!isLoading && error && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => loadRequests(statusFilter)}>
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !error && requests.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-slate-700 font-medium">
            {statusFilter === 'all'
              ? 'No quote requests have been submitted yet.'
              : `No ${REQUEST_STATUS_META[statusFilter].label.toLowerCase()} requests found.`}
          </p>
        </div>
      )}

      {!isLoading && !error && requests.length > 0 && (
        <div className="mt-8 space-y-5">
          {requests.map((request) => {
            const statusMeta = getRequestStatusMeta(request.status);
            const selectedStatus = draftStatuses[request.id] ?? (request.status as RequestStatus);
            const rowFeedback = feedback[request.id];
            const isDirty = selectedStatus !== request.status;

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
                  <p className="text-sm text-slate-700">
                    <span className="font-medium">{request.user_name}</span>{' '}
                    <span className="text-slate-500">({request.user_email})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Submitted {formatSubmittedAt(request.created_at)}
                  </p>
                </CardHeader>

                <CardContent className="space-y-4">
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
                          <span className="font-semibold text-slate-700">Phone:</span>{' '}
                          {request.phone}
                        </p>
                      )}
                      {request.notes && (
                        <p>
                          <span className="font-semibold text-slate-700">Notes:</span>{' '}
                          {request.notes}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200 pt-4">
                    <div>
                      <p className="text-xs text-slate-500">Estimated monthly total</p>
                      <p className="text-lg font-bold text-dark">
                        {formatEgp(request.estimated_monthly_egp)} / mo
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`status-${request.id}`} className="sr-only">
                        Status for request #{request.id}
                      </label>
                      <select
                        id={`status-${request.id}`}
                        value={selectedStatus}
                        onChange={(event) =>
                          setDraftStatuses((prev) => ({
                            ...prev,
                            [request.id]: event.target.value as RequestStatus,
                          }))
                        }
                        className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary"
                      >
                        {REQUEST_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {REQUEST_STATUS_META[status].label}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        disabled={!isDirty}
                        isLoading={savingId === request.id}
                        onClick={() => handleStatusUpdate(request.id)}
                      >
                        Update status
                      </Button>
                    </div>
                  </div>

                  {rowFeedback && (
                    <p
                      className={
                        rowFeedback.type === 'success'
                          ? 'text-xs font-medium text-emerald-700'
                          : 'text-xs font-medium text-red-600'
                      }
                      role={rowFeedback.type === 'error' ? 'alert' : 'status'}
                    >
                      {rowFeedback.text}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
