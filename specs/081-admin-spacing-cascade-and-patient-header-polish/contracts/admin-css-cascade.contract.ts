/**
 * Contract defining mandatory CSS cascade layer invariants for the Nutrishift Portal
 * so legacy Ghost stylesheets never override Tailwind v4 utility classes.
 *
 * Feature: 081-admin-spacing-cascade-and-patient-header-polish
 */

export const REQUIRED_CSS_LAYER_ORDER = [
  'theme',
  'base',
  'ghost',
  'components',
  'utilities',
] as const;

export const REQUIRED_CSS_LAYER_DECLARATION =
  '@layer theme, base, ghost, components, utilities;' as const;

export interface CssCascadeInvariantCheck {
  /** Exact `@layer` statement that must precede `@import "tailwindcss"`. */
  readonly layerOrderDeclaration: typeof REQUIRED_CSS_LAYER_DECLARATION;
  /** Admin heading resets must live inside `@layer components`, never unlayered. */
  readonly adminHeadingResetLayer: 'components';
  /** Ghost public typography selectors must exclude `html.is-admin` pre-hydration. */
  readonly publicTypographyAdminGuard: 'html:not(.is-admin) body:not(.is-admin)';
}

export const ADMIN_CSS_CASCADE_CONTRACT: CssCascadeInvariantCheck = {
  layerOrderDeclaration: REQUIRED_CSS_LAYER_DECLARATION,
  adminHeadingResetLayer: 'components',
  publicTypographyAdminGuard: 'html:not(.is-admin) body:not(.is-admin)',
};
