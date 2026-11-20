import {
  generateClassCode,
  isValidClassCode,
  buildClassInviteLink,
  CLASS_CODE_CHARSET,
  validateChallengeSpec,
  buildSuccessCriteria,
  deriveLevelAndXp,
  customChallengeRowToChallenge,
  patternToLabel,
  patternToEvents,
  CustomChallengeRow,
} from '../challengeManager';
import { compileCode } from '@/src/dsl';
import { checkChallenge, Challenge } from '@/src/challenge/challenge';

describe('challengeManager - Funções Puras', () => {
  describe('Geração de Códigos de Turma', () => {
    it('gera código com exatamente 6 caracteres', () => {
      const code = generateClassCode();
      expect(code).toHaveLength(6);
    });

    it('não inclui caracteres ambíguos (0, O, 1, I, L)', () => {
      const ambiguous = ['0', 'O', '1', 'I', 'L'];
      for (let i = 0; i < 50; i++) {
        const code = generateClassCode();
        for (const char of ambiguous) {
          expect(code).not.toContain(char);
        }
        expect(isValidClassCode(code)).toBe(true);
      }
    });

    it('rejeita códigos com tamanho incorreto ou caracteres inválidos', () => {
      expect(isValidClassCode('ABC123')).toBe(false); // contém '1'
      expect(isValidClassCode('ABC023')).toBe(false); // contém '0'
      expect(isValidClassCode('ABCL23')).toBe(false); // contém 'L'
      expect(isValidClassCode('ABCDE')).toBe(false); // tamanho 5
      expect(isValidClassCode('ABCDEFG')).toBe(false); // tamanho 7
      expect(isValidClassCode('')).toBe(false);
    });

    it('gera link de convite formatado corretamente para o dashboard do aluno', () => {
      const link = buildClassInviteLink('https://codestar.app', 'ABC234');
      expect(link).toBe('https://codestar.app/dashboard?turma=ABC234');

      const linkTrailing = buildClassInviteLink('http://localhost:3000/', 'XYZ789');
      expect(linkTrailing).toBe('http://localhost:3000/dashboard?turma=XYZ789');
    });
  });

  describe('patternToLabel e patternToEvents', () => {
    it('converte sequência de instrumentos e pausas para rótulo textual', () => {
      const steps = ['kick', null, 'snare', 'hihat'] as const;
      expect(patternToLabel(steps as any)).toBe('K — S H');
    });

    it('converte passos para eventos de áudio compatíveis', () => {
      const steps = ['kick', null, 'snare'] as const;
      const events = patternToEvents(steps as any);
      expect(events).toEqual([
        { type: 'play', instrument: 'kick', stepIndex: 0, line: 1 },
        { type: 'wait', stepIndex: 1, line: 1 },
        { type: 'play', instrument: 'snare', stepIndex: 2, line: 1 },
      ]);
    });
  });

  describe('validateChallengeSpec', () => {
    it('aprova spec válido básico', () => {
      const res = validateChallengeSpec({
        steps: ['kick', 'snare'],
      });
      expect(res.valid).toBe(true);
      expect(Object.keys(res.errors)).toHaveLength(0);
    });

    it('rejeita spec com menos de 2 passos', () => {
      const res = validateChallengeSpec({
        steps: ['kick'],
      });
      expect(res.valid).toBe(false);
      expect(res.errors.steps).toContain('mínimo 2 passos');
    });

    it('rejeita spec com mais de 32 passos', () => {
      const steps = new Array(33).fill('kick');
      const res = validateChallengeSpec({ steps });
      expect(res.valid).toBe(false);
      expect(res.errors.steps).toContain('máximo 32 passos');
    });

    it('rejeita spec composto unicamente por pausas', () => {
      const res = validateChallengeSpec({
        steps: [null, null, null],
      });
      expect(res.valid).toBe(false);
      expect(res.errors.stepsContent).toContain('pelo menos 1 passo sonoro');
    });

    it('rejeita maxLines menor que 1 ou não inteiro', () => {
      const res1 = validateChallengeSpec({
        steps: ['kick', 'snare'],
        maxLines: 0,
      });
      expect(res1.valid).toBe(false);
      expect(res1.errors.maxLines).toBeDefined();

      const res2 = validateChallengeSpec({
        steps: ['kick', 'snare'],
        maxLines: 2.5,
      });
      expect(res2.valid).toBe(false);
      expect(res2.errors.maxLines).toBeDefined();
    });

    it('rejeita requireRepeat ativo quando maxLines < 3', () => {
      const res = validateChallengeSpec({
        steps: ['kick', 'snare'],
        requireRepeat: true,
        maxLines: 2,
      });
      expect(res.valid).toBe(false);
      expect(res.errors.maxLines).toContain('no mínimo 3');
    });

    it('aprova requireRepeat ativo quando maxLines >= 3', () => {
      const res = validateChallengeSpec({
        steps: ['kick', 'snare'],
        requireRepeat: true,
        maxLines: 4,
      });
      expect(res.valid).toBe(true);
    });
  });

  describe('buildSuccessCriteria', () => {
    it('gera critério padrão apenas com passos', () => {
      const text = buildSuccessCriteria({
        steps: ['kick', null, 'snare', null],
      });
      expect(text).toBe('Gerar o ritmo K — S — (4 passos).');
    });

    it('gera critério incluindo requireRepeat e maxLines', () => {
      const text = buildSuccessCriteria({
        steps: ['kick', 'snare'],
        requireRepeat: true,
        maxLines: 5,
      });
      expect(text).toBe('Gerar o ritmo K S (2 passos), usando REPEAT e com no máximo 5 linhas de código.');
    });
  });

  describe('deriveLevelAndXp e customChallengeRowToChallenge', () => {
    it('deriva basic (10 XP) para até 4 passos', () => {
      expect(deriveLevelAndXp(2)).toEqual({ level: 'basic', xp: 10 });
      expect(deriveLevelAndXp(4)).toEqual({ level: 'basic', xp: 10 });
    });

    it('deriva intermediate (20 XP) para 5 a 10 passos', () => {
      expect(deriveLevelAndXp(5)).toEqual({ level: 'intermediate', xp: 20 });
      expect(deriveLevelAndXp(10)).toEqual({ level: 'intermediate', xp: 20 });
    });

    it('deriva advanced (30 XP) para mais de 10 passos', () => {
      expect(deriveLevelAndXp(11)).toEqual({ level: 'advanced', xp: 30 });
      expect(deriveLevelAndXp(16)).toEqual({ level: 'advanced', xp: 30 });
    });

    it('converte registro de banco para Challenge com prefixo custom:<uuid>', () => {
      const row: CustomChallengeRow = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        teacher_id: 'teacher-uuid',
        class_id: 'class-uuid',
        title: 'Ritmo da Turma 1',
        objective: 'Criar batida',
        instructions: 'Use PLAY',
        spec: {
          kind: 'pattern',
          steps: ['kick', 'snare'],
        },
      };

      const challenge = customChallengeRowToChallenge(row, 4);
      expect(challenge.id).toBe('custom:123e4567-e89b-12d3-a456-426614174000');
      expect(challenge.order).toBe(4);
      expect(challenge.level).toBe('basic');
      expect(challenge.xp).toBe(10);
      expect(challenge.allowedCommands).toContain('PLAY');
    });
  });

  describe('Regra de Solução de Referência para Publicação', () => {
    it('valida que uma solução de referência correta passa no teste do desafio', () => {
      const spec = {
        kind: 'pattern' as const,
        steps: ['kick' as const, 'snare' as const],
      };
      const solution = 'INSTRUMENT kick\nPLAY\nINSTRUMENT snare\nPLAY';

      const compiled = compileCode(solution);
      expect(compiled.errors).toHaveLength(0);

      const mockChallenge: Challenge = {
        id: 'test-custom',
        title: 'Teste',
        objective: '',
        instructions: '',
        allowedCommands: ['INSTRUMENT', 'PLAY'],
        successCriteria: '',
        referenceSolution: solution,
        level: 'basic',
        order: 1,
        xp: 10,
        spec,
      };

      const check = checkChallenge(compiled.events, mockChallenge, {
        source: solution,
        ast: compiled.ast,
      });

      expect(check.success).toBe(true);
    });

    it('rejeita uma solução de referência inválida que não cumpre o desafio', () => {
      const spec = {
        kind: 'pattern' as const,
        steps: ['kick' as const, 'snare' as const],
      };
      const badSolution = 'INSTRUMENT kick\nPLAY'; // falta o snare

      const compiled = compileCode(badSolution);
      const mockChallenge: Challenge = {
        id: 'test-custom',
        title: 'Teste',
        objective: '',
        instructions: '',
        allowedCommands: ['INSTRUMENT', 'PLAY'],
        successCriteria: '',
        referenceSolution: badSolution,
        level: 'basic',
        order: 1,
        xp: 10,
        spec,
      };

      const check = checkChallenge(compiled.events, mockChallenge, {
        source: badSolution,
        ast: compiled.ast,
      });

      expect(check.success).toBe(false);
    });
  });
});
