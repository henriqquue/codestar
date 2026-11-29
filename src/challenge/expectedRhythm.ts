import { Challenge } from './challenge';
import { compileCode, RhythmEvent } from '../dsl';

export type ExpectedRhythmResult =
  | {
      available: true;
      events: RhythmEvent[];
      totalSteps: number;
    }
  | {
      available: false;
      reason: 'missing' | 'invalid';
    };

/**
 * Compila a solução de referência de um desafio na DSL para obter os eventos
 * do ritmo esperado. Nunca lança exceção: retorna { available: false } se
 * a solução de referência estiver ausente ou inválida.
 */
export function getExpectedRhythmEvents(
  challenge: Challenge | null | undefined
): ExpectedRhythmResult {
  const source = challenge?.referenceSolution;
  if (!source || source.trim() === '') {
    return { available: false, reason: 'missing' };
  }

  try {
    const compilation = compileCode(source);
    if (compilation.errors.length > 0 || compilation.events.length === 0) {
      return { available: false, reason: 'invalid' };
    }

    return {
      available: true,
      events: compilation.events,
      totalSteps: compilation.totalSteps,
    };
  } catch {
    return { available: false, reason: 'invalid' };
  }
}
