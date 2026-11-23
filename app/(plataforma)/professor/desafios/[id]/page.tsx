'use client';

import React from 'react';
import { ChallengeEditor } from '@/src/components/ChallengeEditor';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ProfessorEditarDesafioPage({ params }: PageProps) {
  const resolvedParams = React.use(params);
  return <ChallengeEditor challengeId={resolvedParams.id} />;
}
