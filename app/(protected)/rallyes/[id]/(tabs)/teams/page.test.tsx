import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RallyeTeamsPage from './page';

const { createClient, getRallyeTeamsProgress, notFound, rallyeQuery } =
  vi.hoisted(() => ({
    createClient: vi.fn(),
    getRallyeTeamsProgress: vi.fn(),
    notFound: vi.fn(() => {
      throw new Error('NEXT_NOT_FOUND');
    }),
    rallyeQuery: { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() },
  }));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('@/lib/supabase', () => ({ default: createClient }));
vi.mock('@/actions/rallye-teams', () => ({ getRallyeTeamsProgress }));

function renderPage(id = '5') {
  return RallyeTeamsPage({ params: Promise.resolve({ id }) }).then(render);
}

beforeEach(() => {
  vi.resetAllMocks();
  notFound.mockImplementation(() => {
    throw new Error('NEXT_NOT_FOUND');
  });
  rallyeQuery.select.mockReturnValue(rallyeQuery);
  rallyeQuery.eq.mockReturnValue(rallyeQuery);
  rallyeQuery.maybeSingle.mockResolvedValue({
    data: { id: 5 },
    error: null,
  });
  createClient.mockResolvedValue({ from: () => rallyeQuery });
});

describe('RallyeTeamsPage', () => {
  it('calls notFound for non-numeric rallye ids', async () => {
    await expect(renderPage('abc')).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
    expect(getRallyeTeamsProgress).not.toHaveBeenCalled();
  });

  it('calls notFound when the rallye does not exist', async () => {
    rallyeQuery.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(renderPage('5')).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });

  it('renders loaded team progress', async () => {
    getRallyeTeamsProgress.mockResolvedValue({
      success: true,
      data: {
        rallyeId: 5,
        totalQuestions: 4,
        hasUploadQuestion: true,
        loadedAt: '2026-06-01T12:30:00.000Z',
        summary: {
          totalTeams: 1,
          finishedTeams: 1,
          finishedWithoutPhoto: 1,
          uploadPendingTeams: 0,
          inProgressTeams: 0,
        },
        teams: [
          {
            teamId: 10,
            teamName: 'Team Alpha',
            status: 'finished',
            uploadStatus: 'skipped',
            answeredQuestions: 4,
            totalQuestions: 4,
            joinedAt: '2026-06-01T12:00:00.000Z',
            finishedAt: '2026-06-01T12:20:00.000Z',
            durationMs: 20 * 60 * 1000,
            lastActivityAt: '2026-06-01T12:20:00.000Z',
          },
        ],
      },
    });

    await renderPage('5');

    expect(screen.getByText('Team Alpha')).toBeInTheDocument();
    expect(screen.getByText('Fertig (ohne Foto)')).toBeInTheDocument();
  });

  it('renders the error banner when loading progress fails', async () => {
    getRallyeTeamsProgress.mockResolvedValue({
      success: false,
      error: 'Teams konnten nicht geladen werden',
    });

    await renderPage('5');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Teams konnten nicht geladen werden'
    );
  });
});
