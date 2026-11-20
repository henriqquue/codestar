import { Instrument, ChallengeLevel, Challenge } from '@/src/challenge/challenge';
import { RhythmEvent } from '@/src/dsl/types';

/**
 * Alfabeto seguro para códigos de turma:
 * 6 caracteres MAIÚSCULOS alfanuméricos, sem ambíguos:
 * Excluídos: '0', 'O', '1', 'I', 'L'
 */
export const CLASS_CODE_CHARSET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CLASS_CODE_LENGTH = 6;

/**
 * Gera um código único seguro de turma de 6 caracteres.
 */
export function generateClassCode(): string {
  let code = '';
  const len = CLASS_CODE_CHARSET.length;
  for (let i = 0; i < CLASS_CODE_LENGTH; i++) {
    const randomIndex = Math.floor(Math.random() * len);
    code += CLASS_CODE_CHARSET[randomIndex];
  }
  return code;
}

/**
 * Valida o padrão de código gerado.
 */
export function isValidClassCode(code: string): boolean {
  if (!code || code.length !== CLASS_CODE_LENGTH) return false;
  for (const char of code) {
    if (!CLASS_CODE_CHARSET.includes(char)) return false;
  }
  return true;
}

/**
 * Constrói o link direto de convite para a turma a partir da origem e do código.
 */
export function buildClassInviteLink(origin: string, code: string): string {
  const base = (origin || '').replace(/\/+$/, '');
  return `${base}/dashboard?turma=${encodeURIComponent(code.trim().toUpperCase())}`;
}

/**
 * Converte um passo de Instrument | null para rótulo legível em português.
 */
export function stepToLabel(step: Instrument | null): string {
  if (step === 'kick') return 'Bumbo (K)';
  if (step === 'snare') return 'Caixa (S)';
  if (step === 'hihat') return 'Chimbal (H)';
  return 'Pausa (—)';
}

/**
 * Converte uma lista de passos em um rótulo textual de padrão rítmico.
 * Ex: ['kick', null, 'snare', null] -> "K — S —"
 */
export function patternToLabel(steps: (Instrument | null)[]): string {
  return steps
    .map((s) => {
      if (s === 'kick') return 'K';
      if (s === 'snare') return 'S';
      if (s === 'hihat') return 'H';
      return '—';
    })
    .join(' ');
}

export interface ChallengeSpecPattern {
  kind: 'pattern';
  steps: (Instrument | null)[];
  requireRepeat?: boolean;
  maxLines?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Validação do spec de desafio:
 * - Pelo menos 2 passos
 * - No máximo 32 passos
 * - Pelo menos 1 passo que não seja pausa
 * - maxLines inteiro >= 1 quando informado
 * - Se requireRepeat estiver ativo e maxLines informado, maxLines >= 3
 */
export function validateChallengeSpec(spec: {
  steps: (Instrument | null)[];
  requireRepeat?: boolean;
  maxLines?: number | null;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!spec.steps || spec.steps.length < 2) {
    errors.steps = 'O desafio deve conter no mínimo 2 passos.';
  } else if (spec.steps.length > 32) {
    errors.steps = 'O desafio deve conter no máximo 32 passos.';
  }

  const hasNonPause = spec.steps && spec.steps.some((s) => s !== null);
  if (!hasNonPause) {
    errors.stepsContent = 'O desafio deve conter pelo menos 1 passo sonoro (não pausa).';
  }

  if (spec.maxLines !== undefined && spec.maxLines !== null) {
    if (!Number.isInteger(spec.maxLines) || spec.maxLines < 1) {
      errors.maxLines = 'O máximo de linhas deve ser um número inteiro maior ou igual a 1.';
    } else if (spec.requireRepeat && spec.maxLines < 3) {
      errors.maxLines = 'Quando REPEAT é obrigatório, o limite de linhas deve ser no mínimo 3 (REPEAT, instrução e END).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Gera automaticamente o critério de sucesso textual a partir do spec.
 */
export function buildSuccessCriteria(spec: {
  steps: (Instrument | null)[];
  requireRepeat?: boolean;
  maxLines?: number | null;
}): string {
  const patternStr = patternToLabel(spec.steps);
  const total = spec.steps.length;
  let text = `Gerar o ritmo ${patternStr} (${total} ${total === 1 ? 'passo' : 'passos'})`;

  const extras: string[] = [];
  if (spec.requireRepeat) {
    extras.push('usando REPEAT');
  }
  if (spec.maxLines !== undefined && spec.maxLines !== null && spec.maxLines >= 1) {
    extras.push(`com no máximo ${spec.maxLines} ${spec.maxLines === 1 ? 'linha' : 'linhas'} de código`);
  }

  if (extras.length > 0) {
    text += `, ${extras.join(' e ')}`;
  }
  text += '.';

  return text;
}

/**
 * Converte passos em eventos do AudioEngine para teste/audição direta.
 */
export function patternToEvents(steps: (Instrument | null)[]): RhythmEvent[] {
  return steps.map((step, index) => {
    if (step === null) {
      return {
        type: 'wait' as const,
        stepIndex: index,
        line: 1,
      };
    }
    return {
      type: 'play' as const,
      instrument: step,
      stepIndex: index,
      line: 1,
    };
  });
}

/**
 * Deriva nível e XP com base no número de passos:
 * - Até 4 passos: basic (10 XP)
 * - Até 10 passos: intermediate (20 XP)
 * - Acima de 10 passos: advanced (30 XP)
 */
export function deriveLevelAndXp(stepsCount: number): {
  level: ChallengeLevel;
  xp: number;
} {
  if (stepsCount <= 4) {
    return { level: 'basic', xp: 10 };
  }
  if (stepsCount <= 10) {
    return { level: 'intermediate', xp: 20 };
  }
  return { level: 'advanced', xp: 30 };
}

export interface CustomChallengeRow {
  id: string;
  teacher_id: string;
  class_id: string | null;
  title: string;
  objective: string;
  instructions: string;
  allowed_commands?: string[];
  spec: ChallengeSpecPattern;
  level?: ChallengeLevel;
  xp?: number;
  published?: boolean;
  reference_solution?: string | null;
  created_at?: string;
}

/**
 * Converte um registro do banco de dados (custom_challenges) em um objeto Challenge.
 * id = `custom:${row.id}`
 */
export function customChallengeRowToChallenge(
  row: CustomChallengeRow,
  order: number
): Challenge {
  const stepsCount = row.spec?.steps?.length || 0;
  const derived = deriveLevelAndXp(stepsCount);

  return {
    id: `custom:${row.id}`,
    title: row.title,
    objective: row.objective,
    instructions: row.instructions,
    allowedCommands: row.allowed_commands || ['INSTRUMENT', 'PLAY', 'WAIT', 'REPEAT', 'END'],
    successCriteria: buildSuccessCriteria(row.spec),
    referenceSolution: row.reference_solution || '',
    level: row.level || derived.level,
    xp: row.xp || derived.xp,
    order,
    spec: row.spec,
  };
}
