import type { IUploadTargetHandler } from '../domain/upload-target-handler.port';
import type { UploadTokenTarget } from '../domain/upload-token.types';

class UploadTargetRegistryImpl {
  private readonly handlers = new Map<UploadTokenTarget['targetType'], IUploadTargetHandler>();

  register(handler: IUploadTargetHandler): void {
    this.handlers.set(handler.targetType, handler);
  }

  get(targetType: UploadTokenTarget['targetType']): IUploadTargetHandler {
    const handler = this.handlers.get(targetType);
    if (!handler) {
      throw new Error(
        `[UploadTargetRegistry] No upload handler registered for targetType="${targetType}".`
      );
    }
    return handler;
  }

  has(targetType: UploadTokenTarget['targetType']): boolean {
    return this.handlers.has(targetType);
  }
}

export const uploadTargetRegistry = new UploadTargetRegistryImpl();
