import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { apiUrl } from '../lib/api';
import { formatEgp, getRequestStatusMeta, type QuoteRequestResponse } from '../lib/store';

type MyRequestsProps = {
  user: { id: number; name: string; email: string } | null;
};

function formatSubmittedAt(value: string, locale: string): string {
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).toLocaleString(locale);
}

export default function MyRequests({ user }: MyRequestsProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language.startsWith('ar');
  const dateLocale = isArabic ? 'ar-EG' : 'en-US';
  const [requests, setRequests] = useState<QuoteRequestResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<'loadError' | 'networkError' | ''>('');

  async function loadRequests() {
    if (!user) return;
    setIsLoading(true);
    setErrorKey('');
    try {
      const response = await fetch(apiUrl('/requests/me'), { credentials: 'include' });
      if (!response.ok) {
        setErrorKey('loadError');
        return;
      }
      const data: QuoteRequestResponse[] = await response.json();
      setRequests(data);
    } catch {
      setErrorKey('networkError');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [user?.id]);

  if (!user) {
    return (
      <section dir={isArabic ? 'rtl' : 'ltr'} className="mx-auto max-w-2xl px-4 md:px-6 py-12">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-2xl text-dark">{t('myRequests.title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600">{t('myRequests.signedOutDescription')}</p>
            <Link
              to="/login?next=/my-requests"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
            >
              {t('requests.logIn')}
            </Link>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section dir={isArabic ? 'rtl' : 'ltr'} className="mx-auto max-w-4xl px-4 md:px-6 py-12">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-dark">{t('myRequests.title')}</h1>
          <p className="mt-2 text-sm text-slate-600">{t('myRequests.subtitle')}</p>
        </div>
        <Link
          to="/store"
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-dark transition-colors shrink-0 whitespace-nowrap"
        >
          {t('myRequests.newRequest')}
        </Link>
      </div>

      {isLoading && (
        <p className="mt-8 text-slate-600" role="status">
          {t('myRequests.loading')}
        </p>
      )}

      {!isLoading && errorKey && (
        <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <p>{errorKey === 'networkError' ? t('requests.networkError') : t('myRequests.loadError')}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={loadRequests}>
            {t('requests.retry')}
          </Button>
        </div>
      )}

      {!isLoading && !errorKey && requests.length === 0 && (
        <div className="mt-10 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-slate-700 font-medium">{t('myRequests.empty')}</p>
          <Link
            to="/store"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-white hover:bg-dark transition-colors"
          >
            {t('myRequests.browseStore')}
          </Link>
        </div>
      )}

      {!isLoading && !errorKey && requests.length > 0 && (
        <div className="mt-8 space-y-5">
          {requests.map((request) => {
            const statusMeta = getRequestStatusMeta(request.status);
            const statusLabel = t(`statuses.${request.status.trim().toLowerCase()}`, {
              defaultValue: statusMeta.label,
            });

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
                  <p className="text-xs text-slate-500">
                    {t('requests.submitted', {
                      date: formatSubmittedAt(request.created_at, dateLocale),
                    })}
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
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

                  <div className="flex items-baseline justify-between gap-3 border-t border-slate-200 pt-3">
                    <span className="text-sm text-slate-600">{t('requests.estimatedTotal')}</span>
                    <span className="text-lg font-bold text-dark whitespace-nowrap">
                      <span dir="ltr">{formatEgp(request.estimated_monthly_egp)}</span>{' '}
                      {t('requests.perMonth')}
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
