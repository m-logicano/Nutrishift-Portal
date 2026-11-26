import { PinnedInBodySnapshotSchema, type PinnedInBodySnapshot } from '../data-model';

export { PinnedInBodySnapshotSchema };
export type { PinnedInBodySnapshot };

export interface PinnedInBodyDossierCardProps {
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedInBodySnapshot | null;
  readonly locale: 'ar' | 'en';
}
