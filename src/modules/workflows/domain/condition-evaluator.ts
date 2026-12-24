/**
 * Safe Deterministic Condition Rule Evaluator
 * Strict adherence to Constitution Principle VI (No eval, Sandboxed AST)
 * Implements a lightweight, pure JSON-Logic expression resolver.
 */

function resolvePath(obj: unknown, path: string): unknown {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return undefined;
  }

  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

export function evaluateConditionRule(rule: unknown, context: Record<string, unknown>): unknown {
  // Primitives return themselves
  if (rule === null || rule === undefined || typeof rule !== 'object') {
    return rule;
  }

  if (Array.isArray(rule)) {
    return rule.map((item) => evaluateConditionRule(item, context));
  }

  const ruleObj = rule as Record<string, unknown>;
  const keys = Object.keys(ruleObj);
  if (keys.length === 0) return true;

  const op = keys[0];
  const args = ruleObj[op];

  // 1. Variable extraction
  if (op === 'var') {
    const varPath = typeof args === 'string' ? args : Array.isArray(args) ? String(args[0]) : '';
    return resolvePath(context, varPath);
  }

  // Evaluate argument operands recursively
  const evaluatedArgs = Array.isArray(args)
    ? args.map((arg) => evaluateConditionRule(arg, context))
    : [evaluateConditionRule(args, context)];

  // 2. Operators
  switch (op) {
    case '==':
      return evaluatedArgs[0] == evaluatedArgs[1];
    case '===':
      return evaluatedArgs[0] === evaluatedArgs[1];
    case '!=':
      return evaluatedArgs[0] != evaluatedArgs[1];
    case '!==':
      return evaluatedArgs[0] !== evaluatedArgs[1];
    case '>':
      return Number(evaluatedArgs[0]) > Number(evaluatedArgs[1]);
    case '>=':
      return Number(evaluatedArgs[0]) >= Number(evaluatedArgs[1]);
    case '<':
      return Number(evaluatedArgs[0]) < Number(evaluatedArgs[1]);
    case '<=':
      return Number(evaluatedArgs[0]) <= Number(evaluatedArgs[1]);
    case '!':
      return !evaluatedArgs[0];
    case 'and':
      return evaluatedArgs.every(Boolean);
    case 'or':
      return evaluatedArgs.some(Boolean);
    case 'in': {
      const needle = evaluatedArgs[0];
      const haystack = evaluatedArgs[1];
      if (Array.isArray(haystack)) return haystack.includes(needle);
      if (typeof haystack === 'string') return haystack.includes(String(needle));
      return false;
    }
    case 'is_non_empty': {
      const target = evaluatedArgs[0];
      if (target === null || target === undefined) return false;
      if (typeof target === 'string') return target.trim().length > 0;
      if (Array.isArray(target)) return target.length > 0;
      return Boolean(target);
    }
    default:
      console.warn(`[ConditionEvaluator] Unknown operator '${op}', returning false`);
      return false;
  }
}
