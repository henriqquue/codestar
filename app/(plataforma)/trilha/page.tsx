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
  const { user, loading: authLoading, isDemo } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [classChallenges, setClassChallenges] = useState<Challenge[]>([]);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [membershipStatus, setMembershipStatus] = useState<'loading' | 'joined' | 'not-joined' | 'error'>('loading');

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      if (authLoading) return;
      if (!user?.id) {
        setMembershipStatus('not-joined');
        return;
      }

      try {
        let enrolledClassIds: string[] = [];
        let enrolledClassNames: string[] = [];

        if (isDemo || user.id.startsWith('00000000-')) {
          const memberships = JSON.parse(localStorage.getItem('codestar_demo_student_classes') || '[]') as Array<{ id: string; name: string }>;
          const localClasses = JSON.parse(localStorage.getItem('codestar_demo_classes') || '[]') as Array<{ id: string; name: string }>;
          enrolledClassIds = memberships.map((item) => item.id);
          enrolledClassNames = memberships.map((item) =>
            localClasses.find((classItem) => classItem.id === item.id)?.name || item.name
          );
        } else {
          const { data: memberData, error } = await supabase
            .from('class_members')
            .select('class_id, classes(name)')
            .eq('student_id', user.id);

          if (error) throw error;
          enrolledClassIds = (memberData || []).map((item) => item.class_id);
          enrolledClassNames = (memberData || []).map((item) => {
            const relatedClass = item.classes as unknown as { name: string } | null;
            return relatedClass?.name || 'Turma';
          });
        }

        if (!mounted) return;
        setClassNames(enrolledClassNames);
        setMembershipStatus(enrolledClassIds.length ? 'joined' : 'not-joined');
        setClassChallenges([]);

        if (enrolledClassIds.length) {
          const customList = await fetchPublishedClassChallenges(
            supabase,
            isDemo || user.id.startsWith('00000000-') ? enrolledClassIds : undefined
          );
          if (mounted) setClassChallenges(customList);
        }
      } catch {
        if (mounted) setMembershipStatus('error');
      }
    }

    loadData();
    return () => {
      mounted = false;
    };
  }, [authLoading, user?.id, isDemo, supabase]);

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
      <Trail
        nodes={trailNodes}
        hasClasses={membershipStatus === 'joined'}
        classNames={classNames}
        membershipLoading={membershipStatus === 'loading'}
        membershipError={membershipStatus === 'error'}
      />
    </div>
  );
}
