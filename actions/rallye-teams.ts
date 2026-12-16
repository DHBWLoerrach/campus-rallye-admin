'use server';

import createClient from '@/lib/supabase';
import { requireProfile } from '@/lib/require-profile';
import { fail, ok, type ActionResult } from '@/lib/action-result';
import { formatZodError, idSchema } from '@/lib/validation';
import {
  buildRallyeTeamsProgress,
  type RallyeQuestionRef,
  type RallyeTeamsProgress,
  type TeamAnswerRecord,
  type TeamRecord,
} from '@/lib/rallye-teams';

type RallyeQuestionJoinRow = {
  question_id: number;
  questions?: { id: number; type: string } | { id: number; type: string }[];
};

// PostgREST caps single responses at 1,000 rows by default; paginate in chunks
// ordered by primary key so large rallyes (teams * questions > 1,000) never
// lose answers silently.
const TEAM_ANSWERS_PAGE_SIZE = 1000;

export async function getRallyeTeamsProgress(
  rallyeId: number
): Promise<ActionResult<RallyeTeamsProgress>> {
  await requireProfile();
  const rallyeIdResult = idSchema.safeParse(rallyeId);
  if (!rallyeIdResult.success) {
    return fail('Ungültige Rallye-ID', formatZodError(rallyeIdResult.error));
  }

  const supabase = await createClient();
  const { data: existingRallye, error: rallyeError } = await supabase
    .from('rallyes')
    .select('id')
    .eq('id', rallyeIdResult.data)
    .maybeSingle();

  if (rallyeError) {
    console.error('Error checking rallye:', rallyeError);
    return fail('Rallye konnte nicht geladen werden');
  }

  if (!existingRallye) {
    return fail('Rallye nicht gefunden');
  }

  const [questionsRes, teamsRes] = await Promise.all([
    supabase
      .from('rallye_questions')
      .select('question_id, questions!inner(id, type)')
      .eq('rallye_id', rallyeIdResult.data),
    supabase
      .from('teams')
      .select('id, name, created_at, play_time')
      .eq('rallye_id', rallyeIdResult.data),
  ]);

  if (questionsRes.error) {
    console.error('Error fetching rallye questions:', questionsRes.error);
    return fail('Fragen konnten nicht geladen werden');
  }

  if (teamsRes.error) {
    console.error('Error fetching rallye teams:', teamsRes.error);
    return fail('Teams konnten nicht geladen werden');
  }

  const questions: RallyeQuestionRef[] = (
    (questionsRes.data ?? []) as RallyeQuestionJoinRow[]
  )
    .map((row) => {
      if (!row.questions) return null;
      return Array.isArray(row.questions)
        ? (row.questions[0] ?? null)
        : row.questions;
    })
    .filter((question): question is RallyeQuestionRef => question !== null);

  const teams = (teamsRes.data ?? []) as TeamRecord[];
  const teamIds = teams.map((team) => team.id);
  const questionIds = questions.map((question) => question.id);

  const answers: TeamAnswerRecord[] = [];
  if (teamIds.length > 0 && questionIds.length > 0) {
    for (let offset = 0; ; offset += TEAM_ANSWERS_PAGE_SIZE) {
      const { data: answerRows, error: answersError } = await supabase
        .from('team_answers')
        .select('team_id, question_id, answer, created_at')
        .in('team_id', teamIds)
        .in('question_id', questionIds)
        .order('id', { ascending: true })
        .range(offset, offset + TEAM_ANSWERS_PAGE_SIZE - 1);

      if (answersError) {
        console.error('Error fetching team answers:', answersError);
        return fail('Team-Antworten konnten nicht geladen werden');
      }

      const page = (answerRows ?? []) as TeamAnswerRecord[];
      answers.push(...page);
      if (page.length < TEAM_ANSWERS_PAGE_SIZE) {
        break;
      }
    }
  }

  return ok(
    buildRallyeTeamsProgress({
      rallyeId: rallyeIdResult.data,
      questions,
      teams,
      answers,
      loadedAt: new Date().toISOString(),
    })
  );
}
