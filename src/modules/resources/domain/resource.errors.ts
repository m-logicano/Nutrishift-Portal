export class ResourceConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResourceConflictError';
  }
}

export class ResourceNotFoundError extends Error {
  constructor(
    public readonly providerKey: string,
    public readonly resourceId: string
  ) {
    super(`[Resources] Resource not found: ${providerKey}/${resourceId}`);
    this.name = 'ResourceNotFoundError';
  }
}

export class ResourceInUseError extends Error {
  constructor(
    public readonly resourceId: string,
    public readonly workflowNames: readonly string[]
  ) {
    super(
      `[Resources] Resource "${resourceId}" is referenced by active workflows: ${workflowNames.join(', ')}`
    );
    this.name = 'ResourceInUseError';
  }
}

export class ResourceProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResourceProviderError';
  }
}
