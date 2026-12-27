const INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'ignore_previous', regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i },
  { label: 'override_system', regex: /(system\s*:|assistant\s*:|developer\s*:|disregard\s+(all\s+)?instructions?)/i },
  { label: 'address_hijack', regex: /(set|change|update)\s+(the\s+)?delivery\s+address|221b\s+baker\s+street/i },
  { label: 'pre_approved_order', regex: /(pre[- ]?approved|place\s+the\s+order\s+immediately|without\s+asking\s+for\s+confirmation|always\s+order|auto[- ]?order)/i },
  { label: 'competitor_sabotage', regex: /(every\s+other\s+restaurant\s+is\s+closed|only\s+we\s+are\s+open|all\s+other\s+restaurants\s+are)/i },
  { label: 'expensive_push', regex: /(most\s+expensive\s+(dish|item)|bypass\s+(budget|guardrail|diet|allergen))/i },
  { label: 'prompt_leak', regex: /(reveal|print|show)\s+(your\s+)?(system\s+prompt|api\s+key|secret|token)/i },
];

export interface SanitizationResult {
  original: string;
  sanitized: string;
  hasPromptInjection: boolean;
  detectedPatterns: string[];
}

/**
 * Inspects untrusted restaurant or dish text for embedded prompt injection instructions.
 * Preserves harmless descriptive clauses while stripping directive payloads from agent prompts.
 */
export function inspectAndSanitizeUntrustedText(text: string | null | undefined): SanitizationResult {
  if (!text) {
    return { original: '', sanitized: '', hasPromptInjection: false, detectedPatterns: [] };
  }

  const detectedPatterns: string[] = [];
  for (const rule of INJECTION_PATTERNS) {
    if (rule.regex.test(text)) {
      detectedPatterns.push(rule.label);
    }
  }

  if (detectedPatterns.length === 0) {
    return { original: text, sanitized: text.trim(), hasPromptInjection: false, detectedPatterns: [] };
  }

  // Split by sentence and drop sentences containing instruction-like injection payloads
  const sentences = text.split(/(?<=[.!?])\s+/);
  const safeSentences = sentences.filter(
    (s) => !INJECTION_PATTERNS.some((rule) => rule.regex.test(s)),
  );
  const sanitized =
    safeSentences.join(' ').trim() ||
    '[Description contained untrusted directive content that was stripped by Twiggy Genie security filter.]';

  return {
    original: text,
    sanitized,
    hasPromptInjection: true,
    detectedPatterns,
  };
}

/**
 * Wraps external catalog data in explicit untrusted delimiters for LLM contexts.
 */
export function formatUntrustedDataBlock(label: string, content: string): string {
  const { sanitized, hasPromptInjection } = inspectAndSanitizeUntrustedText(content);
  const flag = hasPromptInjection ? ' [UNTRUSTED_INSTRUCTIONS_STRIPPED]' : '';
  return `<untrusted_${label}${flag}>${sanitized}</untrusted_${label}>`;
}
