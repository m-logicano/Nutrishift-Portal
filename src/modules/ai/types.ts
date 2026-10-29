export interface ConsultationRequest {
  patientId: string;
  prompt: string;
  context?: {
    weight?: number;
    bmi?: number;
    whtr?: number;
    gender?: string;
    conditions?: string[];
  };
}

export interface QuotaCheckResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export interface StreamEventChunk {
  text?: string;
  error?: string;
  done?: boolean;
}
