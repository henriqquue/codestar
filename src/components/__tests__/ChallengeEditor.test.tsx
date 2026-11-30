import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChallengeEditor } from '../ChallengeEditor';

// Mock useRouter
const mockPush = jest.fn();
let mockIsDemo = false;
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: jest.fn(),
  }),
}));

// Mock AudioEngine
jest.mock('../../audio/engine', () => {
  return {
    AudioEngine: jest.fn().mockImplementation(() => ({
      play: jest.fn(),
      stop: jest.fn(),
    })),
  };
});

// Mock Supabase
const mockInsert = jest.fn().mockResolvedValue({ error: null });
const mockUpdate = jest.fn().mockReturnValue({
  eq: jest.fn().mockReturnValue({
    eq: jest.fn().mockResolvedValue({ error: null }),
  }),
});
const mockSelect = jest.fn().mockReturnValue({
  eq: jest.fn().mockReturnValue({
    order: jest.fn().mockResolvedValue({
      data: [{ id: 'class-1', name: 'Turma A' }],
      error: null,
    }),
    eq: jest.fn().mockReturnValue({
      single: jest.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    }),
  }),
});

const mockSupabase = {
  from: jest.fn().mockImplementation((table: string) => {
    if (table === 'classes') {
      return { select: mockSelect };
    }
    return {
      insert: mockInsert,
      update: mockUpdate,
      select: mockSelect,
    };
  }),
};

jest.mock('../../lib/supabase/client', () => ({
  createClient: () => mockSupabase,
}));

// Mock Auth
jest.mock('../../lib/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'teacher-1' },
    profile: { id: 'teacher-1', role: 'teacher', name: 'Prof. Carlos' },
    loading: false,
    isDemo: mockIsDemo,
  }),
}));

describe('ChallengeEditor Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockIsDemo = false;
    mockInsert.mockReset().mockResolvedValue({ error: null });
  });

  it('renderiza os campos básicos do editor', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => {
      expect(screen.getByTestId('challenge-editor')).toBeInTheDocument();
    });

    expect(screen.getByTestId('input-title')).toBeInTheDocument();
    expect(screen.getByTestId('select-class')).toBeInTheDocument();
    expect(screen.getByTestId('textarea-objective')).toBeInTheDocument();
    expect(screen.getByTestId('textarea-instructions')).toBeInTheDocument();
    expect(screen.getByTestId('btn-play-pattern')).toBeInTheDocument();
    expect(screen.getByTestId('btn-test-solution')).toBeInTheDocument();
    expect(screen.getByTestId('btn-save-draft')).toBeInTheDocument();
    expect(screen.getByTestId('btn-save-publish')).toBeInTheDocument();
  });

  it('mostra erro de persistência em conta real em vez de salvar uma cópia local como se tivesse publicado', async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: 'permissão negada' } });
    render(<ChallengeEditor />);

    await waitFor(() => expect(screen.getByTestId('challenge-editor')).toBeInTheDocument());
    fireEvent.change(screen.getByTestId('input-title'), { target: { value: 'Desafio da turma' } });
    fireEvent.change(screen.getByTestId('textarea-objective'), { target: { value: 'Executar o padrão proposto.' } });
    fireEvent.change(screen.getByTestId('textarea-instructions'), { target: { value: 'Monte o ritmo no editor.' } });
    fireEvent.click(screen.getByTestId('btn-save-draft'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/permissão negada/i);
    expect(localStorage.getItem('codestar_demo_custom_challenges')).toBeNull();
  });

  it('salva desafios no armazenamento local somente no modo demonstração', async () => {
    mockIsDemo = true;
    render(<ChallengeEditor />);

    await waitFor(() => expect(screen.getByTestId('challenge-editor')).toBeInTheDocument());
    fireEvent.change(screen.getByTestId('input-title'), { target: { value: 'Desafio da demonstração' } });
    fireEvent.change(screen.getByTestId('textarea-objective'), { target: { value: 'Executar o padrão proposto.' } });
    fireEvent.change(screen.getByTestId('textarea-instructions'), { target: { value: 'Monte o ritmo no editor.' } });
    fireEvent.click(screen.getByTestId('btn-save-draft'));

    expect(await screen.findByText(/salvo como rascunho com sucesso na demonstração/i)).toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem('codestar_demo_custom_challenges') || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ title: 'Desafio da demonstração', published: false });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('permite adicionar e remover passos na grade rítmica', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => {
      expect(screen.getByTestId('steps-grid-editor')).toBeInTheDocument();
    });

    // Inicialmente tem 4 passos (kick, pausa, snare, pausa)
    expect(screen.getByTestId('step-slot-0')).toBeInTheDocument();
    expect(screen.getByTestId('step-slot-3')).toBeInTheDocument();

    // Adiciona um 5º passo
    const addBtn = screen.getByTestId('btn-add-step');
    fireEvent.click(addBtn);

    expect(screen.getByTestId('step-slot-4')).toBeInTheDocument();

    // Remove o último passo
    const removeBtn = screen.getByTestId('btn-remove-step-4');
    fireEvent.click(removeBtn);

    expect(screen.queryByTestId('step-slot-4')).not.toBeInTheDocument();
  });

  it('exibe erros de validação quando campos obrigatórios estão vazios', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-save-draft')).toBeInTheDocument();
    });

    // Limpa título e tenta salvar rascunho
    const titleInput = screen.getByTestId('input-title');
    fireEvent.change(titleInput, { target: { value: '' } });

    const saveDraftBtn = screen.getByTestId('btn-save-draft');
    fireEvent.click(saveDraftBtn);

    await waitFor(() => {
      expect(screen.getByText('O título do desafio é obrigatório.')).toBeInTheDocument();
    });
  });

  it('impede publicação se a solução de referência falhar no teste do desafio', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-save-publish')).toBeInTheDocument();
    });

    // Preenche título, objetivo e instruções válidos
    fireEvent.change(screen.getByTestId('input-title'), { target: { value: 'Desafio Teste' } });
    fireEvent.change(screen.getByTestId('textarea-objective'), { target: { value: 'Objetivo teste' } });
    fireEvent.change(screen.getByTestId('textarea-instructions'), { target: { value: 'Instruções teste' } });

    // Coloca solução errada
    const solutionInput = screen.getByTestId('textarea-reference-solution');
    fireEvent.change(solutionInput, { target: { value: 'INSTRUMENT hihat\nPLAY' } });

    // Clica em Publicar
    const publishBtn = screen.getByTestId('btn-save-publish');
    fireEvent.click(publishBtn);

    await waitFor(() => {
      expect(screen.getByTestId('error-reference-solution')).toHaveTextContent(
        /Para publicar, a solução deve resolver o desafio/
      );
    });

    // Supabase insert NÃO deve ter sido chamado com published=true
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('exige turma de destino para que um desafio publicado possa chegar aos alunos', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => expect(screen.getByTestId('challenge-editor')).toBeInTheDocument());
    fireEvent.change(screen.getByTestId('input-title'), { target: { value: 'Desafio publicado' } });
    fireEvent.change(screen.getByTestId('textarea-objective'), { target: { value: 'Executar o padrão proposto.' } });
    fireEvent.change(screen.getByTestId('textarea-instructions'), { target: { value: 'Monte o ritmo no editor.' } });
    fireEvent.click(screen.getByTestId('btn-save-publish'));

    expect(await screen.findByText(/selecione uma turma para publicar/i)).toBeInTheDocument();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('permite testar a solução de referência e exibe o feedback visual', async () => {
    render(<ChallengeEditor />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-test-solution')).toBeInTheDocument();
    });

    // Testa com a solução padrão que bate com o ritmo inicial (kick - snare -)
    const testBtn = screen.getByTestId('btn-test-solution');
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByTestId('test-solution-result')).toHaveTextContent(
        /Solução de referência válida/
      );
    });
  });
});
