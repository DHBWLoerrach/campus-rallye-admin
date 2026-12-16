import { notFound } from 'next/navigation';
import { getRallyeTeamsProgress } from '@/actions/rallye-teams';
import RallyeTeamsOverview from '@/components/rallyes/RallyeTeamsOverview';
import createClient from '@/lib/supabase';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function RallyeTeamsPage(props: PageProps) {
  const params = await props.params;
  const idStr = params.id;
  if (!/^\d+$/.test(idStr)) {
    notFound();
  }
  const rallyeId = Number(idStr);

  const supabase = await createClient();
  const { data: rallye, error } = await supabase
    .from('rallyes')
    .select('id')
    .eq('id', rallyeId)
    .maybeSingle();

  if (error || !rallye) {
    notFound();
  }

  const progressResult = await getRallyeTeamsProgress(rallyeId);

  return (
    <RallyeTeamsOverview
      rallyeId={rallyeId}
      initialData={
        progressResult.success ? (progressResult.data ?? null) : null
      }
      initialError={progressResult.success ? null : progressResult.error}
    />
  );
}
