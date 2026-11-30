'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/src/lib/auth/AuthContext';
import { createClient } from '@/src/lib/supabase/client';
import { generateClassCode, buildClassInviteLink } from '@/src/lib/teacher/challengeManager';

export interface ClassItem {
  id: string;
  name: string;
  code: string;
  created_at: string;
  studentCount?: number;
}

export default function ProfessorTurmasPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Formulário de Criação
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const isTeacher = profile?.role === 'teacher';

  const loadClasses = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      // 1. Busca turmas criadas pelo professor no Supabase
      const { data: classesData, error: classesError } = await supabase
        .from('classes')
        .select('id, name, code, created_at')
        .eq('teacher_id', user.id)
        .order('created_at', { ascending: false });

      let list: ClassItem[] = classesData || [];

      // Carrega também turmas locais salvas em modo demonstração
      if (typeof window !== 'undefined') {
        try {
          const localStr = localStorage.getItem('codestar_demo_classes');
          if (localStr) {
            const localClasses: ClassItem[] = JSON.parse(localStr);
            const existingIds = new Set(list.map((c) => c.id));
            const existingCodes = new Set(list.map((c) => c.code));
            for (const lc of localClasses) {
              if (!existingIds.has(lc.id) && !existingCodes.has(lc.code)) {
                list.push(lc);
              }
            }
          }
        } catch {
          // ignora
        }
      }

      if (classesError && list.length === 0) {
        setErrorMessage('Não foi possível carregar suas turmas. Verifique a conexão.');
        setLoading(false);
        return;
      }

      if (list.length === 0) {
        setClasses([]);
        setLoading(false);
        return;
      }

      // 2. Tenta carregar contagem de alunos por turma se o RLS permitir
      try {
        const classIds = list.map((c) => c.id);
        const { data: membersData, error: membersError } = await supabase
          .from('class_members')
          .select('class_id')
          .in('class_id', classIds);

        if (!membersError && membersData) {
          const counts: Record<string, number> = {};
          for (const m of membersData) {
            counts[m.class_id] = (counts[m.class_id] || 0) + 1;
          }

          const merged: ClassItem[] = list.map((c) => ({
            ...c,
            studentCount: counts[c.id] || 0,
          }));
          setClasses(merged);
        } else {
          setClasses(list);
        }
      } catch {
        setClasses(list);
      }
    } catch {
      setErrorMessage('Erro inesperado ao consultar turmas.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, supabase]);

  useEffect(() => {
    if (!authLoading && user?.id && isTeacher) {
      loadClasses();
    }
  }, [authLoading, user?.id, isTeacher, loadClasses]);

  // Criação de nova turma com tratamento de colisão de código único
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !user?.id) return;

    setCreating(true);
    setCreateError(null);
    setCreateSuccess(null);

    let attemptsLeft = 5;
    let created = false;

    while (attemptsLeft > 0 && !created) {
      const code = generateClassCode();
      const { error } = await supabase.from('classes').insert({
        name: newClassName.trim(),
        code,
        teacher_id: user.id,
      });

      if (!error) {
        created = true;
        setCreateSuccess(`Turma "${newClassName.trim()}" criada com sucesso! Código: ${code}`);
        setNewClassName('');
        await loadClasses();
        break;
      }

      // Código 23505 = unique_violation no Postgres
      if (error.code === '23505' || error.message?.includes('unique') || error.message?.includes('duplicate')) {
        attemptsLeft--;
      } else {
        setCreateError(error.message || 'Erro ao criar turma.');
        break;
      }
    }

    if (!created && attemptsLeft === 0) {
      setCreateError('Não foi possível gerar um código único após várias tentativas. Tente novamente.');
    } else if (!created) {
      // Fallback para modo demonstração / offline
      const code = generateClassCode();
      if (typeof window !== 'undefined') {
        try {
          const localStr = localStorage.getItem('codestar_demo_classes');
          const existing: ClassItem[] = localStr ? JSON.parse(localStr) : [];
          const newCls: ClassItem = {
            id: 'demo-class-' + Date.now(),
            name: newClassName.trim(),
            code,
            created_at: new Date().toISOString(),
            studentCount: 0,
          };
          existing.unshift(newCls);
          localStorage.setItem('codestar_demo_classes', JSON.stringify(existing));
          setCreateSuccess(`Turma "${newClassName.trim()}" criada com sucesso! Código: ${code}`);
          setNewClassName('');
          setCreateError(null);
          await loadClasses();
        } catch {
          setCreateError('Erro ao salvar turma localmente.');
        }
      }
    }

    setCreating(false);
  };

  const copyToClipboard = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2500);
    } catch {
      // Fallback simples caso clipboard api falhe
      setCopiedCode(code);
    }
  };

  const copyClassLink = async (code: string) => {
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const link = buildClassInviteLink(origin, code);
      await navigator.clipboard.writeText(link);
      setCopiedLink(code);
      setTimeout(() => setCopiedLink(null), 2500);
    } catch {
      setCopiedLink(code);
    }
  };

  if (authLoading || (loading && classes.length === 0)) {
    return (
      <div className="dashboard-container" data-testid="classes-loading">
        <div className="dashboard-skeleton-header">
          <div className="skeleton-line line-title"></div>
          <div className="skeleton-line line-subtitle"></div>
        </div>
        <div className="dashboard-cards-grid">
          <div className="dashboard-skeleton-card"></div>
          <div className="dashboard-skeleton-card"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container professor-classes-page" data-testid="professor-classes-page">
      <header className="dashboard-header">
        <div className="teacher-page-heading">
          <div className="page-breadcrumb">
            <Link href="/dashboard" className="breadcrumb-link">
              ← Dashboard
            </Link>
          </div>
          <span className="teacher-page-eyebrow">GESTÃO DE TURMAS</span>
          <h1 className="dashboard-title">Minhas Turmas</h1>
          <p className="dashboard-subtitle">
            Crie turmas para agrupar alunos e distribuir desafios rítmicos exclusivos.
          </p>
        </div>
        <Link href="/professor/desafios" className="dashboard-secondary-btn">
          Gerenciar Desafios →
        </Link>
      </header>

      {/* Formulário de Criação de Turma */}
      <section className="dashboard-card section-card create-class-card" aria-label="Criar nova turma">
        <div className="teacher-section-heading">
          <span className="teacher-section-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M19 8v6m3-3h-6" />
            </svg>
          </span>
          <div>
            <h2 className="section-card-title">Criar nova turma</h2>
            <p className="teacher-section-description">Organize seus alunos e compartilhe um código de acesso.</p>
          </div>
        </div>
        <form onSubmit={handleCreateClass} className="create-class-form">
          <div className="create-class-row">
            <div className="form-group flex-1">
              <label htmlFor="classNameInput" className="form-label">
                Nome da Turma
              </label>
              <input
                id="classNameInput"
                type="text"
                placeholder="Ex: 8º Ano A - Música & Lógica"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                maxLength={80}
                required
                className="dashboard-input"
                disabled={creating}
              />
            </div>
            <button
              type="submit"
              className="dashboard-primary-btn create-class-submit-btn"
              disabled={creating || !newClassName.trim()}
              data-testid="btn-create-class"
            >
              {creating ? 'Criando...' : '+ Criar Turma'}
            </button>
          </div>

          {createSuccess && (
            <p className="form-feedback-message msg-success" role="status">
              ✓ {createSuccess}
            </p>
          )}
          {createError && (
            <p className="form-feedback-message msg-error" role="alert">
              {createError}
            </p>
          )}
        </form>
      </section>

      {/* Lista de Turmas Existentes */}
      <section className="dashboard-card section-card" aria-label="Lista de turmas">
        <div className="section-header-row">
          <div className="teacher-section-heading compact">
            <span className="teacher-section-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M8 9h8M8 13h5" />
              </svg>
            </span>
            <h2 className="section-card-title">Turmas ativas <span className="teacher-count-chip">{classes.length}</span></h2>
          </div>
          <button
            type="button"
            onClick={loadClasses}
            className="refresh-btn"
            title="Atualizar lista"
            aria-label="Atualizar lista de turmas"
          >
            Atualizar
          </button>
        </div>

        {errorMessage && (
          <p className="form-feedback-message msg-error" role="alert">
            {errorMessage}
          </p>
        )}

        {classes.length === 0 ? (
          <div className="teacher-empty-state" data-testid="empty-classes">
            <span className="teacher-empty-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M19 8v6m3-3h-6" />
              </svg>
            </span>
            <div className="teacher-empty-copy">
              <h3>Nenhuma turma por enquanto</h3>
              <p>Crie uma turma para receber alunos e distribuir atividades personalizadas.</p>
            </div>
            <a href="#classNameInput" className="dashboard-secondary-btn teacher-empty-action">Criar primeira turma</a>
          </div>
        ) : (
          <div className="classes-grid" data-testid="classes-grid">
            {classes.map((item) => (
              <div key={item.id} className="class-card-item" data-testid={`class-item-${item.id}`}>
                <div className="class-card-header">
                  <h3 className="class-card-name">{item.name}</h3>
                  {item.studentCount !== undefined && (
                    <span className="student-count-badge" title="Alunos inscritos nesta turma">
                      {item.studentCount} {item.studentCount === 1 ? 'aluno' : 'alunos'}
                    </span>
                  )}
                </div>

                <div className="class-code-box">
                  <span className="class-code-label">Código da Turma:</span>
                  <div className="class-code-action-row">
                    <code className="class-code-text" data-testid={`code-${item.id}`}>
                      {item.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.code)}
                      className={`copy-code-btn ${copiedCode === item.code ? 'is-copied' : ''}`}
                      data-testid={`btn-copy-${item.id}`}
                      aria-label={`Copiar código da turma ${item.name}`}
                    >
                      {copiedCode === item.code ? '✓ Copiado!' : 'Copiar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyClassLink(item.code)}
                      data-testid={`btn-copy-link-${item.id}`}
                      className={`copy-code-btn copy-link-btn ${copiedLink === item.code ? 'is-copied' : ''}`}
                      aria-label={`Copiar link da turma ${item.name}`}
                    >
                      {copiedLink === item.code ? '✓ Link Copiado!' : 'Copiar Link'}
                    </button>
                  </div>
                </div>

                <div className="class-card-footer">
                  <span className="class-created-date">
                    Criada em {new Date(item.created_at).toLocaleDateString('pt-BR')}
                  </span>
                  <Link
                    href={`/professor/turmas/${item.id}`}
                    className="view-class-challenges-link"
                  >
                    Acompanhar alunos →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
