'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { OFFICIAL_CHALLENGES } from '@/src/challenge/catalog';
import { Challenge } from '@/src/challenge/challenge';
import { useProgress } from '@/src/progress/ProgressContext';
import { computeTrailState } from '@/src/progress/types';
import { ChallengeSidebarNav } from '@/src/components/ChallengeSidebarNav';
import { getChallengeByIdAsync, fetchPublishedClassChallenges } from '@/src/lib/challengesService';
import Link from 'next/link';

// Import dinâmico do ChallengeWorkspace sem SSR para isolar a Web Audio API
const ChallengeWorkspace = dynamic(
  () =>
    import('@/src/components/ChallengeWorkspace').then((mod) => mod.ChallengeWorkspace),
  { ssr: false }
);

interface ChallengePageProps {
  params: Promise<{ id: string }>;
}

export default function ChallengePage({ params }: ChallengePageProps) {
  const router = useRouter();
  const { completed, markCompleted, recordAttempt } = useProgress();

  // Next.js 16 App Router params é Promise
  const resolvedParams = React.use(params);
  // O id pode vir codificado na URL caso tenha dois pontos (ex: custom%3Auuid)
  const challengeId = decodeURIComponent(resolvedParams.id);

  const [currentChallenge, setCurrentChallenge] = useState<Challenge | null | undefined>(undefined);
  const [allChallenges, setAllChallenges] = useState<Challenge[]>(OFFICIAL_CHALLENGES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadChallengeData() {
      setLoading(true);
      try {
        const [ch, classList] = await Promise.all([
          getChallengeByIdAsync(challengeId),
          fetchPublishedClassChallenges(),
        ]);

        if (mounted) {
          setCurrentChallenge(ch || null);
          setAllChallenges([...OFFICIAL_CHALLENGES, ...classList]);
          setLoading(false);
        }
      } catch {
        if (mounted) {
          setCurrentChallenge(null);
          setLoading(false);
        }
      }
    }

    loadChallengeData();
    return () => {
      mounted = false;
    };
  }, [challengeId]);

  // Calcula estado dos nós da trilha inteira (oficiais + turma)
  const trailStates = computeTrailState(allChallenges, completed);
  const currentState = currentChallenge ? trailStates[currentChallenge.id] : undefined;

  if (loading) {
    return (
      <div className="dashboard-container" data-testid="challenge-loading">
        <div className="dashboard-skeleton-header">
          <div className="skeleton-line line-title"></div>
          <div className="skeleton-line line-subtitle"></div>
        </div>
      </div>
    );
  }

  // Se o desafio for desconhecido
  if (!currentChallenge) {
    return (
      <div className="challenge-not-found-container">
        <div className="not-found-card">
          <span className="not-found-icon">🔍</span>
          <h2>Desafio não encontrado</h2>
          <p>O desafio &quot;{challengeId}&quot; não existe na trilha de aprendizado.</p>
          <Link href="/trilha" className="not-found-back-link">
            ← Voltar para a Trilha
          </Link>
        </div>
      </div>
    );
  }

  // Se o nó estiver bloqueado pela sequência da trilha
  if (currentState === 'locked') {
    return (
      <div className="challenge-locked-container" role="alert">
        <div className="locked-card">
          <span className="locked-icon">🔒</span>
          <h2>Desafio Bloqueado</h2>
          <p>Você precisa concluir os desafios anteriores na trilha antes de acessar este ritmo.</p>
          <Link href="/trilha" className="locked-back-link">
            ← Voltar para a Trilha
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="challenge-page-wrapper">
      {/* Menu Lateral de Navegação entre Desafios */}
      <ChallengeSidebarNav
        challenges={allChallenges}
        currentChallenge={currentChallenge}
        trailStates={trailStates}
        onNavigate={(nextId) => {
          router.push(`/desafio/${encodeURIComponent(nextId)}`);
        }}
      />

      {/* Área Principal de Resolução */}
      <main className="challenge-main-area">
        <div className="challenge-top-bar">
          <Link href="/trilha" className="challenge-back-link">
            ← Voltar para a Trilha
          </Link>
          <div className="challenge-status-badge">
            {currentState === 'completed' ? (
              <span className="badge-done">✓ Concluído</span>
            ) : (
              <span className="badge-active">▶ Em Andamento</span>
            )}
          </div>
        </div>

        <ChallengeWorkspace
          challenge={currentChallenge}
          onCompleted={() => {
            markCompleted(currentChallenge.id);
          }}
          onAttempt={() => {
            recordAttempt(currentChallenge.id);
          }}
        />
      </main>
    </div>
  );
}
