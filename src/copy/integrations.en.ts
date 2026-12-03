export const INTEGRATIONS_COPY_EN = {
  statuses: {
    pending: 'Sync Pending',
    synced: 'Synced',
    failed: 'Sync Failed',
  },
  actions: {
    retrySync: 'Retry Sync',
    retrySuccess: 'Patient profile synchronized with external system successfully.',
    retryQueued: 'Sync retry queued for background delivery.',
  },
  errors: {
    invalidInput: 'Invalid external sync request parameters.',
    patientNotFound: 'Patient record was not found in the clinical registry.',
    targetNotConfigured: 'External sync target is not enabled for this clinic tenant.',
    syncFailed: 'Failed to synchronize account with MdiDiet at this time.',
  },
} as const;
