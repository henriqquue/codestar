import React, { useRef, useId } from 'react';
import { DSLError } from '../dsl/types';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  errors: DSLError[];
  disabled?: boolean;
}

const TOKEN_CLASSES: Record<string, string> = {
  INSTRUMENT: 'tok-cmd-instrument',
  PLAY: 'tok-cmd-play',
  WAIT: 'tok-cmd-wait',
  REPEAT: 'tok-cmd-repeat',
  END: 'tok-cmd-repeat',
  kick: 'tok-inst-kick',
  snare: 'tok-inst-snare',
  hihat: 'tok-inst-hihat',
};

function renderHighlightedLine(line: string, lineIdx: number): React.ReactNode {
  if (line === '') {
    return '\n';
  }

  // Separa comentário (# ou //) se existir na linha
  const hashIdx = line.indexOf('#');
  const slashIdx = line.indexOf('//');
  let commentStart = -1;
  if (hashIdx !== -1 && slashIdx !== -1) {
    commentStart = Math.min(hashIdx, slashIdx);
  } else {
    commentStart = Math.max(hashIdx, slashIdx);
  }

  const codePart = commentStart >= 0 ? line.slice(0, commentStart) : line;
  const commentPart = commentStart >= 0 ? line.slice(commentStart) : '';

  const parts = codePart.split(/(\s+)/);

  return (
    <React.Fragment key={lineIdx}>
      {parts.map((part, idx) => {
        if (!part || /^\s+$/.test(part)) {
          return part;
        }
        const exactClass = TOKEN_CLASSES[part] ?? TOKEN_CLASSES[part.toUpperCase()] ?? TOKEN_CLASSES[part.toLowerCase()];
        if (exactClass) {
          return (
            <span key={idx} className={exactClass}>
              {part}
            </span>
          );
        }
        if (/^\d+$/.test(part)) {
          return (
            <span key={idx} className="tok-number">
              {part}
            </span>
          );
        }
        return (
          <span key={idx} className="tok-default">
            {part}
          </span>
        );
      })}
      {commentPart && <span className="tok-comment">{commentPart}</span>}
      {'\n'}
    </React.Fragment>
  );
}

/**
 * Editor de Código DSL com numeração de linhas sincronizada com a rolagem,
 * realce de sintaxe por cores e destaque visual de erros por linha.
 */
export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  errors,
  disabled = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const textareaId = useId();

  // Conjunto com os números das linhas com erro para busca O(1)
  const errorLines = new Set(errors.map((e) => e.line));

  // Número total de linhas (garante no mínimo 7 linhas visíveis para estética)
  const lines = value.split('\n');
  const lineCount = Math.max(7, lines.length);
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

  // Sincroniza a rolagem vertical e horizontal entre textarea, números e realce
  const handleScroll = () => {
    if (!textareaRef.current) return;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  // Suporte a indentação com a tecla Tab (2 espaços)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      onChange(newValue);

      // Reposiciona o cursor após os dois espaços inseridos
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="editor-card">
      <div className="editor-header">
        <div className="editor-header-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
          <label htmlFor={textareaId} className="editor-label">Código DSL</label>
        </div>
        <span className="editor-stats">
          {lines.length} {lines.length === 1 ? 'linha' : 'linhas'}
        </span>
      </div>

      <div className="editor-workspace">
        {/* Coluna com numeração de linhas sincronizada */}
        <div
          ref={lineNumbersRef}
          className="editor-line-numbers"
          aria-hidden="true"
        >
          {lineNumbers.map((lineNum) => {
            const hasError = errorLines.has(lineNum);
            return (
              <div
                key={lineNum}
                className={`editor-line-number ${hasError ? 'has-error' : ''}`}
                title={hasError ? `Erro na linha ${lineNum}` : undefined}
              >
                {hasError && <span className="error-dot" />}
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Container com camada de realce + textarea transparente por cima */}
        <div className="editor-code-container">
          <pre
            ref={highlightRef}
            className="editor-highlight-layer"
            aria-hidden="true"
          >
            {value ? lines.map((line, i) => renderHighlightedLine(line, i)) : null}
          </pre>

          <textarea
            id={textareaId}
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Exemplo:&#10;INSTRUMENT kick&#10;PLAY&#10;WAIT&#10;PLAY"
            className="editor-textarea"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
      </div>
    </div>
  );
};
