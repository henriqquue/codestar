'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/src/lib/auth/AuthContext';
import { createClient } from '@/src/lib/supabase/client';
import { CustomChallengeRow, patternToLabel } from '@/src/lib/teacher/challengeManager';

interface ChallengeWithClass extends CustomChallengeRow {
  className?: string;
}

export default function ProfessorDesafiosListPage() {
  const { user, profile, loading: authLoading, isDemo } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [challenges, setChallenges] = useState<ChallengeWithClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal de Confirmação de Exclusão
  const [challengeToDelete, setChallengeToDelete] = useState<ChallengeWithClass | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isTeacher = profile?.role === 'teacher';

  const loadChallenges = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMessage(null);

    if (isDemo) {
      try {
        const demoChallenges = JSON.parse(localStorage.getItem('codestar_demo_custom_challenges') || '[]') as CustomChallengeRow[];
        const demoClasses = JSON.parse(localStorage.getItem('codestar_demo_classes') || '[]') as Array<{ id: string; name: string }>;
        const classNames = new Map(demoClasses.map((item) => [item.id, item.name]));
        setChallenges(demoChallenges.map((challenge) => ({
          ...challenge,
          className: challenge.class_id ? classNames.get(challenge.class_id) || 'Turma associada' : 'Geral (sem turma)',
        })));
      } catch {
        setErrorMessage('Não foi possível carregar os desafios da demonstração.');
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      // 1. Busca desafios criados pelo professor
      const { data: challengesData, error: challengesError } = await supabase
        .from('custom_challenges')
        .select('*')
        .eq('teacher_id', user.id)
        .order('created_at', { ascending: false });

      let combinedList: CustomChallengeRow[] = challengesData ? [...challengesData] : [];

      if (challengesError && combinedList.length === 0) {
        setErrorMessage('Não foi possível carregar os desafios. Verifique a conexão.');
        setLoading(false);
        return;
      }

      if (combinedList.length === 0) {
        setChallenges([]);
        setLoading(false);
        return;
      }

      // 2. Busca nomes das turmas relacionadas
      const classIds = Array.from(new Set(combinedList.map((c) => c.class_id).filter(Boolean)));
      let classMap: Record<string, string> = {};

      if (classIds.length > 0) {
        try {
          const { data: classesData } = await supabase
            .from('classes')
            .select('id, name')
            .in('id', classIds);

          if (classesData) {
            for (const c of classesData) {
              classMap[c.id] = c.name;
            }
          }
        } catch {
          // ignora se falhar
        }
      }

      const merged: ChallengeWithClass[] = combinedList.map((c) => ({
        ...c,
        className: c.class_id ? classMap[c.class_id] || 'Turma associada' : 'Geral (sem turma)',
      }));

      setChallenges(merged);
    } catch {
      setErrorMessage('Erro inesperado ao consultar desafios.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, isDemo, supabase]);

  useEffect(() => {
    if (!authLoading && user?.id && isTeacher) {
      loadChallenges();
    }
  }, [authLoading, user?.id, isTeacher, loadChallenges]);

  // Alternar Publicação (Publicar / Despublicar)
  const handleTogglePublish = async (ch: ChallengeWithClass) => {
    setActionMessage(null);
    const newStatus = !ch.published;

    try {
      if (isDemo && typeof window !== 'undefined') {
        try {
          const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
          if (demoChStr) {
            const list: CustomChallengeRow[] = JSON.parse(demoChStr);
            const idx = list.findIndex((x) => x.id === ch.id);
            if (idx >= 0) {
              list[idx].published = newStatus;
              localStorage.setItem('codestar_demo_custom_challenges', JSON.stringify(list));
            }
          }
        } catch {
          // ignora
        }
      }

      if (isDemo) {
        setChallenges((prev) => prev.map((item) => (item.id === ch.id ? { ...item, published: newStatus } : item)));
        setActionMessage({
          type: 'success',
          text: `Desafio "${ch.title}" ${newStatus ? 'publicado para os alunos da demonstração' : 'convertido em rascunho'}.`,
        });
        return;
      }

      const { error } = await supabase
        .from('custom_challenges')
        .update({ published: newStatus })
        .eq('id', ch.id)
        .eq('teacher_id', user!.id);

      if (error) {
        setActionMessage({
          type: 'error',
          text: `Erro ao ${newStatus ? 'publicar' : 'despublicar'}: ${error.message}`,
        });
        return;
      }

      setChallenges((prev) =>
        prev.map((item) => (item.id === ch.id ? { ...item, published: newStatus } : item))
      );
      setActionMessage({
        type: 'success',
        text: `Desafio "${ch.title}" ${newStatus ? 'publicado para os alunos' : 'convertido em rascunho'}.`,
      });
    } catch {
      setActionMessage({ type: 'error', text: 'Falha de rede ao alterar publicação.' });
    }
  };

  // Confirmar e Excluir Desafio
  const handleConfirmDelete = async () => {
    if (!challengeToDelete || !user?.id) return;
    setDeleting(true);

    try {
      if (isDemo && typeof window !== 'undefined') {
        try {
          const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
          if (demoChStr) {
            const list: CustomChallengeRow[] = JSON.parse(demoChStr);
            const filtered = list.filter((x) => x.id !== challengeToDelete.id);
            localStorage.setItem('codestar_demo_custom_challenges', JSON.stringify(filtered));
          }
        } catch {
          // ignora
        }
      }

      if (isDemo) {
        setChallenges((prev) => prev.filter((c) => c.id !== challengeToDelete.id));
        setActionMessage({ type: 'success', text: `Desafio "${challengeToDelete.title}" excluído com sucesso.` });
        return;
      }

      const { error } = await supabase
        .from('custom_challenges')
        .delete()
        .eq('id', challengeToDelete.id)
        .eq('teacher_id', user.id);

      if (error) {
        setActionMessage({ type: 'error', text: `Erro ao excluir: ${error.message}` });
      } else {
        setChallenges((prev) => prev.filter((c) => c.id !== challengeToDelete.id));
        setActionMessage({
          type: 'success',
          text: `Desafio "${challengeToDelete.title}" excluído com sucesso.`,
        });
      }
    } catch {
      setActionMessage({ type: 'error', text: 'Erro de conexão ao excluir o desafio.' });
    } finally {
      setDeleting(false);
      setChallengeToDelete(null);
    }
  };

  if (authLoading || (loading && challenges.length === 0)) {
    return (
      <div className="dashboard-container" data-testid="challenges-loading">
        <div className="dashboard-skeleton-header">
          <div className="skeleton-line line-title"></div>
          <div className="skeleton-line line-subtitle"></div>
        </div>
        <div className="dashboard-cards-grid">
          <div className="dashboard-skeleton-card"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container professor-challenges-page" data-testid="professor-challenges-page">
      <header className="dashboard-header">
        <div className="teacher-page-heading">
          <div className="page-breadcrumb">
            <Link href="/dashboard" className="breadcrumb-link">
              ← Dashboard
            </Link>
          </div>
          <span className="teacher-page-eyebrow">CONTEÚDO PEDAGÓGICO</span>
          <h1 className="dashboard-title">Gerenciar Desafios</h1>
          <p className="dashboard-subtitle">
            Crie novos exercícios rítmicos, associe às suas turmas e acompanhe as publicações.
          </p>
        </div>
        <div className="header-actions-group">
          <Link href="/professor/turmas" className="dashboard-secondary-btn">
            Minhas Turmas
          </Link>
          <Link
            href="/professor/desafios/novo"
            className="dashboard-primary-btn"
            data-testid="btn-new-challenge"
          >
            + Novo Desafio
          </Link>
        </div>
      </header>

      {actionMessage && (
        <div
          className={`form-feedback-message msg-${actionMessage.type}`}
          role={actionMessage.type === 'error' ? 'alert' : 'status'}
        >
          {actionMessage.text}
        </div>
      )}

      {errorMessage && (
        <div className="form-feedback-message msg-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Lista de Desafios */}
      <section className="dashboard-card section-card" aria-label="Tabela de desafios">
        <div className="section-header-row">
          <div className="teacher-section-heading compact">
            <span className="teacher-section-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 6h13M8 12h13M8 18h13" />
                <path d="M3 6h.01M3 12h.01M3 18h.01" />
              </svg>
            </span>
            <h2 className="section-card-title">Desafios cadastrados <span className="teacher-count-chip">{challenges.length}</span></h2>
          </div>
          <button
            type="button"
            onClick={loadChallenges}
            className="refresh-btn"
            title="Atualizar lista"
            aria-label="Atualizar lista de desafios"
          >
          Atualizar
          </button>
        </div>

        {challenges.length === 0 ? (
          <div className="teacher-empty-state" data-testid="empty-challenges">
            <span className="teacher-empty-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12" />
                <path d="m7 10 5 5 5-5" />
                <path d="M5 21h14" />
                <path d="M4 5h4m8 0h4" />
              </svg>
            </span>
            <div className="teacher-empty-copy">
              <h3>Seu primeiro desafio começa aqui</h3>
              <p>Defina um ritmo, escreva as instruções e publique para uma das suas turmas.</p>
            </div>
            <Link href="/professor/desafios/novo" className="dashboard-primary-btn teacher-empty-action">
              + Criar desafio
            </Link>
          </div>
        ) : (
          <div className="challenges-table-wrapper">
            <table className="challenges-table" aria-label="Lista de Desafios do Professor">
              <thead>
                <tr>
                  <th scope="col">Título</th>
                  <th scope="col">Turma</th>
                  <th scope="col">Passos</th>
                  <th scope="col">Ritmo</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="col-actions">Ações</th>
                </tr>
              </thead>
              <tbody>
                {challenges.map((ch) => {
                  const stepsCount = ch.spec?.steps?.length || 0;
                  const pattern = patternToLabel(ch.spec?.steps || []);
                  const isPublished = ch.published ?? false;

                  return (
                    <tr key={ch.id} data-testid={`challenge-row-${ch.id}`}>
                      <td className="challenge-col-title">
                        <strong>{ch.title}</strong>
                        <span className="challenge-sub-info">
                          {ch.level === 'basic' ? 'Básico' : ch.level === 'intermediate' ? 'Médio' : 'Avançado'} • {ch.xp} XP
                        </span>
                      </td>
                      <td className="challenge-col-class">
                        <span className="class-tag">{ch.className}</span>
                      </td>
                      <td className="challenge-col-steps">
                        {stepsCount} {stepsCount === 1 ? 'passo' : 'passos'}
                      </td>
                      <td className="challenge-col-pattern">
                        <code className="pattern-inline-code">{pattern}</code>
                      </td>
                      <td className="challenge-col-status">
                        <span
                          className={`status-pill ${isPublished ? 'status-published' : 'status-draft'}`}
                          data-testid={`status-${ch.id}`}
                        >
                          {isPublished ? '● Publicado' : '○ Rascunho'}
                        </span>
                      </td>
                      <td className="challenge-col-actions">
                        <div className="actions-button-group">
                          <Link
                            href={`/professor/desafios/${ch.id}`}
                            className="action-btn-small edit-btn"
                            data-testid={`btn-edit-${ch.id}`}
                          >
                            Editar
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(ch)}
                            className={`action-btn-small ${isPublished ? 'unpublish-btn' : 'publish-btn'}`}
                            data-testid={`btn-toggle-publish-${ch.id}`}
                          >
                            {isPublished ? 'Despublicar' : 'Publicar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setChallengeToDelete(ch)}
                            className="action-btn-small delete-btn"
                            data-testid={`btn-delete-${ch.id}`}
                          >
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal de Confirmação de Exclusão */}
      {challengeToDelete && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modalDeleteTitle">
          <div className="modal-card">
            <h3 id="modalDeleteTitle" className="modal-title">
              Excluir Desafio?
            </h3>
            <p className="modal-desc">
              Tem certeza que deseja excluir o desafio <strong>&quot;{challengeToDelete.title}&quot;</strong>?
              Esta ação não pode ser desfeita.
            </p>
            <div className="modal-actions-row">
              <button
                type="button"
                onClick={() => setChallengeToDelete(null)}
                className="dashboard-secondary-btn"
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="dashboard-danger-btn"
                disabled={deleting}
                data-testid="btn-confirm-delete"
              >
                {deleting ? 'Excluindo...' : 'Sim, Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
