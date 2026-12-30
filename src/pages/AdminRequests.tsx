import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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

const STATUS_FILTER_VALUES: Array<'all' | RequestStatus> = ['all', ...REQUEST_STATUS_OPTIONS];

function formatSubmittedAt(value: string, locale: string): string {
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).toLocaleString(locale);
}

export default function AdminRequests({ user }: AdminRequestsProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language.startsWith('ar');
  const dateLocale = isArabic ? 'ar-EG' : 'en-US';
  const [requests, setRequests] = useState<AdminQuoteRequestResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [draftStatuses, setDraftStatuses] = useState<Record<number, RequestStatus>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Record<number, { type: 'success' | 'error'; text: string }>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  async function loadRequests(selectedStatus: 'all' | RequestStatus = statusFilter) {
    if (!user?.is_admin) return;
    setIsLoading(true);
    setErrorText('');
    try {
      const query = selectedStatus === 'all' ? '' : `?status=${encodeURIComponent(selectedStatus)}`;
      const response = await fetch(apiUrl(`/admin/requests${query}`), {
        credentials: 'include',
      });
      if (!response.ok) {
        if (response.status === 403) {
          setErrorText(t('adminRequests.forbiddenError'));
        } else {
          setErrorText(t('adminRequests.loadError'));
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
      setErrorText(t('requests.networkError'));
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
            text: result.detail ?? t('adminRequests.updateError'),
          },
        }));
        return;
      }

      if (statusFilter !== 'all' && result.status !== statusFilter) {
        setRequests((prev) => prev.filter((req) => req.id !== requestId));
      } else {
        setRequests((prev) => prev.map((req) => (req.id === requestId ? result : req)));
      }
      const statusLabel = t(`statuses.${result.status.trim().toLowerCase()}`, {
        defaultValue: getRequestStatusMeta(result.status).label,
      });
      setFeedback((prev) => ({
        ...prev,
        [requestId]: {
          type: 'success',
          text: t('adminRequests.statusUpdated', { status: statusLabel }),
        },
      }));
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [requestId]: {
          type: 'error',
          text: t('requests.networkError'),
        },
      }));
    } finally {
      setSavingId(null);
    }
  }

  if (!user) {
    return (
      <section dir={isArabic ? 'rtl' : 'ltr'} className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">{t('adminRequests.signedOutTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">{t('adminRequests.signedOutDescription')}</p>
            <Link
              to="/login?next=/admin/requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              {t('requests.logIn')}
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (!user.is_admin) {
    return (
      <section dir={isArabic ? 'rtl' : 'ltr'} className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-rose-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">{t('adminRequests.forbiddenTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">
              {t('adminRequests.forbiddenDescription', { email: user.email })}
            </p>
            <Link
              to="/my-requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              {t('adminRequests.viewMyRequests')}
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section dir={isArabic ? 'rtl' : 'ltr'} className="mx-auto max-w-5xl px-4 md:px-6 py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-sm font-medium text-primary">{t('adminRequests.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-dark">
            {t('adminRequests.title')}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t('adminRequests.subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadRequests(statusFilter)}>
          {t('adminRequests.refresh')}
        </Button>
      </div>

      <div
        className="mt-6 flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t('adminRequests.filterStatusLabel')}
      >
        {STATUS_FILTER_VALUES.map((value) => {
          const active = statusFilter === value;
          const label =
            value === 'all'
              ? t('adminRequests.all')
              : t(`statuses.${value}`, { defaultValue: REQUEST_STATUS_META[value].label });
          return (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={
                active
                  ? 'rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-white'
                  : 'rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary'
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <p className="mt-8 text-slate-600" role="status">
          {t('adminRequests.loading')}
        </p>
      )}

      {!isLoading && errorText && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <p>{errorText}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => loadRequests(statusFilter)}>
            {t('requests.retry')}
          </Button>
        </div>
      )}

      {!isLoading && !errorText && requests.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-slate-700 font-medium">
            {statusFilter === 'all'
              ? t('adminRequests.emptyAll')
              : t('adminRequests.emptyFiltered', {
                  status: t(`statuses.${statusFilter}`, {
                    defaultValue: REQUEST_STATUS_META[statusFilter].label,
                  }),
                })}
          </p>
        </div>
      )}

      {!isLoading && !errorText && requests.length > 0 && (
        <div className="mt-8 space-y-5">
          {requests.map((request) => {
            const statusMeta = getRequestStatusMeta(request.status);
            const statusLabel = t(`statuses.${request.status.trim().toLowerCase()}`, {
              defaultValue: statusMeta.label,
            });
            const selectedStatus = draftStatuses[request.id] ?? (request.status as RequestStatus);
            const rowFeedback = feedback[request.id];
            const isDirty = selectedStatus !== request.status;

            return (
              <Card key={request.id} className="border-slate-200 bg-white">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-lg text-dark">
                      {t('requests.requestNumber', { id: request.id })}
                    </CardTitle>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">
                    <span className="font-medium" dir="auto">
                      {request.user_name}
                    </span>{' '}
                    <span className="text-slate-500" dir="ltr">
                      ({request.user_email})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {t('requests.submitted', {
                      date: formatSubmittedAt(request.created_at, dateLocale),
                    })}
                  </p>
                </CardHeader>

                <CardContent className="space-y-4">
                  <ul className="divide-y divide-slate-100 text-sm">
                    {request.items.map((item) => (
                      <li key={item.product_id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-slate-700">
                          <span dir="ltr">
                            {item.quantity} × {item.product_name}
                          </span>{' '}
                          <span className="text-xs text-slate-500">
                            (<span dir="ltr">{formatEgp(item.unit_price_egp)}</span>{' '}
                            {t('requests.perMonthShort')})
                          </span>
                        </span>
                        <span className="font-semibold text-dark whitespace-nowrap">
                          <span dir="ltr">{formatEgp(item.line_total_egp)}</span>{' '}
                          {t('requests.perMonth')}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {(request.company_name || request.phone || request.notes) && (
                    <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                      {request.company_name && (
                        <p>
                          <span className="font-semibold text-slate-700">
                            {t('requests.company')}
                          </span>{' '}
                          <span dir="auto">{request.company_name}</span>
                        </p>
                      )}
                      {request.phone && (
                        <p>
                          <span className="font-semibold text-slate-700">{t('requests.phone')}</span>{' '}
                          <span dir="ltr">{request.phone}</span>
                        </p>
                      )}
                      {request.notes && (
                        <p>
                          <span className="font-semibold text-slate-700">{t('requests.notes')}</span>{' '}
                          <span dir="auto">{request.notes}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200 pt-4">
                    <div>
                      <p className="text-xs text-slate-500">{t('requests.estimatedTotal')}</p>
                      <p className="text-lg font-bold text-dark whitespace-nowrap">
                        <span dir="ltr">{formatEgp(request.estimated_monthly_egp)}</span>{' '}
                        {t('requests.perMonth')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`status-${request.id}`} className="sr-only">
                        {t('adminRequests.statusLabel', { id: request.id })}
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
                            {t(`statuses.${status}`, {
                              defaultValue: REQUEST_STATUS_META[status].label,
                            })}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        disabled={!isDirty}
                        isLoading={savingId === request.id}
                        onClick={() => handleStatusUpdate(request.id)}
                      >
                        {t('adminRequests.updateStatus')}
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
