'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '@/src/lib/auth/AuthContext';
import { createClient } from '@/src/lib/supabase/client';
import { OFFICIAL_CHALLENGES } from '@/src/challenge/catalog';

interface StudentProgress {
  id: string;
  name: string;
  joinedAt?: string;
  completed: Set<string>;
  attempts: Record<string, number>;
}

interface ClassChallenge {
  id: string;
  title: string;
  xp: number;
}

export default function ProfessorClassDetailPage() {
  const params = useParams<{ id: string }>();
  const classId = params.id;
  const { user, profile, loading: authLoading, isDemo } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [className, setClassName] = useState('');
  const [students, setStudents] = useState<StudentProgress[]>([]);
  const [classChallenges, setClassChallenges] = useState<ClassChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    if (authLoading || !user?.id || profile?.role !== 'teacher') return;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (isDemo || user.id.startsWith('00000000-')) {
          const classes = JSON.parse(localStorage.getItem('codestar_demo_classes') || '[]') as Array<{id: string; name: string}>;
          const currentClass = classes.find((item) => item.id === classId);
          if (!currentClass) {
            if (mounted) setError('A turma não foi encontrada neste modo de demonstração.');
            return;
          }

          const demoChallenges = JSON.parse(localStorage.getItem('codestar_demo_custom_challenges') || '[]') as Array<{
            id: string; class_id: string | null; title: string; xp?: number; published?: boolean;
          }>;
          const assigned = demoChallenges.filter((item) => item.class_id === classId && item.published);
          const joinedClasses = JSON.parse(localStorage.getItem('codestar_demo_student_classes') || '[]') as Array<{id: string}>;
          const hasDemoStudent = joinedClasses.some((item) => item.id === classId);
          const completed = new Set(JSON.parse(localStorage.getItem('codestar_completed_challenges') || '[]') as string[]);
          const attempts = JSON.parse(localStorage.getItem('codestar_challenge_attempts') || '{}') as Record<string, number>;

          if (mounted) {
            setClassName(currentClass.name);
            setClassChallenges(assigned.map((item) => ({ id: item.id, title: item.title, xp: item.xp || 10 })));
            setStudents(hasDemoStudent ? [{
              id: '00000000-0000-0000-0000-000000000001',
              name: 'Aluno Demo',
              joinedAt: undefined,
              completed,
              attempts,
            }] : []);
          }
          return;
        }

        const { data: classRow, error: classError } = await supabase
          .from('classes')
          .select('id, name')
          .eq('id', classId)
          .eq('teacher_id', user.id)
          .maybeSingle();
        if (classError) throw classError;
        if (!classRow) {
          if (mounted) setError('A turma não foi encontrada ou você não tem acesso a ela.');
          return;
        }

        const [{ data: memberRows, error: memberError }, { data: challengeRows, error: challengeError }] = await Promise.all([
          supabase.from('class_members').select('student_id, joined_at').eq('class_id', classId),
          supabase.from('custom_challenges').select('id, title, xp').eq('class_id', classId).eq('published', true).order('created_at'),
        ]);
        if (memberError) throw memberError;
        if (challengeError) throw challengeError;

        const memberIds = (memberRows || []).map((row) => row.student_id);
        const [profileResult, progressResult] = memberIds.length ? await Promise.all([
          supabase.from('profiles').select('id, name, avatar_url').in('id', memberIds),
          supabase.from('progress').select('user_id, challenge_id, completed, attempts, completed_at').in('user_id', memberIds),
        ]) : [{ data: [], error: null }, { data: [], error: null }];
        if (profileResult.error) throw profileResult.error;
        if (progressResult.error) throw progressResult.error;

        const profiles = new Map((profileResult.data || []).map((item) => [item.id, item]));
        const progressByStudent = new Map<string, { completed: Set<string>; attempts: Record<string, number> }>();
        for (const row of progressResult.data || []) {
          const current = progressByStudent.get(row.user_id) || { completed: new Set<string>(), attempts: {} };
          if (row.completed) current.completed.add(row.challenge_id);
          current.attempts[row.challenge_id] = row.attempts || 0;
          progressByStudent.set(row.user_id, current);
        }

        const roster = (memberRows || []).map((member) => {
          const student = profiles.get(member.student_id);
          const progress = progressByStudent.get(member.student_id);
          return {
            id: member.student_id,
            name: student?.name || 'Aluno sem nome',
            joinedAt: member.joined_at,
            completed: progress?.completed || new Set<string>(),
            attempts: progress?.attempts || {},
          };
        }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

        if (mounted) {
          setClassName(classRow.name);
          setClassChallenges((challengeRows || []).map((item) => ({ id: item.id, title: item.title, xp: item.xp || 10 })));
          setStudents(roster);
        }
      } catch {
        if (mounted) setError('Não foi possível carregar os alunos e o progresso desta turma.');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => { mounted = false; };
  }, [authLoading, user?.id, profile?.role, isDemo, classId, supabase]);

  const filteredStudents = students.filter((student) => student.name.toLowerCase().includes(search.toLowerCase()));
  const officialTotal = OFFICIAL_CHALLENGES.length;
  const totalCustom = classChallenges.length;
  const completedOfficial = (student: StudentProgress) => OFFICIAL_CHALLENGES.filter((item) => student.completed.has(item.id)).length;
  const completedCustom = (student: StudentProgress) => classChallenges.filter((item) => student.completed.has(`custom:${item.id}`)).length;
  const challengeStatus = (student: StudentProgress, challengeId: string) => {
    if (student.completed.has(challengeId)) return 'Concluído';
    return student.attempts[challengeId] ? 'Em andamento' : 'Não iniciado';
  };

  if (authLoading || loading) {
    return <div className="dashboard-container" data-testid="class-progress-loading">
      <div className="dashboard-skeleton-header"><div className="skeleton-line line-title" /><div className="skeleton-line line-subtitle" /></div>
      <div className="dashboard-skeleton-card" />
    </div>;
  }

  return (
    <div className="dashboard-container class-progress-page" data-testid="class-progress-page">
      <header className="dashboard-header">
        <div>
          <div className="page-breadcrumb"><Link href="/professor/turmas" className="breadcrumb-link">Minhas turmas</Link></div>
          <h1 className="dashboard-title">{className || 'Acompanhamento da turma'}</h1>
          <p className="dashboard-subtitle">Alunos inscritos e andamento na trilha oficial e nos desafios desta turma.</p>
        </div>
        <Link href={`/professor/desafios?class_id=${classId}`} className="dashboard-primary-btn">Gerenciar desafios</Link>
      </header>

      {error && <div className="form-feedback-message msg-error" role="alert">{error}</div>}

      {!error && <>
        <section className="class-progress-summary" aria-label="Resumo da turma">
          <div className="dashboard-card stat-card"><span className="card-value">{students.length}</span><h2 className="stat-label">Alunos inscritos</h2></div>
          <div className="dashboard-card stat-card"><span className="card-value">{officialTotal}</span><h2 className="stat-label">Desafios na trilha oficial</h2></div>
          <div className="dashboard-card stat-card"><span className="card-value">{totalCustom}</span><h2 className="stat-label">Desafios personalizados publicados</h2></div>
        </section>

        <section className="dashboard-card section-card" aria-label="Alunos e progresso">
          <div className="class-progress-toolbar">
            <div><h2 className="section-card-title">Progresso dos alunos</h2><p className="field-help-text">Abra um aluno para ver o estado e as tentativas de cada desafio.</p></div>
            <input className="dashboard-input class-student-search" type="search" placeholder="Buscar aluno" aria-label="Buscar aluno" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>

          {students.length === 0 ? (
            <div className="empty-state-box"><p className="empty-state-text">Ainda não há alunos inscritos nesta turma. Compartilhe o código da turma para que eles possam entrar.</p></div>
          ) : filteredStudents.length === 0 ? (
            <div className="empty-state-box"><p className="empty-state-text">Nenhum aluno corresponde a essa busca.</p></div>
          ) : (
            <div className="class-student-list">
              {filteredStudents.map((student) => {
                const officialDone = completedOfficial(student);
                const customDone = completedCustom(student);
                const possible = officialTotal + totalCustom;
                const done = officialDone + customDone;
                const percent = possible ? Math.round((done / possible) * 100) : 0;
                return (
                  <details className="class-student-item" key={student.id}>
                    <summary className="class-student-summary">
                      <span className="class-student-name">
                        {student.name}
                        {student.joinedAt && <small>Inscrito em {new Date(student.joinedAt).toLocaleDateString('pt-BR')}</small>}
                      </span>
                      <span className="class-student-metric">Trilha: {officialDone}/{officialTotal}</span>
                      <span className="class-student-metric">Personalizados: {customDone}/{totalCustom}</span>
                      <span className="class-student-metric">Total: {percent}%</span>
                    </summary>
                    <div className="class-student-details">
                      <div className="class-student-progressbar" role="progressbar" aria-label={`Progresso geral de ${student.name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
                      <h3>Trilha oficial</h3>
                      <ul className="student-challenge-progress-list">
                        {OFFICIAL_CHALLENGES.map((challenge) => {
                          return <li key={challenge.id}><span>{challenge.title}</span><span>{challengeStatus(student, challenge.id)} · {student.attempts[challenge.id] || 0} tentativas</span></li>;
                        })}
                      </ul>
                      <h3>Desafios personalizados desta turma</h3>
                      {classChallenges.length ? <ul className="student-challenge-progress-list">
                        {classChallenges.map((challenge) => {
                          const challengeId = `custom:${challenge.id}`;
                          return <li key={challenge.id}><span>{challenge.title} · {challenge.xp} XP</span><span>{challengeStatus(student, challengeId)} · {student.attempts[challengeId] || 0} tentativas</span></li>;
                        })}
                      </ul> : <p className="field-help-text">Ainda não há desafios personalizados publicados para esta turma.</p>}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      </>}
    </div>
  );
}
