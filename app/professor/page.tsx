'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ProfessorDefaultPage() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('codestar_demo_role', 'teacher');
      router.replace('/dashboard');
    }
  }, [router]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0d131f',
        color: '#f8fafc',
        fontFamily: 'sans-serif',
        gap: '12px',
      }}
    >
      <div style={{ fontSize: '2rem' }}>👨‍🏫</div>
      <h1 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Entrando no CodeStar como Professor...</h1>
      <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Redirecionando para o painel de turmas e desafios...</p>
    </div>
  );
}
