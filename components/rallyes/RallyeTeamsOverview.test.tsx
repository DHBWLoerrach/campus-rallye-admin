import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RallyeTeamsProgress } from '@/lib/rallye-teams';
import RallyeTeamsOverview from './RallyeTeamsOverview';

const { mockGetRallyeTeamsProgress } = vi.hoisted(() => ({
  mockGetRallyeTeamsProgress: vi.fn(),
}));

vi.mock('@/actions/rallye-teams', () => ({
  getRallyeTeamsProgress: mockGetRallyeTeamsProgress,
}));

function buildSampleProgress(
  overrides: Partial<RallyeTeamsProgress> = {}
): RallyeTeamsProgress {
  return {
    rallyeId: 5,
    totalQuestions: 10,
    hasUploadQuestion: true,
    loadedAt: '2026-06-01T12:30:00.000Z',
    summary: {
      totalTeams: 4,
      finishedTeams: 2,
      finishedWithoutPhoto: 1,
      uploadPendingTeams: 1,
      inProgressTeams: 1,
    },
    teams: [
      {
        teamId: 3,
        teamName: 'Team Hängt',
        status: 'upload_pending',
        uploadStatus: 'pending',
        answeredQuestions: 9,
        totalQuestions: 10,
        joinedAt: '2026-06-01T12:00:00.000Z',
        finishedAt: null,
        durationMs: null,
        lastActivityAt: '2026-06-01T12:20:00.000Z',
      },
      {
        teamId: 4,
        teamName: 'Team Unterwegs',
        status: 'in_progress',
        uploadStatus: 'pending',
        answeredQuestions: 4,
        totalQuestions: 10,
        joinedAt: '2026-06-01T12:05:00.000Z',
        finishedAt: null,
        durationMs: null,
        lastActivityAt: '2026-06-01T12:29:30.000Z',
      },
      {
        teamId: 2,
        teamName: 'Team Aufgegeben',
        status: 'finished',
        uploadStatus: 'skipped',
        answeredQuestions: 10,
        totalQuestions: 10,
        joinedAt: '2026-06-01T12:00:00.000Z',
        finishedAt: '2026-06-01T12:22:00.000Z',
        durationMs: 22 * 60 * 1000,
        lastActivityAt: '2026-06-01T12:22:00.000Z',
      },
      {
        teamId: 1,
        teamName: 'Team Foto',
        status: 'finished',
        uploadStatus: 'uploaded',
        answeredQuestions: 10,
        totalQuestions: 10,
        joinedAt: '2026-06-01T12:00:00.000Z',
        finishedAt: '2026-06-01T12:25:00.000Z',
        durationMs: 25 * 60 * 1000,
        lastActivityAt: '2026-06-01T12:25:00.000Z',
      },
    ],
    ...overrides,
  };
}

describe('RallyeTeamsOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders summary counts, statuses, upload column, and activity details', () => {
    render(
      <RallyeTeamsOverview rallyeId={5} initialData={buildSampleProgress()} />
    );

    expect(screen.getByText('Stand: 14:30 Uhr')).toBeInTheDocument();
    expect(screen.getByText('2 / 4')).toBeInTheDocument();
    expect(screen.getByText('davon 1 ohne Foto')).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    // Header + 4 teams
    expect(rows).toHaveLength(5);

    const stuckRow = within(rows[1]);
    expect(stuckRow.getByText('Team Hängt')).toBeInTheDocument();
    expect(stuckRow.getByText('Nur Foto offen')).toBeInTheDocument();
    expect(stuckRow.getByText('9 / 10 Fragen')).toBeInTheDocument();
    expect(stuckRow.getByText('Offen')).toBeInTheDocument();
    expect(stuckRow.getByText('vor 10 Min.')).toBeInTheDocument();

    const activeRow = within(rows[2]);
    expect(activeRow.getByText('Team Unterwegs')).toBeInTheDocument();
    expect(activeRow.getByText('Unterwegs')).toBeInTheDocument();
    expect(activeRow.getByText('gerade eben')).toBeInTheDocument();

    const skippedRow = within(rows[3]);
    expect(skippedRow.getByText('Team Aufgegeben')).toBeInTheDocument();
    expect(skippedRow.getByText('Fertig (ohne Foto)')).toBeInTheDocument();
    expect(skippedRow.getByText('Übersprungen')).toBeInTheDocument();
    expect(skippedRow.getByText('Beendet 14:22 Uhr')).toBeInTheDocument();
    expect(skippedRow.getByText('Spielzeit: 22 Min.')).toBeInTheDocument();

    const finishedRow = within(rows[4]);
    expect(finishedRow.getByText('Team Foto')).toBeInTheDocument();
    expect(finishedRow.getByText('Fertig')).toBeInTheDocument();
    expect(finishedRow.getByText('Hochgeladen')).toBeInTheDocument();
  });

  it('shows "Kein Foto" instead of "Offen" when a finished team has no upload answer row', () => {
    const data = buildSampleProgress({
      summary: {
        totalTeams: 1,
        finishedTeams: 1,
        finishedWithoutPhoto: 1,
        uploadPendingTeams: 0,
        inProgressTeams: 0,
      },
      teams: [
        {
          teamId: 9,
          teamName: 'Team Ohne Zeile',
          status: 'finished',
          uploadStatus: 'pending',
          answeredQuestions: 9,
          totalQuestions: 10,
          joinedAt: '2026-06-01T12:00:00.000Z',
          finishedAt: '2026-06-01T12:18:00.000Z',
          durationMs: 18 * 60 * 1000,
          lastActivityAt: '2026-06-01T12:18:00.000Z',
        },
      ],
    });

    render(<RallyeTeamsOverview rallyeId={5} initialData={data} />);

    expect(screen.getByText('Fertig (ohne Foto)')).toBeInTheDocument();
    expect(screen.getByText('Kein Foto')).toBeInTheDocument();
    expect(screen.queryByText('Offen')).not.toBeInTheDocument();
  });

  it('hides photo column and "Nur Foto offen" card when the rallye has no upload question', () => {
    const data = buildSampleProgress({
      hasUploadQuestion: false,
      summary: {
        totalTeams: 1,
        finishedTeams: 0,
        finishedWithoutPhoto: 0,
        uploadPendingTeams: 0,
        inProgressTeams: 1,
      },
      teams: [
        {
          teamId: 1,
          teamName: 'Team Neu',
          status: 'in_progress',
          uploadStatus: 'not_applicable',
          answeredQuestions: 0,
          totalQuestions: 5,
          joinedAt: '2026-06-01T12:15:00.000Z',
          finishedAt: null,
          durationMs: null,
          lastActivityAt: null,
        },
      ],
    });

    render(<RallyeTeamsOverview rallyeId={5} initialData={data} />);

    expect(
      screen.queryByRole('columnheader', { name: 'Foto' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Nur Foto offen')).not.toBeInTheDocument();
    expect(screen.getByText('Noch keine Antwort')).toBeInTheDocument();
    expect(screen.getByText('Beigetreten 14:15 Uhr')).toBeInTheDocument();
  });

  it('renders an empty state when no teams have joined', () => {
    const data = buildSampleProgress({
      summary: {
        totalTeams: 0,
        finishedTeams: 0,
        finishedWithoutPhoto: 0,
        uploadPendingTeams: 0,
        inProgressTeams: 0,
      },
      teams: [],
    });

    render(<RallyeTeamsOverview rallyeId={5} initialData={data} />);

    expect(
      screen.getByText('Noch keine Teams beigetreten.')
    ).toBeInTheDocument();
  });

  it('reloads team progress when clicking Aktualisieren', async () => {
    const updated = buildSampleProgress({
      loadedAt: '2026-06-01T12:35:00.000Z',
      summary: {
        totalTeams: 1,
        finishedTeams: 1,
        finishedWithoutPhoto: 0,
        uploadPendingTeams: 0,
        inProgressTeams: 0,
      },
      teams: [
        {
          teamId: 1,
          teamName: 'Team Aktualisiert',
          status: 'finished',
          uploadStatus: 'uploaded',
          answeredQuestions: 10,
          totalQuestions: 10,
          joinedAt: '2026-06-01T12:00:00.000Z',
          finishedAt: '2026-06-01T12:34:00.000Z',
          durationMs: 34 * 60 * 1000,
          lastActivityAt: '2026-06-01T12:34:00.000Z',
        },
      ],
    });
    mockGetRallyeTeamsProgress.mockResolvedValue({
      success: true,
      data: updated,
    });

    render(
      <RallyeTeamsOverview rallyeId={5} initialData={buildSampleProgress()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }));

    expect(mockGetRallyeTeamsProgress).toHaveBeenCalledWith(5);
    expect(await screen.findByText('Team Aktualisiert')).toBeInTheDocument();
    expect(screen.getByText('Stand: 14:35 Uhr')).toBeInTheDocument();
  });

  it('keeps existing data visible and shows an alert when refreshing fails', async () => {
    mockGetRallyeTeamsProgress.mockResolvedValue({
      success: false,
      error: 'Teams konnten nicht geladen werden',
    });

    render(
      <RallyeTeamsOverview rallyeId={5} initialData={buildSampleProgress()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Teams konnten nicht geladen werden'
    );
    expect(screen.getByText('Team Hängt')).toBeInTheDocument();
  });

  it('keeps existing data visible and shows an alert when refreshing throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGetRallyeTeamsProgress.mockRejectedValue(new Error('Network down'));

    render(
      <RallyeTeamsOverview rallyeId={5} initialData={buildSampleProgress()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Teams konnten nicht geladen werden'
    );
    expect(screen.getByText('Team Hängt')).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it('updates displayed data when server revalidation provides new initialData', async () => {
    const refreshed = buildSampleProgress({
      loadedAt: '2026-06-01T12:35:00.000Z',
      teams: [
        {
          teamId: 1,
          teamName: 'Team Manuell',
          status: 'in_progress',
          uploadStatus: 'pending',
          answeredQuestions: 3,
          totalQuestions: 10,
          joinedAt: '2026-06-01T12:00:00.000Z',
          finishedAt: null,
          durationMs: null,
          lastActivityAt: '2026-06-01T12:34:00.000Z',
        },
      ],
    });
    mockGetRallyeTeamsProgress.mockResolvedValue({
      success: true,
      data: refreshed,
    });

    const { rerender } = render(
      <RallyeTeamsOverview rallyeId={5} initialData={buildSampleProgress()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aktualisieren' }));
    expect(await screen.findByText('Team Manuell')).toBeInTheDocument();

    const revalidated = buildSampleProgress({
      loadedAt: '2026-06-01T12:40:00.000Z',
      teams: [
        {
          teamId: 2,
          teamName: 'Team Revalidiert',
          status: 'finished',
          uploadStatus: 'uploaded',
          answeredQuestions: 10,
          totalQuestions: 10,
          joinedAt: '2026-06-01T12:00:00.000Z',
          finishedAt: '2026-06-01T12:39:00.000Z',
          durationMs: 39 * 60 * 1000,
          lastActivityAt: '2026-06-01T12:39:00.000Z',
        },
      ],
    });

    rerender(<RallyeTeamsOverview rallyeId={5} initialData={revalidated} />);

    expect(screen.getByText('Team Revalidiert')).toBeInTheDocument();
    expect(screen.queryByText('Team Manuell')).not.toBeInTheDocument();
  });

  it('formats multi-day inactivity in days instead of hours', () => {
    const data = buildSampleProgress({
      loadedAt: '2026-06-04T12:30:00.000Z',
      summary: {
        totalTeams: 2,
        finishedTeams: 0,
        finishedWithoutPhoto: 0,
        uploadPendingTeams: 0,
        inProgressTeams: 2,
      },
      teams: [
        {
          teamId: 1,
          teamName: 'Team Gestern',
          status: 'in_progress',
          uploadStatus: 'pending',
          answeredQuestions: 5,
          totalQuestions: 10,
          joinedAt: '2026-06-03T10:00:00.000Z',
          finishedAt: null,
          durationMs: null,
          lastActivityAt: '2026-06-03T11:00:00.000Z',
        },
        {
          teamId: 2,
          teamName: 'Team Alt',
          status: 'in_progress',
          uploadStatus: 'pending',
          answeredQuestions: 2,
          totalQuestions: 10,
          joinedAt: '2026-06-01T10:00:00.000Z',
          finishedAt: null,
          durationMs: null,
          lastActivityAt: '2026-06-01T12:00:00.000Z',
        },
      ],
    });

    render(<RallyeTeamsOverview rallyeId={5} initialData={data} />);

    expect(screen.getByText('vor 1 Tag')).toBeInTheDocument();
    expect(screen.getByText('vor 3 Tagen')).toBeInTheDocument();
  });
});
