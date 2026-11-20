'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { OFFICIAL_CHALLENGES } from '@/src/challenge/catalog';
import { Challenge } from '@/src/challenge/challenge';
import { useProgress } from '@/src/progress/ProgressContext';
import { computeTrailState } from '@/src/progress/types';
import { Trail, TrailNode } from '@/src/components/Trail';
import { fetchPublishedClassChallenges } from '@/src/lib/challengesService';
import { createClient } from '@/src/lib/supabase/client';
import { useAuth } from '@/src/lib/auth/AuthContext';

export default function TrilhaPage() {
  const { completed } = useProgress();
  const { user } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [classChallenges, setClassChallenges] = useState<Challenge[]>([]);
  const [hasClasses, setHasClasses] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      if (!user?.id) return;

      try {
        // 1. Verifica se pertence a alguma turma
        const { data: memberData } = await supabase
          .from('class_members')
          .select('id')
          .eq('student_id', user.id)
          .limit(1);

        const enrolled = Boolean(memberData && memberData.length > 0);
        if (mounted) setHasClasses(enrolled);

        // 2. Se pertencer, busca desafios publicados da turma
        if (enrolled) {
          const customList = await fetchPublishedClassChallenges(supabase);
          if (mounted) setClassChallenges(customList);
        }
      } catch {
        // Ignora erros em mock
      }
    }

    loadData();
    return () => {
      mounted = false;
    };
  }, [user?.id, supabase]);

  // Lista unificada de desafios (Oficiais primeiro, seguidos pelos da turma por ordem de criação)
  const allChallenges: Challenge[] = useMemo(() => {
    return [...OFFICIAL_CHALLENGES, ...classChallenges];
  }, [classChallenges]);

  // Regra de desbloqueio sequencial da trilha inteira:
  // Libera nós por ordem de criação, e os customizados só após concluir os oficiais
  const trailStates = computeTrailState(allChallenges, completed);

  const trailNodes: TrailNode[] = allChallenges.map((ch) => ({
    id: ch.id,
    order: ch.order,
    title: ch.title,
    level: ch.level,
    xp: ch.xp,
    state: trailStates[ch.id] || 'locked',
    isCustom: ch.id.startsWith('custom:'),
  }));

  return (
    <div className="trilha-page-container">
      <Trail nodes={trailNodes} hasClasses={hasClasses} />
    </div>
  );
}
