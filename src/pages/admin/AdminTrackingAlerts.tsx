import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext1';
import { adminApi } from '@/lib/adminApi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OctagonAlert as AlertOctagon, Loader as Loader2, RefreshCw, CircleCheck as CheckCircle2, CircleAlert as AlertCircle, Eye } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';

interface TrackingAlert {
  id: number;
  order?: number;
  status: string;
  stop_reason?: string;
  driver_note?: string;
  driver_response_reason?: string;
  driver_response_note?: string;
  admin_attention: boolean;
  created_at: string;
}

const REASON_LABELS: Record<string, string> = {
  traffic: 'Traffic',
  vehicle_issue: 'Vehicle Issue',
  rest: 'Rest',
  extra_loading: 'Extra Loading',
  other: 'Other',
};

const formatDate = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return format(date, 'MMM dd, yyyy HH:mm');
};

const getStatusColor = (status?: string) => {
  switch ((status || '').toLowerCase()) {
    case 'resolved':
      return 'bg-success/10 text-success border-success/20';
    case 'open':
      return 'bg-warning/10 text-warning border-warning/20';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

export const AdminTrackingAlerts: React.FC = () => {
  const { language } = useLanguage();
  const [alerts, setAlerts] = useState<TrackingAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [orderFilter, setOrderFilter] = useState<string>('');
  const [attentionFilter, setAttentionFilter] = useState<string>('all');
  const [selectedAlert, setSelectedAlert] = useState<TrackingAlert | null>(null);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [summary, setSummary] = useState<{ total: number; open: number; resolved: number; needs_attention: number } | null>(null);

  const translations = {
    en: {
      title: 'Tracking Alerts',
      subtitle: 'Monitor truck stop alerts and handle driver responses',
      columns: {
        id: 'ID',
        order: 'Order',
        status: 'Status',
        stopReason: 'Stop Reason',
        driverResponse: 'Driver Response',
        adminAttention: 'Admin Attention',
        created: 'Created',
        actions: 'Actions',
      },
      filters: {
        status: 'Status',
        order: 'Order ID',
        attention: 'Admin Attention',
        all: 'All',
        needsAttention: 'Needs Attention',
        noAttention: 'No Attention',
      },
      details: 'Alert Details',
      resolve: 'Resolve Alert',
      resolving: 'Resolving...',
      close: 'Close',
      noAlerts: 'No tracking alerts found.',
      errorTitle: 'Unable to load alerts',
      errorMessage: 'We could not fetch tracking alerts from the backend.',
      retry: 'Retry',
      successTitle: 'Alert resolved',
      successMessage: 'The tracking alert was resolved successfully.',
      resolveError: 'Failed to resolve alert',
      summary: {
        total: 'Total',
        open: 'Open',
        resolved: 'Resolved',
        needsAttention: 'Needs Attention',
      },
      reason: 'Reason',
      note: 'Note',
      yes: 'Yes',
      no: 'No',
    },
    ar: {
      title: 'إنذارات التتبع',
      subtitle: 'مراقبة إنذارات توقف الشاحنة والتعامل مع ردود السائقين',
      columns: {
        id: 'المعرف',
        order: 'الطلب',
        status: 'الحالة',
        stopReason: 'سبب التوقف',
        driverResponse: 'رد السائق',
        adminAttention: 'انتباه الإدارة',
        created: 'تاريخ الإنشاء',
        actions: 'الإجراءات',
      },
      filters: {
        status: 'الحالة',
        order: 'معرف الطلب',
        attention: 'انتباه الإدارة',
        all: 'الكل',
        needsAttention: 'يحتاج انتباه',
        noAttention: 'لا يحتاج',
      },
      details: 'تفاصيل الإنذار',
      resolve: 'حل الإنذار',
      resolving: 'جاري الحل...',
      close: 'إغلاق',
      noAlerts: 'لا توجد إنذارات تتبع.',
      errorTitle: 'تعذر تحميل الإنذارات',
      errorMessage: 'تعذر جلب إنذارات التتبع من الخادم.',
      retry: 'إعادة المحاولة',
      successTitle: 'تم حل الإنذار',
      successMessage: 'تم حل إنذار التتبع بنجاح.',
      resolveError: 'فشل حل الإنذار',
      summary: {
        total: 'الإجمالي',
        open: 'مفتوح',
        resolved: 'تم حله',
        needsAttention: 'يحتاج انتباه',
      },
      reason: 'السبب',
      note: 'ملاحظة',
      yes: 'نعم',
      no: 'لا',
    },
  };

  const t = translations[language];

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const filters: { status?: string; admin_attention?: boolean; order?: number } = {};
      if (statusFilter !== 'all') filters.status = statusFilter;
      if (attentionFilter === 'needs') filters.admin_attention = true;
      else if (attentionFilter === 'no') filters.admin_attention = false;
      if (orderFilter) filters.order = parseInt(orderFilter, 10);

      const [alertsRes, summaryRes] = await Promise.all([
        adminApi.getTrackingAlerts(filters),
        adminApi.getTrackingAlertsSummary(),
      ]);

      setAlerts(Array.isArray(alertsRes) ? alertsRes : alertsRes.results || []);
      setSummary(summaryRes);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      console.error('Failed to fetch tracking alerts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, attentionFilter, orderFilter]);

  const handleResolve = async (alert: TrackingAlert) => {
    if (!alert.id) return;
    setResolvingId(alert.id);
    try {
      await adminApi.resolveTrackingAlert(alert.id);
      setAlerts((prev) => prev.map((item) => (item.id === alert.id ? { ...item, status: 'resolved' } : item)));
      setSelectedAlert((prev) => (prev && prev.id === alert.id ? { ...prev, status: 'resolved' } : prev));
      toast({ title: t.successTitle, description: t.successMessage });
      void fetchData();
    } catch (err) {
      const message = err instanceof Error ? err.message : t.resolveError;
      toast({ title: t.resolveError, description: message, variant: 'destructive' });
    } finally {
      setResolvingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t.title}</h1>
          <p className="text-muted-foreground mt-1">{t.subtitle}</p>
        </div>
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-6 space-y-4">
            <div>
              <h3 className="font-semibold text-destructive">{t.errorTitle}</h3>
              <p className="text-sm text-muted-foreground mt-2">{t.errorMessage}</p>
            </div>
            <p className="text-sm text-destructive/80 break-all">{error}</p>
            <Button onClick={() => void fetchData()} className="gap-2">
              <RefreshCw className="w-4 h-4" />
              {t.retry}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t.title}</h1>
        <p className="text-muted-foreground mt-1">{t.subtitle}</p>
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{t.summary.total}</p>
              <p className="text-2xl font-bold">{summary.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{t.summary.open}</p>
              <p className="text-2xl font-bold">{summary.open}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{t.summary.resolved}</p>
              <p className="text-2xl font-bold">{summary.resolved}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{t.summary.needsAttention}</p>
              <p className="text-2xl font-bold text-warning">{summary.needs_attention}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap gap-4 items-end">
        <div className="space-y-1">
          <label className="text-sm font-medium">{t.filters.status}</label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.filters.all}</SelectItem>
              <SelectItem value="open">{language === 'ar' ? 'مفتوح' : 'Open'}</SelectItem>
              <SelectItem value="resolved">{language === 'ar' ? 'تم حله' : 'Resolved'}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">{t.filters.attention}</label>
          <Select value={attentionFilter} onValueChange={setAttentionFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.filters.all}</SelectItem>
              <SelectItem value="needs">{t.filters.needsAttention}</SelectItem>
              <SelectItem value="no">{t.filters.noAttention}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">{t.filters.order}</label>
          <input
            type="number"
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value)}
            placeholder={t.filters.order}
            className="w-32 h-10 px-3 rounded-md border border-input bg-background text-sm"
          />
        </div>

        <Button variant="outline" size="sm" onClick={() => void fetchData()} className="gap-2">
          <RefreshCw className="w-4 h-4" />
          {t.retry}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertOctagon className="w-5 h-5 text-warning" />
            {t.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {alerts.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">{t.noAlerts}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.columns.id}</TableHead>
                  <TableHead>{t.columns.order}</TableHead>
                  <TableHead>{t.columns.status}</TableHead>
                  <TableHead>{t.columns.stopReason}</TableHead>
                  <TableHead>{t.columns.driverResponse}</TableHead>
                  <TableHead>{t.columns.adminAttention}</TableHead>
                  <TableHead>{t.columns.created}</TableHead>
                  <TableHead className="text-right">{t.columns.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map((alert) => {
                  const isResolved = (alert.status || '').toLowerCase() === 'resolved';
                  return (
                    <TableRow key={alert.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setSelectedAlert(alert)}>
                      <TableCell className="font-medium">{alert.id}</TableCell>
                      <TableCell>{alert.order || '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getStatusColor(alert.status)}>
                          {alert.status || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{alert.stop_reason || '—'}</TableCell>
                      <TableCell>
                        {alert.driver_response_reason ? (
                          <div className="space-y-1">
                            <Badge variant="outline" className="text-xs">
                              {REASON_LABELS[alert.driver_response_reason] || alert.driver_response_reason}
                            </Badge>
                            {alert.driver_response_note && (
                              <p className="text-xs text-muted-foreground truncate max-w-xs">{alert.driver_response_note}</p>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        {alert.admin_attention ? (
                          <div className="flex items-center gap-1 text-warning">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-sm">{t.yes}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">{t.no}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(alert.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedAlert(alert); }}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          {!isResolved && (
                            <Button
                              size="sm"
                              variant="default"
                              disabled={resolvingId === alert.id}
                              onClick={(e) => { e.stopPropagation(); void handleResolve(alert); }}
                            >
                              {resolvingId === alert.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedAlert} onOpenChange={(open) => !open && setSelectedAlert(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-warning" />
              {t.details}
            </DialogTitle>
          </DialogHeader>

          {selectedAlert && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Badge variant="outline" className={getStatusColor(selectedAlert.status)}>
                  {selectedAlert.status}
                </Badge>
                {selectedAlert.admin_attention && (
                  <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                    {t.filters.needsAttention}
                  </Badge>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.id}</p>
                  <p className="font-medium">{selectedAlert.id}</p>
                </div>
                <div className="rounded-lg border p-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.order}</p>
                  <p className="font-medium">{selectedAlert.order || '—'}</p>
                </div>
                <div className="rounded-lg border p-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.created}</p>
                  <p className="font-medium">{formatDate(selectedAlert.created_at)}</p>
                </div>
                <div className="rounded-lg border p-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.adminAttention}</p>
                  <p className="font-medium">{selectedAlert.admin_attention ? t.yes : t.no}</p>
                </div>
              </div>

              {selectedAlert.stop_reason && (
                <div className="rounded-lg border p-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.stopReason}</p>
                  <p className="text-sm">{selectedAlert.stop_reason}</p>
                </div>
              )}

              {selectedAlert.driver_response_reason && (
                <div className="rounded-lg border p-4 space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">{t.columns.driverResponse}</p>
                  <Badge variant="outline">
                    {REASON_LABELS[selectedAlert.driver_response_reason] || selectedAlert.driver_response_reason}
                  </Badge>
                  {selectedAlert.driver_response_note && (
                    <p className="text-sm text-muted-foreground mt-2">{selectedAlert.driver_response_note}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            {selectedAlert && (selectedAlert.status || '').toLowerCase() !== 'resolved' && (
              <Button
                onClick={() => void handleResolve(selectedAlert)}
                disabled={resolvingId === selectedAlert?.id}
                className="gap-2"
              >
                {resolvingId === selectedAlert?.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {resolvingId === selectedAlert?.id ? t.resolving : t.resolve}
              </Button>
            )}
            <Button variant="outline" onClick={() => setSelectedAlert(null)}>
              {t.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
