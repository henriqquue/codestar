import React, { act } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ChallengeWorkspace } from '../ChallengeWorkspace';
import { MVP_CHALLENGE, Challenge } from '../../challenge/challenge';
import { compileCode } from '../../dsl';

const mockPlay = jest.fn();
const mockStop = jest.fn();
const mockDispose = jest.fn();

jest.mock('../../audio/engine', () => {
  return {
    BPM: 100,
    STEP_SECONDS: 0.6,
    AudioEngine: jest.fn().mockImplementation(() => ({
      play: mockPlay,
      stop: mockStop,
      isPlaying: jest.fn().mockReturnValue(false),
      dispose: mockDispose,
    })),
  };
});

describe('Componente ChallengeWorkspace - Fluxo de Interface e Estados', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPlay.mockReset().mockResolvedValue(undefined);
    mockStop.mockReset();
    mockDispose.mockReset();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('exibe o estado error e desabilita o botão Executar ao digitar PLAY e aguardar o debounce de 400 ms', () => {
    // Preparar
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const editor = screen.getByLabelText(/código dsl/i);
    const runButton = screen.getByRole('button', { name: /executar ritmo/i });

    // Agir: digita "PLAY" (sem selecionar instrumento, causando erro semântico)
    fireEvent.change(editor, { target: { value: 'PLAY' } });

    // Estado antes do timer deve ser editing
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('editing');

    // Avança o tempo do debounce
    act(() => {
      jest.advanceTimersByTime(400);
    });

    // Conferir
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('error');
    expect(runButton).toBeDisabled();
  });

  it('exibe o estado valid e habilita o botão Executar ao digitar a solução de referência e aguardar 400 ms', () => {
    // Preparar
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const editor = screen.getByLabelText(/código dsl/i);
    const runButton = screen.getByRole('button', { name: /executar ritmo/i });

    // Agir: insere o código do gabarito oficial do MVP
    fireEvent.change(editor, { target: { value: MVP_CHALLENGE.referenceSolution } });

    // Avança o debounce
    act(() => {
      jest.advanceTimersByTime(400);
    });

    // Conferir
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('valid');
    expect(runButton).toBeEnabled();
  });

  it('atualiza o indicador "Estado:" no rodapé refletindo cada transição da máquina de estados', () => {
    // Preparar
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const stateBadge = screen.getByText(/estado:/i).parentElement;
    const editor = screen.getByLabelText(/código dsl/i);

    // Conferir estado inicial
    expect(stateBadge).toHaveTextContent('initial');

    // Agir: inicia digitação
    fireEvent.change(editor, { target: { value: 'INSTRUMENT kick' } });

    // Conferir estado de edição
    expect(stateBadge).toHaveTextContent('editing');

    // Agir: avança temporizador de compilação
    act(() => {
      jest.advanceTimersByTime(400);
    });

    // Apenas instrumento sem batidas volta a initial
    expect(stateBadge).toHaveTextContent('initial');

    // Agir: adiciona batida válida
    fireEvent.change(editor, { target: { value: 'INSTRUMENT kick\nPLAY' } });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    // Conferir transição para valid
    expect(stateBadge).toHaveTextContent('valid');
  });

  it('notifica onAttempt ao clicar em Executar', async () => {
    // Preparar
    const onAttempt = jest.fn();
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} onAttempt={onAttempt} />);
    const editor = screen.getByLabelText(/código dsl/i);
    const runButton = screen.getByRole('button', { name: /executar ritmo/i });

    fireEvent.change(editor, { target: { value: MVP_CHALLENGE.referenceSolution } });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    // Agir
    fireEvent.click(runButton);

    // Conferir
    expect(onAttempt).toHaveBeenCalledTimes(1);
  });

  it('reproduz o ritmo esperado uma única vez após 0,6 s do fim do ritmo do aluno e alterna rótulos', async () => {
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const editor = screen.getByLabelText(/código dsl/i);
    const runButton = screen.getByRole('button', { name: /executar ritmo/i });

    // Código válido porém incompleto (1 batida)
    fireEvent.change(editor, { target: { value: 'INSTRUMENT kick\nPLAY' } });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    await act(async () => {
      fireEvent.click(runButton);
    });

    // Durante o ritmo do aluno, exibe "Seu ritmo"
    expect(mockPlay).toHaveBeenCalledTimes(1);
    const phaseLabel = screen.getByTestId('visualizer-phase-label');
    expect(phaseLabel).toHaveTextContent('Seu ritmo');
    expect(phaseLabel).toHaveAttribute('aria-live', 'polite');

    // Simula fim do ritmo do aluno
    const studentHandlers = mockPlay.mock.calls[0][1];
    act(() => {
      studentHandlers.onEnd();
    });

    // Antes dos 0,6 s, ainda não iniciou a reprodução do esperado
    expect(mockPlay).toHaveBeenCalledTimes(1);

    // Avança a pausa de 1 passo (600 ms)
    await act(async () => {
      jest.advanceTimersByTime(600);
    });

    // Agora tocou o ritmo esperado uma única vez e trocou o rótulo para "Ritmo esperado"
    expect(mockPlay).toHaveBeenCalledTimes(2);
    const expectedEvents = compileCode(MVP_CHALLENGE.referenceSolution).events;
    expect(mockPlay.mock.calls[1][0]).toEqual(expectedEvents);
    expect(screen.getByTestId('visualizer-phase-label')).toHaveTextContent('Ritmo esperado');

    // Simula fim do ritmo esperado: não dispara novamente
    const expectedHandlers = mockPlay.mock.calls[1][1];
    act(() => {
      expectedHandlers.onEnd();
    });
    expect(mockPlay).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/quase lá/i)).toBeInTheDocument();
  });

  it('botão manual "Ouvir ritmo esperado" toca mesmo sem código ou com erro semântico', async () => {
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const expectedBtn = screen.getByRole('button', { name: /ouvir ritmo esperado/i });

    // 1. Sem código digitado (estado initial): toca áudio, mas não revela a resposta no visualizador
    await act(async () => {
      fireEvent.click(expectedBtn);
    });
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('visualizer-phase-label')).toHaveTextContent('Ritmo esperado');
    expect(screen.queryByText('PAUSA')).toBeNull();
    expect(screen.getByText(/escreva seu código para ver o ritmo aqui/i)).toBeInTheDocument();

    const firstHandlers = mockPlay.mock.calls[0][1];
    act(() => {
      firstHandlers.onEnd();
    });
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('initial');

    // 2. Com erro no código (estado error)
    const editor = screen.getByLabelText(/código dsl/i);
    fireEvent.change(editor, { target: { value: 'PLAY' } });
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('error');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /ouvir ritmo esperado/i }));
    });
    expect(mockPlay).toHaveBeenCalledTimes(2);

    const secondHandlers = mockPlay.mock.calls[1][1];
    act(() => {
      secondHandlers.onEnd();
    });
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('error');
  });

  it('oculta o botão "Ouvir ritmo esperado" quando o desafio não possui solução de referência', () => {
    const challengeWithoutRef: Challenge = {
      ...MVP_CHALLENGE,
      id: 'custom:sem-referencia',
      referenceSolution: '',
    };

    render(<ChallengeWorkspace challenge={challengeWithoutRef} />);
    expect(screen.queryByRole('button', { name: /ouvir ritmo esperado/i })).toBeNull();
  });

  it('cancela timers pendentes e interrompe áudio ao desmontar o componente', async () => {
    const { unmount } = render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const editor = screen.getByLabelText(/código dsl/i);

    fireEvent.change(editor, { target: { value: 'INSTRUMENT kick\nPLAY' } });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /executar ritmo/i }));
    });

    const studentHandlers = mockPlay.mock.calls[0][1];
    act(() => {
      studentHandlers.onEnd();
    });

    // Desmonta durante a pausa de 600 ms
    unmount();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockStop).toHaveBeenCalled();
    expect(mockDispose).toHaveBeenCalled();
  });

  it('botão Parar cancela a pausa entre ritmos ou a reprodução esperada e retorna ao estado adequado', async () => {
    render(<ChallengeWorkspace challenge={MVP_CHALLENGE} />);
    const editor = screen.getByLabelText(/código dsl/i);

    fireEvent.change(editor, { target: { value: MVP_CHALLENGE.referenceSolution } });
    act(() => {
      jest.advanceTimersByTime(400);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /executar ritmo/i }));
    });

    const studentHandlers = mockPlay.mock.calls[0][1];
    act(() => {
      studentHandlers.onEnd();
    });

    // Durante a pausa de 600ms, clica em PARAR
    fireEvent.click(screen.getByRole('button', { name: /parar reprodução/i }));

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    // Não tocou o ritmo esperado após cancelar
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockStop).toHaveBeenCalled();
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('completed');

    // Testa também botão LIMPAR
    fireEvent.click(screen.getByRole('button', { name: /limpar código/i }));
    expect(screen.getByText(/estado:/i).parentElement).toHaveTextContent('initial');
  });
});
