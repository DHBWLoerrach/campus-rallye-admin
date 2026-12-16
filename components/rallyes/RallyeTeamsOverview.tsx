'use client';

import { useState, useTransition } from 'react';
import { RefreshCw } from 'lucide-react';
import { getRallyeTeamsProgress } from '@/actions/rallye-teams';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  RallyeTeamProgressRow,
  RallyeTeamsProgress,
} from '@/lib/rallye-teams';
import { cn } from '@/lib/utils';

interface RallyeTeamsOverviewProps {
  rallyeId: number;
  initialData: RallyeTeamsProgress | null;
  initialError?: string | null;
}

const BERLIN_TIME_FORMATTER = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Berlin',
});

function formatClockTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${BERLIN_TIME_FORMATTER.format(date)} Uhr`;
}

function formatDuration(durationMs: number | null): string | null {
  if (durationMs === null) return null;
  const totalMinutes = Math.round(durationMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `${hours} Std. ${minutes} Min.`;
  }
  return `${minutes} Min.`;
}

function formatRelativeAge(
  timestampIso: string,
  referenceIso: string
): string | null {
  const timestampMs = new Date(timestampIso).getTime();
  const referenceMs = new Date(referenceIso).getTime();
  if (Number.isNaN(timestampMs) || Number.isNaN(referenceMs)) return null;

  const diffMs = referenceMs - timestampMs;
  if (diffMs < 60_000) {
    return 'gerade eben';
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const days = Math.floor(hours / 24);
  if (days >= 1) {
    return days === 1 ? 'vor 1 Tag' : `vor ${days} Tagen`;
  }

  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return minutes > 0
      ? `vor ${hours} Std. ${minutes} Min.`
      : `vor ${hours} Std.`;
  }
  return `vor ${totalMinutes} Min.`;
}

function renderStatusBadge(row: RallyeTeamProgressRow) {
  if (row.status === 'finished') {
    const withoutPhoto =
      row.uploadStatus === 'skipped' || row.uploadStatus === 'pending';
    return (
      <Badge variant={withoutPhoto ? 'outline' : 'default'}>
        {withoutPhoto ? 'Fertig (ohne Foto)' : 'Fertig'}
      </Badge>
    );
  }

  if (row.status === 'upload_pending') {
    return (
      <Badge
        variant="outline"
        className="border-amber-500/50 bg-amber-50/70 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200"
      >
        Nur Foto offen
      </Badge>
    );
  }

  return <Badge variant="secondary">Unterwegs</Badge>;
}

function getUploadStatusLabel(row: RallyeTeamProgressRow): string {
  switch (row.uploadStatus) {
    case 'uploaded':
      return 'Hochgeladen';
    case 'skipped':
      return 'Übersprungen';
    case 'pending':
      // A finished team without an upload row is no longer waiting to upload.
      return row.status === 'finished' ? 'Kein Foto' : 'Offen';
    case 'not_applicable':
      return '—';
  }
}

function renderActivity(row: RallyeTeamProgressRow, loadedAt: string) {
  if (row.status === 'finished') {
    const finishedClock = formatClockTime(row.finishedAt);
    const duration = formatDuration(row.durationMs);
    return (
      <div className="flex flex-col">
        <span className="text-foreground">
          {finishedClock ? `Beendet ${finishedClock}` : 'Beendet'}
        </span>
        {duration && (
          <span className="text-xs text-muted-foreground">
            Spielzeit: {duration}
          </span>
        )}
      </div>
    );
  }

  if (row.lastActivityAt) {
    const activityClock = formatClockTime(row.lastActivityAt);
    const age = formatRelativeAge(row.lastActivityAt, loadedAt);
    return (
      <div className="flex flex-col">
        <span className="text-foreground">{activityClock ?? 'Aktiv'}</span>
        {age && <span className="text-xs text-muted-foreground">{age}</span>}
      </div>
    );
  }

  const joinedClock = formatClockTime(row.joinedAt);
  return (
    <div className="flex flex-col">
      <span className="text-muted-foreground">Noch keine Antwort</span>
      {joinedClock && (
        <span className="text-xs text-muted-foreground">
          Beigetreten {joinedClock}
        </span>
      )}
    </div>
  );
}

export default function RallyeTeamsOverview({
  rallyeId,
  initialData,
  initialError = null,
}: RallyeTeamsOverviewProps) {
  // Store manual refresh results keyed to the server-provided props so a
  // Next.js revalidation (e.g. phase change in RallyePhaseControls) supersedes
  // stale client state automatically without an effect.
  const [override, setOverride] = useState<{
    baseData: RallyeTeamsProgress | null;
    baseError: string | null;
    data: RallyeTeamsProgress | null;
    error: string | null;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasActiveOverride =
    override !== null &&
    override.baseData === initialData &&
    override.baseError === initialError;

  const data = hasActiveOverride ? override.data : initialData;
  const error = hasActiveOverride ? override.error : initialError;

  const handleRefresh = () => {
    const currentData = data;
    setOverride({
      baseData: initialData,
      baseError: initialError,
      data: currentData,
      error: null,
    });
    startTransition(async () => {
      try {
        const result = await getRallyeTeamsProgress(rallyeId);
        if (!result.success) {
          setOverride({
            baseData: initialData,
            baseError: initialError,
            data: currentData,
            error: result.error,
          });
          return;
        }
        setOverride({
          baseData: initialData,
          baseError: initialError,
          data: result.data ?? null,
          error: null,
        });
      } catch (err) {
        console.error('Error refreshing team progress:', err);
        setOverride({
          baseData: initialData,
          baseError: initialError,
          data: currentData,
          error: 'Teams konnten nicht geladen werden',
        });
      }
    });
  };

  const loadedTime = data ? formatClockTime(data.loadedAt) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {loadedTime ? `Stand: ${loadedTime}` : 'Team-Fortschritt'}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="cursor-pointer"
          onClick={handleRefresh}
          disabled={isPending}
        >
          <RefreshCw
            className={cn('h-4 w-4', isPending && 'animate-spin')}
            aria-hidden="true"
          />
          {isPending ? 'Aktualisiere…' : 'Aktualisieren'}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {data && data.teams.length === 0 ? (
        <section className="rounded-2xl border border-border/60 bg-muted/30 p-6 text-sm text-muted-foreground">
          Noch keine Teams beigetreten.
        </section>
      ) : data ? (
        <>
          <section
            aria-label="Fortschrittsübersicht"
            className={cn(
              'grid gap-3',
              data.hasUploadQuestion ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            )}
          >
            <div className="rounded-2xl border border-border/60 bg-card/80 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Fertig
              </p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {data.summary.finishedTeams} / {data.summary.totalTeams}
              </p>
              {data.summary.finishedWithoutPhoto > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {`davon ${data.summary.finishedWithoutPhoto} ohne Foto`}
                </p>
              )}
            </div>

            {data.hasUploadQuestion && (
              <div
                className={cn(
                  'rounded-2xl border p-4 shadow-sm',
                  data.summary.uploadPendingTeams > 0
                    ? 'border-amber-500/50 bg-amber-50/60 dark:bg-amber-900/20'
                    : 'border-border/60 bg-card/80'
                )}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Nur Foto offen
                </p>
                <p className="mt-1 text-2xl font-semibold text-foreground">
                  {data.summary.uploadPendingTeams}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Alle übrigen Fragen beantwortet
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-border/60 bg-card/80 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Unterwegs
              </p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {data.summary.inProgressTeams}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Noch Fragen offen
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border/60 bg-card/80 shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Fortschritt</TableHead>
                  {data.hasUploadQuestion && <TableHead>Foto</TableHead>}
                  <TableHead>Letzte Aktivität</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.teams.map((row) => {
                  const percent =
                    row.totalQuestions > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (row.answeredQuestions / row.totalQuestions) * 100
                          )
                        )
                      : 0;
                  return (
                    <TableRow key={row.teamId}>
                      <TableCell className="font-medium text-foreground">
                        {row.teamName}
                      </TableCell>
                      <TableCell>{renderStatusBadge(row)}</TableCell>
                      <TableCell>
                        {row.totalQuestions > 0 ? (
                          <div className="flex flex-col gap-1">
                            <span>
                              {row.answeredQuestions} / {row.totalQuestions}{' '}
                              Fragen
                            </span>
                            <div
                              aria-hidden="true"
                              className="h-1.5 w-28 overflow-hidden rounded-full bg-muted"
                            >
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">
                            Keine Fragen
                          </span>
                        )}
                      </TableCell>
                      {data.hasUploadQuestion && (
                        <TableCell className="text-muted-foreground">
                          {getUploadStatusLabel(row)}
                        </TableCell>
                      )}
                      <TableCell>
                        {renderActivity(row, data.loadedAt)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </section>
        </>
      ) : null}
    </div>
  );
}
