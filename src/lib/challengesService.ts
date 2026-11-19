import { createClient } from '@/src/lib/supabase/client';
import { OFFICIAL_CHALLENGES } from '@/src/challenge/catalog';
import { Challenge } from '@/src/challenge/challenge';
import { customChallengeRowToChallenge, CustomChallengeRow } from './teacher/challengeManager';

/**
 * Busca os desafios publicados das turmas às quais o estudante pertence.
 * O RLS do Supabase em custom_challenges já filtra apenas os desafios
 * associados a turmas onde o usuário atual é membro ou criador.
 */
export async function fetchPublishedClassChallenges(
  supabaseClient?: ReturnType<typeof createClient>
): Promise<Challenge[]> {
  const supabase = supabaseClient || createClient();

  try {
    const { data, error } = await supabase
      .from('custom_challenges')
      .select('*')
      .eq('published', true)
      .order('created_at', { ascending: true });

    if (error || !data) {
      return [];
    }

    const startOrder = OFFICIAL_CHALLENGES.length + 1;
    return (data as CustomChallengeRow[]).map((row, idx) =>
      customChallengeRowToChallenge(row, startOrder + idx)
    );
  } catch {
    return [];
  }
}

/**
 * Busca um desafio pelo ID, verificando primeiro os desafios oficiais
 * e, se não encontrar e for um ID customizado (começa com "custom:"),
 * busca no Supabase em custom_challenges.
 */
export async function getChallengeByIdAsync(
  id: string,
  supabaseClient?: ReturnType<typeof createClient>
): Promise<Challenge | undefined> {
  const official = OFFICIAL_CHALLENGES.find((c) => c.id === id);
  if (official) return official;

  if (id.startsWith('custom:')) {
    const rawUuid = id.replace('custom:', '');
    const supabase = supabaseClient || createClient();
    try {
      const { data, error } = await supabase
        .from('custom_challenges')
        .select('*')
        .eq('id', rawUuid)
        .single();

      if (!error && data) {
        return customChallengeRowToChallenge(data as CustomChallengeRow, OFFICIAL_CHALLENGES.length + 1);
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}
