import type {
  FormulaCalculatorFn,
  FormulaId,
} from '../service-report-template.types';

/**
 * Thrown when requesting a clinical formula that has not been registered.
 */
export class UnknownFormulaError extends Error {
  constructor(formulaId: string) {
    super(`Unknown or unregistered formula ID: "${formulaId}".`);
    this.name = 'UnknownFormulaError';
  }
}

/**
 * Thrown when required numeric inputs for a formula are missing or non-finite.
 */
export class MissingFormulaInputError extends Error {
  constructor(formulaId: string, fieldKey: string) {
    super(`Formula "${formulaId}" requires valid numeric input "${fieldKey}".`);
    this.name = 'MissingFormulaInputError';
  }
}

export interface FormulaRegistry {
  register(id: FormulaId, calculator: FormulaCalculatorFn): void;
  has(id: FormulaId): boolean;
  compute(id: FormulaId, inputs: Readonly<Record<string, number>>): number | null;
  listIds(): readonly FormulaId[];
}

class InMemoryFormulaRegistry implements FormulaRegistry {
  private readonly formulas = new Map<FormulaId, FormulaCalculatorFn>();

  /** Registers a pure formula calculator under its canonical FormulaId. */
  register(id: FormulaId, calculator: FormulaCalculatorFn): void {
    this.formulas.set(id, calculator);
  }

  /** Checks whether a calculator exists for the given FormulaId. */
  has(id: FormulaId): boolean {
    return this.formulas.has(id);
  }

  /** Executes a registered formula, failing loud when the formula ID is missing. */
  compute(id: FormulaId, inputs: Readonly<Record<string, number>>): number | null {
    const calculator = this.formulas.get(id);
    if (!calculator) {
      throw new UnknownFormulaError(id);
    }
    return calculator(inputs);
  }

  /** Lists all registered FormulaIds. */
  listIds(): readonly FormulaId[] {
    return Array.from(this.formulas.keys());
  }
}

/** Singleton formula registry for Open/Closed diagnostic calculations. */
export const formulaRegistry: FormulaRegistry = new InMemoryFormulaRegistry();
