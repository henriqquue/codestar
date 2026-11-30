'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AudioEngine } from '@/src/audio/engine';
import { compileCode } from '@/src/dsl';
import { CodeEditor } from '@/src/components/CodeEditor';
import { RhythmVisualizer } from '@/src/components/RhythmVisualizer';
import { useProgress } from '@/src/progress/ProgressContext';
import { useAuth } from '@/src/lib/auth/AuthContext';

const REQUIRED_CHALLENGES = 2;

const PRESETS = [
  {
    label: 'Batida simples',
    code: 'INSTRUMENT kick\nPLAY\nWAIT\nPLAY',
  },
  {
    label: 'Repetição com caixa',
    code: 'REPEAT 2\nINSTRUMENT kick\nPLAY\nWAIT\nINSTRUMENT snare\nPLAY\nWAIT\nEND',
  },
  {
    label: 'Groove com chimbal',
    code: 'INSTRUMENT kick\nPLAY\nINSTRUMENT hihat\nPLAY\nPLAY\nINSTRUMENT snare\nPLAY\nINSTRUMENT hihat\nPLAY\nWAIT',
  },
];

export default function MusicStudio() {
  const { completed, loading } = useProgress();
  const { profile } = useAuth();
  const [code, setCode] = useState(PRESETS[0].code);
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const engineRef = useRef<AudioEngine | null>(null);

  const compilation = useMemo(() => compileCode(code), [code]);
  const canPlay = code.trim().length > 0 && compilation.errors.length === 0 && compilation.events.length > 0;
  const hasAccess = completed.length >= REQUIRED_CHALLENGES;

  useEffect(() => () => engineRef.current?.stop(), []);

  const handlePlay = async () => {
    if (!canPlay) return;
    engineRef.current?.stop();
    engineRef.current = new AudioEngine();
    setActiveStep(null);
    setIsPlaying(true);
    setHasPlayed(false);

    try {
      await engineRef.current.play(compilation.events, {
        onStep: setActiveStep,
        onEnd: () => {
          setActiveStep(null);
          setIsPlaying(false);
          setHasPlayed(true);
        },
      });
    } catch {
      setActiveStep(null);
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    engineRef.current?.stop();
    setActiveStep(null);
    setIsPlaying(false);
  };

  const handleClear = () => {
    handleStop();
    setCode('');
    setHasPlayed(false);
  };

  const handleDownload = () => {
    if (!code.trim()) return;
    const file = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'minha-composicao.codestar';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) {
    return <div className="dashboard-container" role="status">Carregando seu progresso...</div>;
  }

  if (profile?.role === 'teacher') {
    return (
      <main className="dashboard-container music-studio-locked">
        <section className="dashboard-card">
          <h1 className="dashboard-title">Estúdio para alunos</h1>
          <p className="dashboard-subtitle">A criação livre de ritmos está disponível na experiência do aluno.</p>
          <Link href="/dashboard" className="dashboard-primary-btn">Voltar ao painel</Link>
        </section>
      </main>
    );
  }

  if (!hasAccess) {
    return (
      <main className="dashboard-container music-studio-locked" data-testid="music-studio-locked">
        <section className="dashboard-card">
          <span className="studio-lock-icon" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </span>
          <h1 className="dashboard-title">Estúdio de criação bloqueado</h1>
          <p className="dashboard-subtitle">
            Conclua {REQUIRED_CHALLENGES} desafios da trilha para liberar a criação livre de ritmos.
          </p>
          <p className="stat-detail">Seu progresso: {completed.length}/{REQUIRED_CHALLENGES}</p>
          <Link href="/trilha" className="dashboard-primary-btn">Continuar a trilha</Link>
        </section>
      </main>
    );
  }

  const statusClass = compilation.errors.length > 0
    ? 'is-error'
    : hasPlayed
      ? 'is-success'
      : '';
  const statusTitle = isPlaying
    ? 'Reproduzindo sua composição'
    : compilation.errors.length > 0
      ? 'Revise o código'
      : hasPlayed
        ? 'Reprodução concluída'
        : canPlay
          ? 'Composição pronta'
          : 'Comece a criar';
  const statusMessage = isPlaying
    ? 'Acompanhe o passo ativo e ouça a sequência.'
    : compilation.errors[0]?.message
      ?? (canPlay
        ? 'Seu código está válido. Reproduza para conferir o ritmo.'
        : 'Digite comandos no editor ou escolha um modelo para começar.');

  return (
    <main className="dashboard-container music-studio-page" data-testid="music-studio">
      <header className="music-studio-header">
        <div className="music-studio-heading">
          <span className="music-studio-eyebrow">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            Criação livre
          </span>
          <h1 className="music-studio-title">Estúdio de música</h1>
          <p className="music-studio-subtitle">
            Crie um ritmo sem objetivo de desafio. Combine instrumentos, pausas e repetições; depois reproduza e salve seu código.
          </p>
        </div>
        <div className="music-studio-actions">
          <Link href="/dashboard" className="studio-button">Voltar ao painel</Link>
          <button type="button" className="studio-button" onClick={handleDownload} disabled={!code.trim()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
              <path d="M5 17v3h14v-3" />
            </svg>
            Salvar código
          </button>
        </div>
      </header>

      <section className="music-studio-presets" aria-labelledby="studio-presets-title">
        <h2 id="studio-presets-title" className="studio-section-title">Comece por um modelo</h2>
        <p className="studio-section-copy">Escolha uma base e altere os comandos como quiser.</p>
        <div className="studio-preset-list">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="studio-button studio-preset-button"
              onClick={() => {
                handleStop();
                setCode(preset.code);
                setHasPlayed(false);
              }}
              disabled={isPlaying}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      <div className="music-studio-layout">
        <section className="music-studio-panel" aria-label="Editor da composição">
          <div className="studio-panel-heading">
            <div>
              <h2 className="studio-section-title">Sua composição</h2>
              <p className="studio-panel-kicker">O editor mostra as cores dos comandos e instrumentos.</p>
            </div>
            <span className="editor-stats">{compilation.totalSteps} passos</span>
          </div>

          <CodeEditor
            value={code}
            onChange={(nextCode) => {
              setCode(nextCode);
              setHasPlayed(false);
            }}
            errors={compilation.errors}
            disabled={isPlaying}
          />

          <div className="studio-editor-actions">
            {isPlaying ? (
              <button type="button" className="studio-button danger" onClick={handleStop}>
                Parar reprodução
              </button>
            ) : (
              <button type="button" className="studio-button primary" onClick={handlePlay} disabled={!canPlay}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
                Reproduzir composição
              </button>
            )}
            <button type="button" className="studio-button" onClick={handleClear} disabled={isPlaying || !code}>
              Limpar editor
            </button>
          </div>
        </section>

        <aside className="studio-preview-column" aria-label="Prévia da composição">
          <RhythmVisualizer
            events={compilation.errors.length === 0 ? compilation.events : []}
            activeStep={activeStep}
            totalSteps={compilation.totalSteps}
          />

          <section className={`studio-status-card ${statusClass}`} role="status" aria-live="polite">
            <h2 className="studio-status-title">{statusTitle}</h2>
            <p className="studio-status-message">{statusMessage}</p>
          </section>

          <section className="music-studio-command-guide" aria-labelledby="studio-command-guide-title">
            <h2 id="studio-command-guide-title" className="studio-section-title">Guia rápido</h2>
            <p className="studio-section-copy">Cada instrução ocupa um passo; `WAIT` cria silêncio.</p>
            <div className="studio-command-grid">
              <div className="studio-command-card"><code>INSTRUMENT</code><p>Seleciona kick, snare ou hihat.</p></div>
              <div className="studio-command-card"><code>PLAY</code><p>Toca o instrumento selecionado.</p></div>
              <div className="studio-command-card"><code>WAIT</code><p>Adiciona uma pausa de um passo.</p></div>
              <div className="studio-command-card"><code>REPEAT</code><p>Repete um bloco de instruções.</p></div>
              <div className="studio-command-card"><code>END</code><p>Encerra o bloco de repetição.</p></div>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
