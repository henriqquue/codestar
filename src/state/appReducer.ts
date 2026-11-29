import { UiState } from '../components/RunControls';
import { ChallengeCheckResult } from '../challenge/challenge';
import { CompilationResult } from '../dsl';

export type { UiState };

/**
 * Subfase da reprodução dentro do estado de topo 'playing':
 * - 'student': tocando o ritmo composto pelo aluno
 * - 'gap': pausa de 1 passo (0,6 s) entre o ritmo do aluno e o esperado
 * - 'expected': tocando o ritmo esperado (automático ou manual)
 */
export type PlayingPhase = 'student' | 'gap' | 'expected';

export interface AppState {
  uiState: UiState;
  code: string;
  compilation: CompilationResult | null;
  activeStep: number | null;
  checkResult: ChallengeCheckResult | null;
  playingPhase: PlayingPhase | null;
  prePlayUiState: UiState | null;
}

export type AppAction =
  | { type: 'TYPE_CODE'; payload: string }
  | { type: 'COMPILE_RESULT'; payload: CompilationResult }
  | { type: 'START_PLAYING' }
  | { type: 'STEP_CHANGED'; payload: number }
  | { type: 'FINISH_PLAYING'; payload: ChallengeCheckResult }
  | {
      type: 'FINISH_STUDENT_PLAYING';
      payload: { checkResult: ChallengeCheckResult; willPlayExpected: boolean };
    }
  | { type: 'START_EXPECTED_PLAYING' }
  | { type: 'FINISH_EXPECTED_PLAYING' }
  | { type: 'STOP_PLAYING' }
  | { type: 'CLEAR_CODE' };

export const initialState: AppState = {
  uiState: 'initial',
  code: '',
  compilation: null,
  activeStep: null,
  checkResult: null,
  playingPhase: null,
  prePlayUiState: null,
};

function resolveNonPlayingUiState(
  compilation: CompilationResult | null,
  code: string,
  checkResult: ChallengeCheckResult | null
): UiState {
  if (checkResult?.success) {
    return 'completed';
  }
  if (code.trim() === '') {
    return 'initial';
  }
  if (compilation) {
    if (compilation.errors.length > 0) {
      return 'error';
    }
    if (compilation.events.length > 0) {
      return 'valid';
    }
    return 'initial';
  }
  return 'valid';
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'TYPE_CODE': {
      const newCode = action.payload;
      // Código vazio retorna imediatamente ao estado 'initial'
      if (newCode.trim() === '') {
        return {
          ...state,
          code: newCode,
          uiState: 'initial',
          compilation: null,
          activeStep: null,
          checkResult: null,
          playingPhase: null,
          prePlayUiState: null,
        };
      }
      // Qualquer alteração enquanto o usuário digita transita para 'editing'
      return {
        ...state,
        code: newCode,
        uiState: 'editing',
        activeStep: null,
        playingPhase: null,
        prePlayUiState: null,
      };
    }

    case 'COMPILE_RESULT': {
      // Se o código foi limpo no meio tempo, mantém initial
      if (state.code.trim() === '') {
        return {
          ...state,
          uiState: 'initial',
          compilation: null,
          activeStep: null,
          checkResult: null,
          playingPhase: null,
          prePlayUiState: null,
        };
      }

      const comp = action.payload;
      if (comp.errors.length > 0) {
        if (state.uiState === 'playing') {
          return {
            ...state,
            compilation: comp,
            checkResult: null,
            prePlayUiState: 'error',
          };
        }
        return {
          ...state,
          uiState: 'error',
          compilation: comp,
          activeStep: null,
          checkResult: null,
        };
      }

      // Código válido sem erros e com eventos rítmicos gerados
      if (comp.events.length > 0) {
        if (state.uiState === 'playing') {
          return {
            ...state,
            compilation: comp,
            prePlayUiState: state.checkResult?.success ? 'completed' : 'valid',
          };
        }
        return {
          ...state,
          uiState: 'valid',
          compilation: comp,
          activeStep: null,
        };
      }

      // Código sem erros mas sem batidas/passos executáveis (ex: apenas comentários ou linhas vazias)
      if (state.uiState === 'playing') {
        return {
          ...state,
          compilation: comp,
          prePlayUiState: 'initial',
        };
      }
      return {
        ...state,
        uiState: 'initial',
        compilation: comp,
        activeStep: null,
      };
    }

    case 'START_PLAYING':
      return {
        ...state,
        uiState: 'playing',
        playingPhase: 'student',
        activeStep: 0,
        prePlayUiState: state.uiState,
      };

    case 'STEP_CHANGED':
      return {
        ...state,
        activeStep: action.payload,
      };

    case 'FINISH_PLAYING': {
      const res = action.payload;
      return {
        ...state,
        uiState: res.success ? 'completed' : 'valid',
        activeStep: null,
        checkResult: res,
        playingPhase: null,
        prePlayUiState: null,
      };
    }

    case 'FINISH_STUDENT_PLAYING': {
      const { checkResult, willPlayExpected } = action.payload;
      const resolvedNextState: UiState = checkResult.success ? 'completed' : 'valid';
      if (willPlayExpected) {
        return {
          ...state,
          uiState: 'playing',
          playingPhase: 'gap',
          activeStep: null,
          checkResult,
          prePlayUiState: resolvedNextState,
        };
      }
      return {
        ...state,
        uiState: resolvedNextState,
        playingPhase: null,
        activeStep: null,
        checkResult,
        prePlayUiState: null,
      };
    }

    case 'START_EXPECTED_PLAYING':
      return {
        ...state,
        uiState: 'playing',
        playingPhase: 'expected',
        activeStep: 0,
        prePlayUiState: state.uiState === 'playing' ? state.prePlayUiState : state.uiState,
      };

    case 'FINISH_EXPECTED_PLAYING': {
      const nextUiState =
        state.prePlayUiState ??
        resolveNonPlayingUiState(state.compilation, state.code, state.checkResult);
      return {
        ...state,
        uiState: nextUiState,
        playingPhase: null,
        activeStep: null,
        prePlayUiState: null,
      };
    }

    case 'STOP_PLAYING': {
      const nextUiState =
        state.prePlayUiState ??
        (state.checkResult?.success
          ? 'completed'
          : state.compilation?.errors.length
            ? 'error'
            : 'valid');
      return {
        ...state,
        uiState: nextUiState,
        activeStep: null,
        playingPhase: null,
        prePlayUiState: null,
      };
    }

    case 'CLEAR_CODE':
      return {
        ...initialState,
      };

    default:
      return state;
  }
}
