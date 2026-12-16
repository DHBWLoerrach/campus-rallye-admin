import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireProfile, mockCreateClient } = vi.hoisted(() => ({
  mockRequireProfile: vi.fn(),
  mockCreateClient: vi.fn(),
}));

vi.mock('@/lib/require-profile', () => ({
  requireProfile: mockRequireProfile,
}));

vi.mock('@/lib/supabase', () => ({
  default: mockCreateClient,
}));

function createRallyeQuery(response: { data: unknown; error: unknown }) {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue(response),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  return query;
}

function createEqQuery(response: { data: unknown; error: unknown }) {
  const query = {
    select: vi.fn(),
    eq: vi.fn().mockResolvedValue(response),
  };
  query.select.mockReturnValue(query);
  return query;
}

function createPaginatedAnswersQuery(
  pages: Array<{ data: unknown; error: unknown }>
) {
  const rangeMock = vi.fn();
  pages.forEach((page) => {
    rangeMock.mockResolvedValueOnce(page);
  });

  const query = {
    select: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    range: rangeMock,
  };
  query.select.mockReturnValue(query);
  query.in.mockReturnValue(query);
  query.order.mockReturnValue(query);
  return query;
}

describe('getRallyeTeamsProgress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('rejects invalid rallye ids without querying Supabase', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(0);

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error('Expected validation to fail');
    }
    expect(result.error).toBe('Ungültige Rallye-ID');
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('fails when the rallye does not exist', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const rallyeQuery = createRallyeQuery({ data: null, error: null });
    mockCreateClient.mockResolvedValue({
      from: vi.fn(() => rallyeQuery),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(42);

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error('Expected missing rallye to fail');
    }
    expect(result.error).toBe('Rallye nicht gefunden');
  });

  it('returns team progress and normalizes array join results including empty arrays', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({
      data: [
        { question_id: 1, questions: [{ id: 1, type: 'knowledge' }] },
        { question_id: 2, questions: { id: 2, type: 'upload' } },
        // Empty join array must be ignored safely without throwing
        { question_id: 3, questions: [] },
      ],
      error: null,
    });
    const teamsQuery = createEqQuery({
      data: [
        {
          id: 10,
          name: 'Team Alpha',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:20:00.000Z',
        },
        {
          id: 11,
          name: 'Team Beta',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      error: null,
    });
    const teamAnswersQuery = createPaginatedAnswersQuery([
      {
        data: [
          {
            team_id: 10,
            question_id: 1,
            answer: 'Antwort',
            created_at: '2026-06-01T14:10:00.000Z',
          },
          {
            team_id: 10,
            question_id: 2,
            answer: '',
            created_at: '2026-06-01T14:19:00.000Z',
          },
          {
            team_id: 11,
            question_id: 1,
            answer: 'Antwort',
            created_at: '2026-06-01T14:15:00.000Z',
          },
        ],
        error: null,
      },
    ]);

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'rallyes') return rallyeQuery;
        if (table === 'rallye_questions') return rallyeQuestionsQuery;
        if (table === 'teams') return teamsQuery;
        if (table === 'team_answers') return teamAnswersQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result.success).toBe(true);
    if (!result.success || !result.data) {
      throw new Error('Expected teams progress to succeed');
    }

    expect(result.data.totalQuestions).toBe(2);
    expect(result.data.summary).toEqual({
      totalTeams: 2,
      finishedTeams: 1,
      finishedWithoutPhoto: 1,
      uploadPendingTeams: 1,
      inProgressTeams: 0,
    });
    expect(
      result.data.teams.map((t) => [t.teamName, t.status, t.uploadStatus])
    ).toEqual([
      ['Team Beta', 'upload_pending', 'pending'],
      ['Team Alpha', 'finished', 'skipped'],
    ]);
  });

  it('paginates team_answers beyond PostgREST 1,000-row limit', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const questions = Array.from({ length: 1001 }, (_, index) => ({
      question_id: index + 1,
      questions: { id: index + 1, type: 'knowledge' },
    }));
    const rallyeQuestionsQuery = createEqQuery({
      data: questions,
      error: null,
    });
    const teamsQuery = createEqQuery({
      data: [
        {
          id: 10,
          name: 'Team Groß',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      error: null,
    });

    const firstPage = Array.from({ length: 1000 }, (_, index) => ({
      team_id: 10,
      question_id: index + 1,
      answer: 'ok',
      created_at: '2026-06-01T14:10:00.000Z',
    }));
    const secondPage = [
      {
        team_id: 10,
        question_id: 1001,
        answer: 'ok',
        created_at: '2026-06-01T14:20:00.000Z',
      },
    ];
    const teamAnswersQuery = createPaginatedAnswersQuery([
      { data: firstPage, error: null },
      { data: secondPage, error: null },
    ]);

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'rallyes') return rallyeQuery;
        if (table === 'rallye_questions') return rallyeQuestionsQuery;
        if (table === 'teams') return teamsQuery;
        if (table === 'team_answers') return teamAnswersQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result.success).toBe(true);
    if (!result.success || !result.data) {
      throw new Error('Expected paginated progress to succeed');
    }
    expect(teamAnswersQuery.order).toHaveBeenCalledWith('id', {
      ascending: true,
    });
    expect(teamAnswersQuery.range).toHaveBeenNthCalledWith(1, 0, 999);
    expect(teamAnswersQuery.range).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(result.data.teams[0].answeredQuestions).toBe(1001);
    expect(result.data.teams[0].lastActivityAt).toBe(
      '2026-06-01T14:20:00.000Z'
    );
  });

  it('skips querying team_answers when the rallye has no teams yet', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({
      data: [{ question_id: 1, questions: { id: 1, type: 'knowledge' } }],
      error: null,
    });
    const teamsQuery = createEqQuery({ data: [], error: null });

    const fromMock = vi.fn((table: string) => {
      if (table === 'rallyes') return rallyeQuery;
      if (table === 'rallye_questions') return rallyeQuestionsQuery;
      if (table === 'teams') return teamsQuery;
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({ from: fromMock });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result.success).toBe(true);
    if (!result.success || !result.data) {
      throw new Error('Expected empty progress to succeed');
    }
    expect(result.data.teams).toEqual([]);
    expect(result.data.totalQuestions).toBe(1);
    expect(fromMock).not.toHaveBeenCalledWith('team_answers');
  });

  it('skips querying team_answers when the rallye has teams but no assigned questions', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({ data: [], error: null });
    const teamsQuery = createEqQuery({
      data: [
        {
          id: 10,
          name: 'Team Alpha',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      error: null,
    });

    const fromMock = vi.fn((table: string) => {
      if (table === 'rallyes') return rallyeQuery;
      if (table === 'rallye_questions') return rallyeQuestionsQuery;
      if (table === 'teams') return teamsQuery;
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({ from: fromMock });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result.success).toBe(true);
    if (!result.success || !result.data) {
      throw new Error('Expected progress without questions to succeed');
    }
    expect(result.data.totalQuestions).toBe(0);
    expect(result.data.teams).toHaveLength(1);
    expect(fromMock).not.toHaveBeenCalledWith('team_answers');
  });

  it('returns an error when checking the rallye fails', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const rallyeQuery = createRallyeQuery({
      data: null,
      error: { message: 'db down' },
    });
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => rallyeQuery) });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result).toEqual({
      success: false,
      error: 'Rallye konnte nicht geladen werden',
    });
    errorSpy.mockRestore();
  });

  it('returns an error when loading questions fails', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({
      data: null,
      error: { message: 'questions error' },
    });
    const teamsQuery = createEqQuery({ data: [], error: null });

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'rallyes') return rallyeQuery;
        if (table === 'rallye_questions') return rallyeQuestionsQuery;
        if (table === 'teams') return teamsQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result).toEqual({
      success: false,
      error: 'Fragen konnten nicht geladen werden',
    });
    errorSpy.mockRestore();
  });

  it('returns an error when loading teams fails', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({ data: [], error: null });
    const teamsQuery = createEqQuery({
      data: null,
      error: { message: 'teams error' },
    });

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'rallyes') return rallyeQuery;
        if (table === 'rallye_questions') return rallyeQuestionsQuery;
        if (table === 'teams') return teamsQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result).toEqual({
      success: false,
      error: 'Teams konnten nicht geladen werden',
    });
    errorSpy.mockRestore();
  });

  it('returns an error when loading team answers fails', async () => {
    mockRequireProfile.mockResolvedValue({ user_id: 'staff' });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const rallyeQuery = createRallyeQuery({ data: { id: 5 }, error: null });
    const rallyeQuestionsQuery = createEqQuery({
      data: [{ question_id: 1, questions: { id: 1, type: 'knowledge' } }],
      error: null,
    });
    const teamsQuery = createEqQuery({
      data: [
        {
          id: 10,
          name: 'Team Alpha',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      error: null,
    });
    const teamAnswersQuery = createPaginatedAnswersQuery([
      { data: null, error: { message: 'answers error' } },
    ]);

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'rallyes') return rallyeQuery;
        if (table === 'rallye_questions') return rallyeQuestionsQuery;
        if (table === 'teams') return teamsQuery;
        if (table === 'team_answers') return teamAnswersQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const { getRallyeTeamsProgress } = await import('./rallye-teams');
    const result = await getRallyeTeamsProgress(5);

    expect(result).toEqual({
      success: false,
      error: 'Team-Antworten konnten nicht geladen werden',
    });
    errorSpy.mockRestore();
  });
});
