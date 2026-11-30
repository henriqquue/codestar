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
  supabaseClient?: ReturnType<typeof createClient>,
  demoClassIds?: string[]
): Promise<Challenge[]> {
  const supabase = supabaseClient || createClient();

  try {
    let rows: CustomChallengeRow[] = [];

    const { data, error } = demoClassIds === undefined
      ? await supabase
          .from('custom_challenges')
          .select('*')
          .eq('published', true)
          .order('created_at', { ascending: true })
      : { data: null, error: null };

    if (!error && data) {
      rows = data as CustomChallengeRow[];
    }

    // Carrega desafios demo se existirem localmente
    if (demoClassIds !== undefined && typeof window !== 'undefined') {
      try {
        const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
        if (demoChStr) {
          const demoChList: CustomChallengeRow[] = JSON.parse(demoChStr);
          const published = demoChList.filter((challenge) =>
            challenge.published &&
            challenge.class_id !== null &&
            (demoClassIds === undefined || demoClassIds.includes(challenge.class_id))
          );
          const existingIds = new Set(rows.map((r) => r.id));
          for (const pub of published) {
            if (!existingIds.has(pub.id)) {
              rows.push(pub);
            }
          }
        }
      } catch {
        // ignora
      }
    }

    const startOrder = OFFICIAL_CHALLENGES.length + 1;
    return rows.map((row, idx) =>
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
  supabaseClient?: ReturnType<typeof createClient>,
  allowDemoFallback = false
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
        .eq('published', true)
        .single();

      if (!error && data) {
        return customChallengeRowToChallenge(data as CustomChallengeRow, OFFICIAL_CHALLENGES.length + 1);
      }
    } catch {
      // continua para o fallback
    }

    if (allowDemoFallback && typeof window !== 'undefined') {
      try {
        const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
        if (demoChStr) {
          const demoChList: CustomChallengeRow[] = JSON.parse(demoChStr);
          const found = demoChList.find((c) => c.id === rawUuid);
          if (found) {
            return customChallengeRowToChallenge(found, OFFICIAL_CHALLENGES.length + 1);
          }
        }
      } catch {
        // ignora
      }
    }
  }

  return undefined;
}
