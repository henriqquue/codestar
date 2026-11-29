'use client';

import React, { useReducer, useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { Challenge, checkChallenge } from '../challenge/challenge';
import { getExpectedRhythmEvents } from '../challenge/expectedRhythm';
import { compileCode } from '../dsl';
import { AudioEngine, STEP_SECONDS } from '../audio/engine';
import { ChallengePanel } from './ChallengePanel';
import { CodeEditor } from './CodeEditor';
import { RhythmVisualizer } from './RhythmVisualizer';
import { RunControls } from './RunControls';
import { FeedbackPanel } from './FeedbackPanel';
import { appReducer, initialState } from '../state/appReducer';

/**
 * Controla se o ritmo esperado é reproduzido automaticamente após o ritmo do aluno.
 */
export const AUTO_PLAY_EXPECTED = true;

export interface ChallengeWorkspaceProps {
  challenge: Challenge;
  onCompleted?: () => void;
  onAttempt?: () => void;
  autoPlayExpected?: boolean;
}

export const ChallengeWorkspace: React.FC<ChallengeWorkspaceProps> = ({
  challenge,
  onCompleted,
  onAttempt,
  autoPlayExpected = AUTO_PLAY_EXPECTED,
}) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [isManualExpected, setIsManualExpected] = useState(false);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const gapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playbackSessionRef = useRef<number>(0);

  const expectedRhythm = useMemo(
    () => getExpectedRhythmEvents(challenge),
    [challenge]
  );

  const cancelAllPlayback = useCallback(() => {
    playbackSessionRef.current += 1;
    if (gapTimerRef.current !== null) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    setIsManualExpected(false);
    audioEngineRef.current?.stop();
  }, []);

  // Limpa o código e reseta estado quando o desafio mudar
  useEffect(() => {
    cancelAllPlayback();
    dispatch({ type: 'CLEAR_CODE' });
  }, [challenge.id, cancelAllPlayback]);

  // Instancia o motor de áudio uma única vez e garante limpeza no desmonte
  useEffect(() => {
    audioEngineRef.current = new AudioEngine();
    return () => {
      cancelAllPlayback();
      audioEngineRef.current?.dispose();
    };
  }, [cancelAllPlayback]);

  // Debounce de 400ms: digitar → editing → compileCode → error ou valid
  useEffect(() => {
    if (state.code.trim() === '') {
      return;
    }

    const timer = setTimeout(() => {
      const compilation = compileCode(state.code);
      dispatch({ type: 'COMPILE_RESULT', payload: compilation });
    }, 400);

    return () => clearTimeout(timer);
  }, [state.code]);

  const playExpectedSequence = useCallback(
    async (sessionId: number) => {
      if (!expectedRhythm.available) {
        return;
      }

      dispatch({ type: 'START_EXPECTED_PLAYING' });

      try {
        await audioEngineRef.current?.play(expectedRhythm.events, {
          onStep: (stepIndex) => {
            if (playbackSessionRef.current !== sessionId) return;
            dispatch({ type: 'STEP_CHANGED', payload: stepIndex });
          },
          onEnd: () => {
            if (playbackSessionRef.current !== sessionId) return;
            setIsManualExpected(false);
            dispatch({ type: 'FINISH_EXPECTED_PLAYING' });
          },
        });
      } catch (err) {
        console.error('Erro ao reproduzir ritmo esperado:', err);
        if (playbackSessionRef.current === sessionId) {
          setIsManualExpected(false);
          dispatch({ type: 'STOP_PLAYING' });
        }
      }
    },
    [expectedRhythm]
  );

  // Ação de Executar o ritmo sintetizado no navegador
  const handlePlay = useCallback(async () => {
    if (state.uiState === 'playing') {
      return;
    }

    if (!state.compilation || state.compilation.events.length === 0) {
      return;
    }

    const events = state.compilation.events;
    const sessionId = ++playbackSessionRef.current;
    if (gapTimerRef.current !== null) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }

    setIsManualExpected(false);
    dispatch({ type: 'START_PLAYING' });
    onAttempt?.();

    const stepPauseMs = (typeof STEP_SECONDS === 'number' ? STEP_SECONDS : 0.6) * 1000;

    try {
      await audioEngineRef.current?.play(events, {
        onStep: (stepIndex) => {
          if (playbackSessionRef.current !== sessionId) return;
          dispatch({ type: 'STEP_CHANGED', payload: stepIndex });
        },
        onEnd: () => {
          if (playbackSessionRef.current !== sessionId) return;

          const checkRes = checkChallenge(events, challenge, {
            source: state.code,
            ast: state.compilation?.ast ?? null,
          });
          if (checkRes.success) {
            onCompleted?.();
          }

          const willPlayExpected = autoPlayExpected && expectedRhythm.available;
          dispatch({
            type: 'FINISH_STUDENT_PLAYING',
            payload: { checkResult: checkRes, willPlayExpected },
          });

          if (willPlayExpected) {
            gapTimerRef.current = setTimeout(() => {
              gapTimerRef.current = null;
              if (playbackSessionRef.current !== sessionId) return;
              void playExpectedSequence(sessionId);
            }, stepPauseMs);
          }
        },
      });
    } catch (err) {
      console.error('Erro ao reproduzir áudio:', err);
      if (playbackSessionRef.current === sessionId) {
        dispatch({ type: 'STOP_PLAYING' });
      }
    }
  }, [
    state.uiState,
    state.compilation,
    state.code,
    challenge,
    onCompleted,
    onAttempt,
    autoPlayExpected,
    expectedRhythm.available,
    playExpectedSequence,
  ]);

  const handlePlayExpected = useCallback(() => {
    if (state.uiState === 'playing' || !expectedRhythm.available) {
      return;
    }
    const sessionId = ++playbackSessionRef.current;
    if (gapTimerRef.current !== null) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    setIsManualExpected(true);
    void playExpectedSequence(sessionId);
  }, [state.uiState, expectedRhythm.available, playExpectedSequence]);

  const handleStop = useCallback(() => {
    cancelAllPlayback();
    dispatch({ type: 'STOP_PLAYING' });
  }, [cancelAllPlayback]);

  const handleClear = useCallback(() => {
    cancelAllPlayback();
    dispatch({ type: 'CLEAR_CODE' });
  }, [cancelAllPlayback]);

  const handleReplay = useCallback(() => {
    handlePlay();
  }, [handlePlay]);

  const canExecute =
    (state.uiState === 'valid' || state.uiState === 'completed') &&
    Boolean(state.compilation && state.compilation.events.length > 0);

  const showingExpected =
    state.playingPhase === 'expected' && expectedRhythm.available && !isManualExpected;
  const visualizerEvents = showingExpected
    ? expectedRhythm.events
    : state.compilation?.events || [];
  const visualizerTotalSteps = showingExpected
    ? expectedRhythm.totalSteps
    : state.compilation?.totalSteps || 0;
  const visualizerActiveStep =
    state.playingPhase === 'expected' && isManualExpected ? null : state.activeStep;

  return (
    <div className="challenge-workspace-root">
      {/* Layout Split Screen (Painel Esquerdo + Painel Direito) */}
      <main className="app-split-layout">
        {/* Painel Esquerdo: ChallengePanel + CodeEditor */}
        <section className="panel-column panel-left" aria-label="Painel de desafios e editor de código">
          <ChallengePanel challenge={challenge} />
          <CodeEditor
            value={state.code}
            onChange={(newCode) => dispatch({ type: 'TYPE_CODE', payload: newCode })}
            errors={state.compilation?.errors || []}
            disabled={state.uiState === 'playing'}
          />
        </section>

        {/* Painel Direito: RhythmVisualizer + RunControls + FeedbackPanel */}
        <section className="panel-column panel-right" aria-label="Painel de visualização e controles">
          <RhythmVisualizer
            events={visualizerEvents}
            activeStep={visualizerActiveStep}
            totalSteps={visualizerTotalSteps}
            playbackPhase={state.playingPhase}
          />

          <RunControls
            uiState={state.uiState}
            onPlay={handlePlay}
            onStop={handleStop}
            onReplay={handleReplay}
            onClear={handleClear}
            canExecute={canExecute}
            hasExpectedRhythm={expectedRhythm.available}
            onPlayExpected={handlePlayExpected}
          />

          <FeedbackPanel
            uiState={state.uiState}
            errors={state.compilation?.errors || []}
            checkResult={state.checkResult}
            onReplay={handleReplay}
            playingPhase={state.playingPhase}
          />
        </section>
      </main>

      {/* Rodapé com indicador de estado da máquina */}
      <footer className="app-footer">
        <span className="state-indicator-badge" title="Estado interno da máquina de estados">
          Estado: <strong className="state-name">{state.uiState}</strong>
        </span>
      </footer>
    </div>
  );
};
