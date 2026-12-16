export type TeamProgressStatus = 'finished' | 'upload_pending' | 'in_progress';

export type TeamUploadStatus =
  'not_applicable' | 'uploaded' | 'skipped' | 'pending';

export type RallyeTeamProgressRow = {
  teamId: number;
  teamName: string;
  status: TeamProgressStatus;
  uploadStatus: TeamUploadStatus;
  answeredQuestions: number;
  totalQuestions: number;
  joinedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  lastActivityAt: string | null;
};

export type RallyeTeamsSummary = {
  totalTeams: number;
  finishedTeams: number;
  finishedWithoutPhoto: number;
  uploadPendingTeams: number;
  inProgressTeams: number;
};

export type RallyeTeamsProgress = {
  rallyeId: number;
  totalQuestions: number;
  hasUploadQuestion: boolean;
  loadedAt: string;
  summary: RallyeTeamsSummary;
  teams: RallyeTeamProgressRow[];
};

export type RallyeQuestionRef = {
  id: number;
  type: string;
};

export type TeamRecord = {
  id: number;
  name: string;
  created_at: string;
  play_time: string | null;
};

export type TeamAnswerRecord = {
  team_id: number;
  question_id: number;
  answer: string | null;
  created_at: string;
};

const STATUS_SORT_ORDER: Record<TeamProgressStatus, number> = {
  upload_pending: 0,
  in_progress: 1,
  finished: 2,
};

function parseTimestamp(value: string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function computeDurationMs(
  createdAt: string,
  playTime: string | null
): number | null {
  const start = parseTimestamp(createdAt);
  const end = parseTimestamp(playTime);
  if (start === null || end === null || end < start) {
    return null;
  }
  return end - start;
}

function latestTimestamp(
  first: string | null,
  second: string | null
): string | null {
  const firstMs = parseTimestamp(first);
  const secondMs = parseTimestamp(second);
  if (firstMs === null) return secondMs === null ? null : second;
  if (secondMs === null) return first;
  return secondMs >= firstMs ? second : first;
}

export function buildRallyeTeamsProgress(input: {
  rallyeId: number;
  questions: RallyeQuestionRef[];
  teams: TeamRecord[];
  answers: TeamAnswerRecord[];
  loadedAt: string;
}): RallyeTeamsProgress {
  const assignedQuestionIds = new Set<number>();
  const uploadQuestionIds = new Set<number>();

  for (const question of input.questions) {
    assignedQuestionIds.add(question.id);
    if (question.type === 'upload') {
      uploadQuestionIds.add(question.id);
    }
  }

  const totalQuestions = assignedQuestionIds.size;
  const hasUploadQuestion = uploadQuestionIds.size > 0;
  const regularQuestionCount = totalQuestions - uploadQuestionIds.size;

  const answersByTeam = new Map<number, TeamAnswerRecord[]>();
  for (const answer of input.answers) {
    if (!assignedQuestionIds.has(answer.question_id)) continue;
    const list = answersByTeam.get(answer.team_id);
    if (list) {
      list.push(answer);
    } else {
      answersByTeam.set(answer.team_id, [answer]);
    }
  }

  const rows: RallyeTeamProgressRow[] = input.teams.map((team) => {
    const teamAnswers = answersByTeam.get(team.id) ?? [];
    const answeredIds = new Set<number>();
    const answeredUploadIds = new Set<number>();
    const uploadedPhotoIds = new Set<number>();
    let regularAnsweredCount = 0;
    let lastAnswerAt: string | null = null;

    for (const answer of teamAnswers) {
      lastAnswerAt = latestTimestamp(lastAnswerAt, answer.created_at);

      if (!answeredIds.has(answer.question_id)) {
        answeredIds.add(answer.question_id);
        if (!uploadQuestionIds.has(answer.question_id)) {
          regularAnsweredCount += 1;
        }
      }

      if (uploadQuestionIds.has(answer.question_id)) {
        answeredUploadIds.add(answer.question_id);
        if ((answer.answer ?? '').trim().length > 0) {
          uploadedPhotoIds.add(answer.question_id);
        }
      }
    }

    // Team rallyes normally have at most one upload question (ADR-0006), but
    // counting against uploadQuestionIds.size keeps legacy multi-upload rallyes
    // accurate so one uploaded photo never masks a second still-open upload.
    const uploadStatus: TeamUploadStatus = !hasUploadQuestion
      ? 'not_applicable'
      : uploadedPhotoIds.size === uploadQuestionIds.size
        ? 'uploaded'
        : answeredUploadIds.size < uploadQuestionIds.size
          ? 'pending'
          : 'skipped';

    // The Rallye-App sets teams.play_time as soon as a team finishes, even when
    // the upload question was skipped. If play_time is still missing while all
    // regular questions have answers and an upload photo is still pending, the
    // team is likely at the upload step or ran into an upload problem.
    const isFinished = team.play_time !== null && team.play_time.trim() !== '';
    const status: TeamProgressStatus = isFinished
      ? 'finished'
      : hasUploadQuestion &&
          regularQuestionCount > 0 &&
          regularAnsweredCount >= regularQuestionCount &&
          uploadStatus === 'pending'
        ? 'upload_pending'
        : 'in_progress';

    return {
      teamId: team.id,
      teamName: team.name,
      status,
      uploadStatus,
      answeredQuestions: answeredIds.size,
      totalQuestions,
      joinedAt: team.created_at,
      finishedAt: isFinished ? team.play_time : null,
      durationMs: isFinished
        ? computeDurationMs(team.created_at, team.play_time)
        : null,
      lastActivityAt: latestTimestamp(
        lastAnswerAt,
        isFinished ? team.play_time : null
      ),
    };
  });

  rows.sort((a, b) => {
    const statusDiff =
      STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    if (
      a.status === 'in_progress' &&
      a.answeredQuestions !== b.answeredQuestions
    ) {
      return b.answeredQuestions - a.answeredQuestions;
    }
    const nameDiff = a.teamName.localeCompare(b.teamName, 'de', {
      sensitivity: 'base',
    });
    if (nameDiff !== 0) return nameDiff;
    return a.teamId - b.teamId;
  });

  const summary: RallyeTeamsSummary = {
    totalTeams: rows.length,
    finishedTeams: 0,
    finishedWithoutPhoto: 0,
    uploadPendingTeams: 0,
    inProgressTeams: 0,
  };

  for (const row of rows) {
    if (row.status === 'finished') {
      summary.finishedTeams += 1;
      if (row.uploadStatus === 'skipped' || row.uploadStatus === 'pending') {
        summary.finishedWithoutPhoto += 1;
      }
    } else if (row.status === 'upload_pending') {
      summary.uploadPendingTeams += 1;
    } else {
      summary.inProgressTeams += 1;
    }
  }

  return {
    rallyeId: input.rallyeId,
    totalQuestions,
    hasUploadQuestion,
    loadedAt: input.loadedAt,
    summary,
    teams: rows,
  };
}
