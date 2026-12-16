import { describe, expect, it } from 'vitest';
import {
  buildRallyeTeamsProgress,
  type RallyeQuestionRef,
  type TeamAnswerRecord,
  type TeamRecord,
} from './rallye-teams';

const QUESTIONS_WITH_UPLOAD: RallyeQuestionRef[] = [
  { id: 1, type: 'knowledge' },
  { id: 2, type: 'multiple_choice' },
  { id: 3, type: 'upload' },
];

const LOADED_AT = '2026-06-01T14:30:00.000Z';

describe('buildRallyeTeamsProgress', () => {
  it('classifies finished (with and without photo), upload-pending, and in-progress teams', () => {
    const teams: TeamRecord[] = [
      {
        id: 1,
        name: 'Team Foto',
        created_at: '2026-06-01T14:00:00.000Z',
        play_time: '2026-06-01T14:25:00.000Z',
      },
      {
        id: 2,
        name: 'Team Aufgegeben',
        created_at: '2026-06-01T14:00:00.000Z',
        play_time: '2026-06-01T14:22:00.000Z',
      },
      {
        id: 3,
        name: 'Team Hängt',
        created_at: '2026-06-01T14:00:00.000Z',
        play_time: null,
      },
      {
        id: 4,
        name: 'Team Unterwegs',
        created_at: '2026-06-01T14:05:00.000Z',
        play_time: null,
      },
    ];

    const answers: TeamAnswerRecord[] = [
      // Team 1: finished with photo
      {
        team_id: 1,
        question_id: 1,
        answer: 'A',
        created_at: '2026-06-01T14:10:00.000Z',
      },
      {
        team_id: 1,
        question_id: 2,
        answer: 'B',
        created_at: '2026-06-01T14:18:00.000Z',
      },
      {
        team_id: 1,
        question_id: 3,
        answer: 'team-1.jpg',
        created_at: '2026-06-01T14:24:00.000Z',
      },
      // Team 2: finished after skipping upload ("Aufgeben" writes empty string)
      {
        team_id: 2,
        question_id: 1,
        answer: 'A',
        created_at: '2026-06-01T14:08:00.000Z',
      },
      {
        team_id: 2,
        question_id: 2,
        answer: '',
        created_at: '2026-06-01T14:15:00.000Z',
      },
      {
        team_id: 2,
        question_id: 3,
        answer: '',
        created_at: '2026-06-01T14:21:00.000Z',
      },
      // Team 3: all regular questions answered, upload missing, play_time not set
      {
        team_id: 3,
        question_id: 1,
        answer: 'A',
        created_at: '2026-06-01T14:09:00.000Z',
      },
      {
        team_id: 3,
        question_id: 2,
        answer: 'B',
        created_at: '2026-06-01T14:19:00.000Z',
      },
      // Team 4: still answering regular questions
      {
        team_id: 4,
        question_id: 1,
        answer: 'A',
        created_at: '2026-06-01T14:12:00.000Z',
      },
    ];

    const result = buildRallyeTeamsProgress({
      rallyeId: 7,
      questions: QUESTIONS_WITH_UPLOAD,
      teams,
      answers,
      loadedAt: LOADED_AT,
    });

    expect(result.totalQuestions).toBe(3);
    expect(result.hasUploadQuestion).toBe(true);
    expect(result.summary).toEqual({
      totalTeams: 4,
      finishedTeams: 2,
      finishedWithoutPhoto: 1,
      uploadPendingTeams: 1,
      inProgressTeams: 1,
    });

    // Sorted: upload_pending first, then in_progress, then finished (alphabetical)
    expect(result.teams.map((team) => team.teamName)).toEqual([
      'Team Hängt',
      'Team Unterwegs',
      'Team Aufgegeben',
      'Team Foto',
    ]);

    expect(result.teams[0]).toMatchObject({
      teamId: 3,
      status: 'upload_pending',
      uploadStatus: 'pending',
      answeredQuestions: 2,
      totalQuestions: 3,
      finishedAt: null,
      durationMs: null,
      lastActivityAt: '2026-06-01T14:19:00.000Z',
    });

    expect(result.teams[1]).toMatchObject({
      teamId: 4,
      status: 'in_progress',
      uploadStatus: 'pending',
      answeredQuestions: 1,
      totalQuestions: 3,
      lastActivityAt: '2026-06-01T14:12:00.000Z',
    });

    expect(result.teams[2]).toMatchObject({
      teamId: 2,
      status: 'finished',
      uploadStatus: 'skipped',
      answeredQuestions: 3,
      totalQuestions: 3,
      finishedAt: '2026-06-01T14:22:00.000Z',
      durationMs: 22 * 60 * 1000,
      lastActivityAt: '2026-06-01T14:22:00.000Z',
    });

    expect(result.teams[3]).toMatchObject({
      teamId: 1,
      status: 'finished',
      uploadStatus: 'uploaded',
      answeredQuestions: 3,
      totalQuestions: 3,
      durationMs: 25 * 60 * 1000,
      lastActivityAt: '2026-06-01T14:25:00.000Z',
    });
  });

  it('does not count finished teams as missing a photo when the rallye has no upload question', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 8,
      questions: [
        { id: 1, type: 'knowledge' },
        { id: 2, type: 'qr_code' },
      ],
      teams: [
        {
          id: 10,
          name: 'Team Eins',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:10:00.000Z',
        },
      ],
      answers: [
        {
          team_id: 10,
          question_id: 1,
          answer: 'ok',
          created_at: '2026-06-01T14:05:00.000Z',
        },
        {
          team_id: 10,
          question_id: 2,
          answer: 'qr',
          created_at: '2026-06-01T14:09:00.000Z',
        },
      ],
      loadedAt: LOADED_AT,
    });

    expect(result.hasUploadQuestion).toBe(false);
    expect(result.summary).toEqual({
      totalTeams: 1,
      finishedTeams: 1,
      finishedWithoutPhoto: 0,
      uploadPendingTeams: 0,
      inProgressTeams: 0,
    });
    expect(result.teams[0].uploadStatus).toBe('not_applicable');
  });

  it('ignores answers for questions not assigned to the rallye and orders in-progress teams by progress descending', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 9,
      questions: [
        { id: 1, type: 'knowledge' },
        { id: 2, type: 'knowledge' },
        { id: 3, type: 'knowledge' },
      ],
      teams: [
        {
          id: 1,
          name: 'Team Wenig',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
        {
          id: 2,
          name: 'Team Weit',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
        {
          id: 3,
          name: 'Team Neu',
          created_at: '2026-06-01T14:20:00.000Z',
          play_time: null,
        },
      ],
      answers: [
        // Unassigned question 999 must not inflate Team Wenig's progress
        {
          team_id: 1,
          question_id: 999,
          answer: 'old',
          created_at: '2026-06-01T14:02:00.000Z',
        },
        {
          team_id: 1,
          question_id: 1,
          answer: 'ok',
          created_at: '2026-06-01T14:05:00.000Z',
        },
        {
          team_id: 2,
          question_id: 1,
          answer: 'ok',
          created_at: '2026-06-01T14:04:00.000Z',
        },
        {
          team_id: 2,
          question_id: 2,
          answer: 'ok',
          created_at: '2026-06-01T14:08:00.000Z',
        },
      ],
      loadedAt: LOADED_AT,
    });

    expect(result.teams.map((t) => [t.teamName, t.answeredQuestions])).toEqual([
      ['Team Weit', 2],
      ['Team Wenig', 1],
      ['Team Neu', 0],
    ]);
    expect(result.teams[2].lastActivityAt).toBeNull();
  });

  it('keeps teams as in_progress when the rallye only contains an upload question and no photo was submitted yet', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 10,
      questions: [{ id: 3, type: 'upload' }],
      teams: [
        {
          id: 1,
          name: 'Team Solo',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      answers: [],
      loadedAt: LOADED_AT,
    });

    expect(result.teams[0].status).toBe('in_progress');
    expect(result.teams[0].uploadStatus).toBe('pending');
  });

  it('returns null duration when play_time precedes created_at, treats whitespace upload answers as skipped, and counts finished teams without an upload row in finishedWithoutPhoto', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 11,
      questions: QUESTIONS_WITH_UPLOAD,
      teams: [
        {
          id: 1,
          name: 'Team Whitespace',
          created_at: '2026-06-01T14:20:00.000Z',
          play_time: '2026-06-01T14:10:00.000Z',
        },
        {
          id: 2,
          name: 'Team Ohne Zeile',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:15:00.000Z',
        },
      ],
      answers: [
        {
          team_id: 1,
          question_id: 3,
          answer: '   ',
          created_at: '2026-06-01T14:09:00.000Z',
        },
      ],
      loadedAt: LOADED_AT,
    });

    const whitespaceTeam = result.teams.find((t) => t.teamId === 1);
    const noRowTeam = result.teams.find((t) => t.teamId === 2);

    expect(whitespaceTeam).toMatchObject({
      status: 'finished',
      uploadStatus: 'skipped',
      durationMs: null,
    });
    expect(noRowTeam).toMatchObject({
      status: 'finished',
      uploadStatus: 'pending',
    });
    expect(result.summary.finishedTeams).toBe(2);
    expect(result.summary.finishedWithoutPhoto).toBe(2);
  });

  it('uses teamId as a deterministic tiebreaker when team names match case-insensitively', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 12,
      questions: [{ id: 1, type: 'knowledge' }],
      teams: [
        {
          id: 30,
          name: 'alpha',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:10:00.000Z',
        },
        {
          id: 10,
          name: 'Alpha',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:12:00.000Z',
        },
        {
          id: 20,
          name: 'ALPHA',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: '2026-06-01T14:11:00.000Z',
        },
      ],
      answers: [],
      loadedAt: LOADED_AT,
    });

    expect(result.teams.map((t) => t.teamId)).toEqual([10, 20, 30]);
  });

  it('keeps uploadStatus pending in legacy rallyes with multiple upload questions until every upload question is answered', () => {
    const result = buildRallyeTeamsProgress({
      rallyeId: 13,
      questions: [
        { id: 1, type: 'knowledge' },
        { id: 2, type: 'upload' },
        { id: 3, type: 'upload' },
      ],
      teams: [
        {
          id: 1,
          name: 'Team Teilupload',
          created_at: '2026-06-01T14:00:00.000Z',
          play_time: null,
        },
      ],
      answers: [
        {
          team_id: 1,
          question_id: 1,
          answer: 'ok',
          created_at: '2026-06-01T14:05:00.000Z',
        },
        {
          team_id: 1,
          question_id: 2,
          answer: 'photo-1.jpg',
          created_at: '2026-06-01T14:10:00.000Z',
        },
      ],
      loadedAt: LOADED_AT,
    });

    expect(result.teams[0]).toMatchObject({
      status: 'upload_pending',
      uploadStatus: 'pending',
      answeredQuestions: 2,
      totalQuestions: 3,
    });
  });
});
