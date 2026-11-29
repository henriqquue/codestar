import { OFFICIAL_CHALLENGES } from '../catalog';
import { checkChallenge, Challenge } from '../challenge';
import { getExpectedRhythmEvents } from '../expectedRhythm';
import { compileCode } from '../../dsl';
import { customChallengeRowToChallenge } from '../../lib/teacher/challengeManager';

describe('Soluções de referência e getExpectedRhythmEvents', () => {
  it.each(OFFICIAL_CHALLENGES)(
    'desafio oficial "$id" possui solução de referência que compila sem erros e cumpre o próprio desafio',
    (challenge) => {
      expect(challenge.referenceSolution.trim().length).toBeGreaterThan(0);

      const compilation = compileCode(challenge.referenceSolution);
      expect(compilation.errors).toEqual([]);
      expect(compilation.events.length).toBeGreaterThan(0);

      const check = checkChallenge(compilation.events, challenge, {
        source: challenge.referenceSolution,
        ast: compilation.ast,
      });
      expect(check.success).toBe(true);
    }
  );

  it('retorna os eventos esperados para um desafio oficial válido', () => {
    const result = getExpectedRhythmEvents(OFFICIAL_CHALLENGES[0]);
    expect(result.available).toBe(true);
    if (result.available) {
      expect(result.events.length).toBeGreaterThan(0);
      expect(result.totalSteps).toBeGreaterThan(0);
    }
  });

  it('retorna indisponível sem lançar exceção quando a referência está ausente', () => {
    const noRefChallenge: Challenge = {
      ...OFFICIAL_CHALLENGES[0],
      id: 'custom:sem-ref',
      referenceSolution: '   ',
    };

    const result = getExpectedRhythmEvents(noRefChallenge);
    expect(result).toEqual({ available: false, reason: 'missing' });
    expect(getExpectedRhythmEvents(null)).toEqual({ available: false, reason: 'missing' });
    expect(getExpectedRhythmEvents(undefined)).toEqual({ available: false, reason: 'missing' });
  });

  it('retorna indisponível sem lançar exceção quando a referência é inválida ou sem passos', () => {
    const syntaxErrChallenge: Challenge = {
      ...OFFICIAL_CHALLENGES[0],
      id: 'custom:erro-sintaxe',
      referenceSolution: 'COMANDO_INVALIDO',
    };
    expect(getExpectedRhythmEvents(syntaxErrChallenge)).toEqual({
      available: false,
      reason: 'invalid',
    });

    const commentsOnlyChallenge: Challenge = {
      ...OFFICIAL_CHALLENGES[0],
      id: 'custom:so-comentario',
      referenceSolution: '# apenas comentário',
    };
    expect(getExpectedRhythmEvents(commentsOnlyChallenge)).toEqual({
      available: false,
      reason: 'invalid',
    });
  });

  it('funciona para desafios personalizados convertidos do banco', () => {
    const customChallenge = customChallengeRowToChallenge(
      {
        id: '1234-abcd',
        teacher_id: 'teacher-1',
        class_id: 'class-1',
        title: 'Ritmo da Turma',
        objective: 'Tocar bumbo e caixa',
        instructions: 'Use kick e snare',
        spec: { kind: 'pattern', steps: ['kick', 'snare'] },
        reference_solution: 'INSTRUMENT kick\nPLAY\nINSTRUMENT snare\nPLAY',
        published: true,
      },
      4
    );

    const result = getExpectedRhythmEvents(customChallenge);
    expect(result.available).toBe(true);
    if (result.available) {
      expect(result.totalSteps).toBe(2);
      expect(result.events).toHaveLength(2);
      expect(result.events[0]).toMatchObject({ type: 'play', instrument: 'kick', stepIndex: 0 });
      expect(result.events[1]).toMatchObject({ type: 'play', instrument: 'snare', stepIndex: 1 });
    }
  });
});
