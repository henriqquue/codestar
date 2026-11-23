'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/src/lib/auth/AuthContext';
import { createClient } from '@/src/lib/supabase/client';
import { Instrument, Challenge } from '@/src/challenge/challenge';
import { checkChallenge } from '@/src/challenge/challenge';
import { compileCode } from '@/src/dsl';
import { AudioEngine } from '@/src/audio/engine';
import {
  validateChallengeSpec,
  buildSuccessCriteria,
  patternToLabel,
  patternToEvents,
  deriveLevelAndXp,
  stepToLabel,
} from '@/src/lib/teacher/challengeManager';

export interface ChallengeEditorProps {
  challengeId?: string; // Se presente, modo edição; se omitido, modo novo
}

export function ChallengeEditor({ challengeId }: ChallengeEditorProps) {
  const router = useRouter();
  const { user } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  // Dados do formulário
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState<string>('');
  const [objective, setObjective] = useState('');
  const [instructions, setInstructions] = useState('');
  const [steps, setSteps] = useState<(Instrument | null)[]>(['kick', null, 'snare', null]);
  const [requireRepeat, setRequireRepeat] = useState(false);
  const [maxLines, setMaxLines] = useState<string>('');
  const [referenceSolution, setReferenceSolution] = useState(
    'INSTRUMENT kick\nPLAY\nWAIT\nINSTRUMENT snare\nPLAY\nWAIT'
  );
  const [successCriteria, setSuccessCriteria] = useState('');
  const [isCriteriaCustom, setIsCriteriaCustom] = useState(false);
  const [isPublishedOriginally, setIsPublishedOriginally] = useState(false);

  // Estados da interface
  const [classesList, setClassesList] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{
    tested: boolean;
    success: boolean;
    message: string;
  } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  // Áudio
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);

  useEffect(() => {
    return () => {
      if (audioEngineRef.current) {
        audioEngineRef.current.stop();
      }
    };
  }, []);

  // 1. Carrega lista de turmas do professor e desafio se for edição
  useEffect(() => {
    let mounted = true;
    if (!user?.id) return;

    async function init() {
      setLoading(true);
      try {
        // Busca turmas
        const { data: classesData } = await supabase
          .from('classes')
          .select('id, name')
          .eq('teacher_id', user!.id)
          .order('name');

        let mergedClasses = classesData ? [...classesData] : [];
        if (typeof window !== 'undefined') {
          try {
            const demoClassesStr = localStorage.getItem('codestar_demo_classes');
            if (demoClassesStr) {
              const demoClasses: Array<{ id: string; name: string }> = JSON.parse(demoClassesStr);
              const ids = new Set(mergedClasses.map((c) => c.id));
              for (const dc of demoClasses) {
                if (!ids.has(dc.id)) mergedClasses.push({ id: dc.id, name: dc.name });
              }
            }
          } catch {
            // ignora
          }
        }

        if (mounted) {
          setClassesList(mergedClasses);
        }

        // Se for edição, busca desafio
        if (challengeId) {
          const { data: ch, error } = await supabase
            .from('custom_challenges')
            .select('*')
            .eq('id', challengeId)
            .eq('teacher_id', user!.id)
            .single();

          if (mounted && ch && !error) {
            setTitle(ch.title || '');
            setClassId(ch.class_id || '');
            setObjective(ch.objective || '');
            setInstructions(ch.instructions || '');
            if (ch.spec?.steps) setSteps(ch.spec.steps);
            if (ch.spec?.requireRepeat !== undefined) setRequireRepeat(ch.spec.requireRepeat);
            if (ch.spec?.maxLines !== undefined && ch.spec?.maxLines !== null) {
              setMaxLines(String(ch.spec.maxLines));
            }
            if (ch.reference_solution) setReferenceSolution(ch.reference_solution);
            if (ch.published) setIsPublishedOriginally(true);
            setIsCriteriaCustom(true);
          } else if (mounted && typeof window !== 'undefined') {
            try {
              const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
              if (demoChStr) {
                const demoChList = JSON.parse(demoChStr);
                const found = demoChList.find((c: any) => c.id === challengeId);
                if (found) {
                  setTitle(found.title || '');
                  setClassId(found.class_id || '');
                  setObjective(found.objective || '');
                  setInstructions(found.instructions || '');
                  if (found.spec?.steps) setSteps(found.spec.steps);
                  if (found.spec?.requireRepeat !== undefined) setRequireRepeat(found.spec.requireRepeat);
                  if (found.spec?.maxLines !== undefined && found.spec?.maxLines !== null) {
                    setMaxLines(String(found.spec.maxLines));
                  }
                  if (found.reference_solution) setReferenceSolution(found.reference_solution);
                  if (found.published) setIsPublishedOriginally(true);
                  setIsCriteriaCustom(true);
                }
              }
            } catch {
              // ignora
            }
          }
        }
      } catch (err) {
        console.warn('Erro ao inicializar formulário de desafio:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    init();
    return () => {
      mounted = false;
    };
  }, [user?.id, challengeId, supabase]);

  // Atualiza critério de sucesso automaticamente quando os passos/restrições mudam (se não for customizado manualmente)
  useEffect(() => {
    if (!isCriteriaCustom) {
      const generated = buildSuccessCriteria({
        steps,
        requireRepeat,
        maxLines: maxLines.trim() ? parseInt(maxLines, 10) : undefined,
      });
      setSuccessCriteria(generated);
    }
  }, [steps, requireRepeat, maxLines, isCriteriaCustom]);

  // Manipulação da grade de passos
  const handleAddStep = (instrument: Instrument | null = 'kick') => {
    if (steps.length >= 32) return;
    setSteps((prev) => [...prev, instrument]);
  };

  const handleRemoveStep = (index: number) => {
    if (steps.length <= 2) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStepChange = (index: number, value: Instrument | null) => {
    setSteps((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });
  };

  const handleMoveStep = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  const handleGenerateReferenceSolution = () => {
    let selectedInstrument: Instrument | null = null;
    const commands = steps.flatMap((step) => {
      if (step === null) return ['WAIT'];
      const nextCommands: string[] = [];
      if (step !== selectedInstrument) {
        nextCommands.push(`INSTRUMENT ${step}`);
        selectedInstrument = step;
      }
      nextCommands.push('PLAY');
      return nextCommands;
    });
    const solution = commands.join('\n');
    setReferenceSolution(requireRepeat ? `REPEAT 1\n${solution}\nEND` : solution);
    setTestResult(null);
    setIsCriteriaCustom(false);
  };

  // Reproduzir o padrão sonoro usando o AudioEngine
  const handlePlayPattern = () => {
    if (isPlayingAudio && audioEngineRef.current) {
      audioEngineRef.current.stop();
      setIsPlayingAudio(false);
      setActiveStepIndex(null);
      return;
    }

    try {
      const engine = new AudioEngine();
      audioEngineRef.current = engine;
      const events = patternToEvents(steps);

      setIsPlayingAudio(true);
      engine.play(events, {
        onStep: (idx) => setActiveStepIndex(idx),
        onEnd: () => {
          setIsPlayingAudio(false);
          setActiveStepIndex(null);
        },
      });
    } catch {
      setIsPlayingAudio(false);
      setActiveStepIndex(null);
    }
  };

  // Testar solução de referência
  const handleTestSolution = () => {
    setSaveFeedback(null);
    const parsedMaxLines = maxLines.trim() ? parseInt(maxLines, 10) : undefined;
    const currentSpec = {
      kind: 'pattern' as const,
      steps,
      requireRepeat,
      maxLines: parsedMaxLines,
    };

    if (!referenceSolution.trim()) {
      setTestResult({
        tested: true,
        success: false,
        message: 'Preencha o código da solução de referência para testar.',
      });
      return;
    }

    const compileRes = compileCode(referenceSolution);
    if (compileRes.errors.length > 0) {
      const firstErr = compileRes.errors[0];
      setTestResult({
        tested: true,
        success: false,
        message: `Erro de sintaxe (linha ${firstErr.line || 1}): ${firstErr.message}`,
      });
      return;
    }

    const mockChallenge: Challenge = {
      id: challengeId ? `custom:${challengeId}` : 'custom:preview',
      title: title || 'Desafio',
      objective: objective || '',
      instructions: instructions || '',
      allowedCommands: ['INSTRUMENT', 'PLAY', 'WAIT', 'REPEAT', 'END'],
      successCriteria: successCriteria || '',
      referenceSolution,
      level: deriveLevelAndXp(steps.length).level,
      order: 1,
      xp: deriveLevelAndXp(steps.length).xp,
      spec: currentSpec,
    };

    const check = checkChallenge(compileRes.events, mockChallenge, {
      source: referenceSolution,
      ast: compileRes.ast,
    });

    setTestResult({
      tested: true,
      success: check.success,
      message: check.success
        ? '✓ Solução de referência válida! Passou em todos os critérios e restrições do desafio.'
        : `✕ A solução não cumpre o desafio: ${check.message}`,
    });
  };

  // Salvar (como rascunho ou publicado)
  const handleSave = async (publish: boolean) => {
    setSaveFeedback(null);
    setErrors({});

    // 1. Validação dos campos textuais
    const fieldErrors: Record<string, string> = {};
    if (!title.trim()) fieldErrors.title = 'O título do desafio é obrigatório.';
    if (title.length > 80) fieldErrors.title = 'O título deve ter no máximo 80 caracteres.';
    if (!objective.trim()) fieldErrors.objective = 'O objetivo é obrigatório.';
    if (objective.length > 600) fieldErrors.objective = 'O objetivo deve ter no máximo 600 caracteres.';
    if (!instructions.trim()) fieldErrors.instructions = 'As instruções são obrigatórias.';
    if (instructions.length > 600) fieldErrors.instructions = 'As instruções devem ter no máximo 600 caracteres.';

    // 2. Validação do spec rítmico
    const parsedMaxLines = maxLines.trim() ? parseInt(maxLines, 10) : undefined;
    const specValidation = validateChallengeSpec({
      steps,
      requireRepeat,
      maxLines: parsedMaxLines,
    });

    if (!specValidation.valid) {
      Object.assign(fieldErrors, specValidation.errors);
    }

    // 3. Regra de Publicação: para publicar, a solução de referência precisa passar no desafio
    if (publish) {
      if (!referenceSolution.trim()) {
        fieldErrors.referenceSolution = 'Para publicar o desafio, você deve fornecer uma solução de referência funcional.';
      } else {
        const compileRes = compileCode(referenceSolution);
        if (compileRes.errors.length > 0) {
          fieldErrors.referenceSolution = `A solução tem erro de sintaxe: ${compileRes.errors[0].message}`;
        } else {
          const currentSpec = {
            kind: 'pattern' as const,
            steps,
            requireRepeat,
            maxLines: parsedMaxLines,
          };
          const mockChallenge: Challenge = {
            id: 'temp',
            title,
            objective,
            instructions,
            allowedCommands: ['INSTRUMENT', 'PLAY', 'WAIT', 'REPEAT', 'END'],
            successCriteria: successCriteria || '',
            referenceSolution,
            level: deriveLevelAndXp(steps.length).level,
            order: 1,
            xp: deriveLevelAndXp(steps.length).xp,
            spec: currentSpec,
          };

          const check = checkChallenge(compileRes.events, mockChallenge, {
            source: referenceSolution,
            ast: compileRes.ast,
          });

          if (!check.success) {
            fieldErrors.referenceSolution = `Para publicar, a solução deve resolver o desafio. Erro atual: ${check.message}`;
          }
        }
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setSaveFeedback({
        type: 'error',
        text: 'Por favor, corrija os erros apontados no formulário.',
      });
      return;
    }

    setSaving(true);

    try {
      const derived = deriveLevelAndXp(steps.length);
      const specPayload = {
        kind: 'pattern',
        steps,
        requireRepeat,
        maxLines: parsedMaxLines,
      };

      const challengeData = {
        teacher_id: user!.id,
        class_id: classId ? classId : null,
        title: title.trim(),
        objective: objective.trim(),
        instructions: instructions.trim(),
        spec: specPayload,
        level: derived.level,
        xp: derived.xp,
        reference_solution: referenceSolution.trim() || null,
        published: publish,
      };

      let saveError;
      if (challengeId) {
        // Update
        const { error } = await supabase
          .from('custom_challenges')
          .update(challengeData)
          .eq('id', challengeId)
          .eq('teacher_id', user!.id);
        saveError = error;
      } else {
        // Insert
        const { error } = await supabase.from('custom_challenges').insert(challengeData);
        saveError = error;
      }

      if (saveError) {
        if (typeof window !== 'undefined') {
          try {
            const demoChStr = localStorage.getItem('codestar_demo_custom_challenges');
            const demoChList = demoChStr ? JSON.parse(demoChStr) : [];
            const newId = challengeId || 'demo-ch-' + Date.now();
            const record = {
              ...challengeData,
              id: newId,
              created_at: new Date().toISOString(),
            };
            const idx = demoChList.findIndex((c: any) => c.id === newId);
            if (idx >= 0) {
              demoChList[idx] = record;
            } else {
              demoChList.unshift(record);
            }
            localStorage.setItem('codestar_demo_custom_challenges', JSON.stringify(demoChList));
            setSaveFeedback({
              type: 'success',
              text: `Desafio ${publish ? 'publicado' : 'salvo como rascunho'} com sucesso!`,
            });
            setTimeout(() => {
              router.push('/professor/desafios');
            }, 1200);
            return;
          } catch {
            // continua para o erro
          }
        }

        setSaveFeedback({
          type: 'error',
          text: `Erro ao salvar desafio: ${saveError.message}`,
        });
        setSaving(false);
        return;
      }

      const isEditingPublished = challengeId && isPublishedOriginally && publish;
      setSaveFeedback({
        type: isEditingPublished ? 'warning' : 'success',
        text: isEditingPublished
          ? 'Desafio atualizado com sucesso! Atenção: as alterações entraram em vigor para os alunos da turma.'
          : `Desafio ${publish ? 'publicado' : 'salvo como rascunho'} com sucesso!`,
      });

      // Redireciona após salvar com sucesso
      setTimeout(() => {
        router.push('/professor/desafios');
      }, 1500);
    } catch {
      setSaveFeedback({
        type: 'error',
        text: 'Erro de conexão ao salvar desafio.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-container" data-testid="editor-loading">
        <div className="dashboard-skeleton-header">
          <div className="skeleton-line line-title"></div>
          <div className="skeleton-line line-subtitle"></div>
        </div>
      </div>
    );
  }

  const derivedStats = deriveLevelAndXp(steps.length);

  return (
    <div className="dashboard-container challenge-editor-container" data-testid="challenge-editor">
      <header className="dashboard-header">
        <div>
          <div className="page-breadcrumb">
            <Link href="/professor/desafios" className="breadcrumb-link">
              ← Voltar para Desafios
            </Link>
          </div>
          <h1 className="dashboard-title">
            {challengeId ? 'Editar desafio' : 'Criar desafio'}
          </h1>
          <p className="dashboard-subtitle">
            Siga as etapas abaixo. Você pode salvar um rascunho e completar o desafio depois.
          </p>
        </div>
      </header>

      {/* Aviso de Edição de Desafio Já Publicado */}
      {challengeId && isPublishedOriginally && (
        <div className="form-feedback-message msg-warning" role="alert" data-testid="warning-published-edit">
<strong>Atenção:</strong> Este desafio já está publicado. Alterações no padrão rítmico ou restrições afetarão as submissões dos seus alunos imediatamente.
        </div>
      )}

      {saveFeedback && (
        <div
          className={`form-feedback-message msg-${saveFeedback.type}`}
          role={saveFeedback.type === 'error' ? 'alert' : 'status'}
          data-testid="save-feedback"
        >
          {saveFeedback.text}
        </div>
      )}

      <nav className="editor-step-navigation" aria-label="Etapas de criação do desafio">
        <a href="#challenge-details">1. Descrição</a>
        <a href="#challenge-pattern">2. Padrão e regras</a>
        <a href="#challenge-solution">3. Solução e publicação</a>
      </nav>

      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
        className="editor-form-grid"
      >
        {/* BLOCO 1: Informações Gerais */}
        <section id="challenge-details" className="dashboard-card section-card" aria-label="Informações Básicas">
          <h2 className="section-card-title">1. Descrição do desafio</h2>
          <p className="field-help-text">Dê um nome claro e explique ao aluno o que ele precisa criar.</p>

          <div className="form-group">
            <label htmlFor="challengeTitle" className="form-label">
              Título do Desafio * <span className="char-count">({title.length}/80)</span>
            </label>
            <input
              id="challengeTitle"
              type="text"
              placeholder="Ex: Ritmo Sincopado com Caixa"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              className={`dashboard-input ${errors.title ? 'input-error' : ''}`}
              data-testid="input-title"
            />
            {errors.title && <span className="field-error-text" role="alert">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="classSelect" className="form-label">
              Turma Associada (Opcional)
            </label>
            <select
              id="classSelect"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="dashboard-input dashboard-select"
              data-testid="select-class"
            >
              <option value="">Geral (Sem turma específica)</option>
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="field-help-text">
              Selecione uma turma para que apenas os alunos dela vejam este desafio na trilha.
            </span>
          </div>

          <div className="form-group">
            <label htmlFor="challengeObjective" className="form-label">
              Objetivo para o Aluno * <span className="char-count">({objective.length}/600)</span>
            </label>
            <textarea
              id="challengeObjective"
              rows={3}
              placeholder="Ex: Reproduza a levada alternando bumbo e caixa duas vezes..."
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              maxLength={600}
              className={`dashboard-input dashboard-textarea ${errors.objective ? 'input-error' : ''}`}
              data-testid="textarea-objective"
            />
            {errors.objective && <span className="field-error-text" role="alert">{errors.objective}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="challengeInstructions" className="form-label">
              Instruções e Dicas * <span className="char-count">({instructions.length}/600)</span>
            </label>
            <textarea
              id="challengeInstructions"
              rows={4}
              placeholder="Ex: Use o comando REPEAT 2 para otimizar seu código..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              maxLength={600}
              className={`dashboard-input dashboard-textarea ${errors.instructions ? 'input-error' : ''}`}
              data-testid="textarea-instructions"
            />
            {errors.instructions && <span className="field-error-text" role="alert">{errors.instructions}</span>}
          </div>
        </section>

        {/* BLOCO 2: Editor de Padrão Rítmico (Grade de Passos) */}
        <section id="challenge-pattern" className="dashboard-card section-card" aria-label="Editor de Padrão Rítmico">
          <div className="section-header-row">
            <div>
              <h2 className="section-card-title">2. Padrão Rítmico Esperado</h2>
              <span className="editor-sub-tag">
                Nível: <strong>{derivedStats.level}</strong> • XP: <strong>+{derivedStats.xp}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handlePlayPattern}
              className={`dashboard-secondary-btn play-pattern-btn ${isPlayingAudio ? 'is-playing' : ''}`}
              data-testid="btn-play-pattern"
            >
              {isPlayingAudio ? 'Parar Áudio' : 'Ouvir Padrão'}
            </button>
          </div>
          <p className="field-help-text">
            Cada cartão representa um passo. Escolha um instrumento ou uma pausa; use os botões para acrescentar passos rapidamente.
          </p>

          {errors.steps && <div className="field-error-text banner-error" role="alert">{errors.steps}</div>}
          {errors.stepsContent && <div className="field-error-text banner-error" role="alert">{errors.stepsContent}</div>}

          {/* Rótulo Textual do Padrão */}
          <div className="pattern-label-preview-box">
            <span className="preview-label">Rótulo Textual:</span>
            <code className="preview-code" data-testid="pattern-label-preview">
              {patternToLabel(steps)}
            </code>
            <span className="preview-steps-count">
              ({steps.length} {steps.length === 1 ? 'passo' : 'passos'})
            </span>
          </div>

          {/* Grade Visual de Passos */}
          <div className="steps-grid-editor" data-testid="steps-grid-editor">
            {steps.map((step, idx) => {
              const isActive = activeStepIndex === idx;
              return (
                <div
                  key={idx}
                  className={`step-editor-slot ${isActive ? 'is-active-step' : ''} ${step ? `instrument-${step}` : 'step-pause'}`}
                  data-testid={`step-slot-${idx}`}
                >
                  <div className="step-slot-header">
                    <span className="step-number">#{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      disabled={steps.length <= 2}
                      className="step-remove-btn"
                      title="Remover passo"
                      aria-label={`Remover passo ${idx + 1}`}
                      data-testid={`btn-remove-step-${idx}`}
                    >
                      ×
                    </button>
                  </div>

                  <select
                    value={step === null ? 'pause' : step}
                    onChange={(e) => {
                      const val = e.target.value;
                      handleStepChange(idx, val === 'pause' ? null : (val as Instrument));
                    }}
                    className="step-select"
                    aria-label={`Instrumento do passo ${idx + 1}`}
                    data-testid={`step-select-${idx}`}
                  >
                    <option value="kick">Bumbo (K)</option>
                    <option value="snare">Caixa (S)</option>
                    <option value="hihat">Chimbal (H)</option>
                    <option value="pause">Pausa (—)</option>
                  </select>

                  <div className="step-reorder-actions">
                    <button
                      type="button"
                      onClick={() => handleMoveStep(idx, 'left')}
                      disabled={idx === 0}
                      className="reorder-btn"
                      title="Mover para esquerda"
                      aria-label={`Mover passo ${idx + 1} para esquerda`}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveStep(idx, 'right')}
                      disabled={idx === steps.length - 1}
                      className="reorder-btn"
                      title="Mover para direita"
                      aria-label={`Mover passo ${idx + 1} para direita`}
                    >
                      →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="step-grid-actions-row">
            <button
              type="button"
              onClick={() => handleAddStep('kick')}
              disabled={steps.length >= 32}
              className="dashboard-secondary-btn"
              data-testid="btn-add-step"
            >
              + Bumbo ({steps.length}/32)
            </button>
            <button type="button" onClick={() => handleAddStep('snare')} disabled={steps.length >= 32} className="dashboard-secondary-btn">
              + Caixa
            </button>
            <button type="button" onClick={() => handleAddStep('hihat')} disabled={steps.length >= 32} className="dashboard-secondary-btn">
              + Chimbal
            </button>
            <button type="button" onClick={() => handleAddStep(null)} disabled={steps.length >= 32} className="dashboard-secondary-btn">
              + Pausa
            </button>
          </div>

          {/* Restrições Opcionais */}
          <div className="optional-restrictions-box">
            <h3 className="restrictions-title">Restrições Opcionais</h3>
            <div className="restrictions-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={requireRepeat}
                  onChange={(e) => setRequireRepeat(e.target.checked)}
                  data-testid="checkbox-require-repeat"
                />
                Exigir uso de <code>REPEAT</code>
              </label>

              <div className="form-group max-lines-group">
                <label htmlFor="maxLinesInput" className="form-label-inline">
                  Máximo de linhas:
                </label>
                <input
                  id="maxLinesInput"
                  type="number"
                  min={requireRepeat ? 3 : 1}
                  placeholder="Ilimitado"
                  value={maxLines}
                  onChange={(e) => setMaxLines(e.target.value)}
                  className="dashboard-input input-inline-num"
                  data-testid="input-max-lines"
                />
              </div>
            </div>
            {errors.maxLines && <span className="field-error-text" role="alert">{errors.maxLines}</span>}
          </div>

          {/* Critério de Sucesso */}
          <div className="form-group criteria-group">
            <label htmlFor="successCriteriaInput" className="form-label">
              Critério de Sucesso (Gerado automaticamente ou editável)
            </label>
            <input
              id="successCriteriaInput"
              type="text"
              value={successCriteria}
              onChange={(e) => {
                setSuccessCriteria(e.target.value);
                setIsCriteriaCustom(true);
              }}
              className="dashboard-input"
              data-testid="input-success-criteria"
            />
          </div>
        </section>

        {/* BLOCO 3: Solução de Referência e Teste */}
        <section id="challenge-solution" className="dashboard-card section-card" aria-label="Solução de Referência">
          <div className="section-header-row">
            <h2 className="section-card-title">3. Solução e validação</h2>
            <div className="header-actions-group">
              <button type="button" onClick={handleGenerateReferenceSolution} className="dashboard-secondary-btn">
                Gerar exemplo de solução
              </button>
              <button
                type="button"
                onClick={handleTestSolution}
                className="dashboard-secondary-btn"
                data-testid="btn-test-solution"
              >
                Testar solução
              </button>
            </div>
          </div>
          <p className="field-help-text">
            Confira o exemplo gerado ou escreva sua própria solução. Teste antes de publicar; a validação confirma se o padrão e as regras podem ser cumpridos.
          </p>

          <div className="form-group">
            <textarea
              rows={6}
              placeholder="Digite o código da solução de referência..."
              value={referenceSolution}
              onChange={(e) => setReferenceSolution(e.target.value)}
              className="dashboard-input dashboard-code-area"
              data-testid="textarea-reference-solution"
              spellCheck={false}
            />
            {errors.referenceSolution && (
              <span className="field-error-text" role="alert" data-testid="error-reference-solution">
                {errors.referenceSolution}
              </span>
            )}
          </div>

          {testResult && (
            <div
              className={`test-result-box ${testResult.success ? 'test-passed' : 'test-failed'}`}
              role={testResult.success ? 'status' : 'alert'}
              data-testid="test-solution-result"
            >
              {testResult.message}
            </div>
          )}
        </section>

        {/* Ações Finais: Salvar como Rascunho ou Publicar */}
        <div className="editor-footer-actions">
          <Link href="/professor/desafios" className="dashboard-secondary-btn">
            Cancelar
          </Link>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="dashboard-secondary-btn btn-save-draft"
            data-testid="btn-save-draft"
          >
            {saving ? 'Salvando...' : 'Salvar como Rascunho'}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="dashboard-primary-btn btn-publish"
            data-testid="btn-save-publish"
          >
            {saving ? 'Publicando...' : 'Publicar desafio'}
          </button>
        </div>
      </form>
    </div>
  );
}
