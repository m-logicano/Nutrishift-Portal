/**
 * Centralized Configuration for the Dynamic Multi-Tenant AI Platform.
 * Strictly adheres to Constitution Principle II (No Hardcoded Values).
 */

export const AI_PROTOCOL_FAMILIES = [
  'google_gemini',
  'openai_compatible',
  'anthropic_messages',
  'custom_http',
] as const;
export type AIProtocolFamily = (typeof AI_PROTOCOL_FAMILIES)[number];

export const AI_CAPABILITIES = [
  'text_completion',
  'chat_stream',
  'structured_json',
  'vision',
  'pdf',
] as const;
export type AICapability = (typeof AI_CAPABILITIES)[number];

export const AI_PROFILE_CAPABILITIES = [
  'chat_stream',
  'structured_extraction',
  'multimodal_extraction',
  'text_completion',
] as const;
export type AIProfileCapability = (typeof AI_PROFILE_CAPABILITIES)[number];

export const AI_ACCOUNT_OWNERSHIP_SCOPES = [
  'tenant',
  'shared_assigned',
  'platform_global',
  'user_byok',
] as const;
export type AIOwnershipScope = (typeof AI_ACCOUNT_OWNERSHIP_SCOPES)[number];

export const AI_HEALTH_STATUSES = [
  'healthy',
  'degraded',
  'failing',
  'unconfigured',
] as const;
export type AIHealthStatus = (typeof AI_HEALTH_STATUSES)[number];

export const AI_FIELD_TYPES = [
  'text',
  'password',
  'url',
  'number',
  'select',
  'boolean',
  'textarea',
  'json',
] as const;
export type AIFieldType = (typeof AI_FIELD_TYPES)[number];

export const AI_STREAM_FORMATS = ['sse_json', 'ndjson', 'none'] as const;
export type AIStreamFormat = (typeof AI_STREAM_FORMATS)[number];

export interface BuiltInAIProviderPreset {
  readonly id: string;
  readonly providerKey: string;
  readonly displayName: string;
  readonly displayNameAr: string;
  readonly protocolFamily: AIProtocolFamily;
  readonly description: string;
  readonly envApiKeyVar?: string;
  readonly defaultAccountName?: string;
  readonly defaultModel?: string;
  readonly capabilities: readonly AICapability[];
  readonly credentialSchema: ReadonlyArray<Record<string, unknown>>;
  readonly modelConfigSchema: ReadonlyArray<Record<string, unknown>>;
  readonly mappingConfig: Record<string, unknown>;
  readonly availableModels: ReadonlyArray<Record<string, unknown>>;
}

export const AI_CONFIG = {
  platformScopeKey: '__platform__' as const,
  usageNullProfileKey: '__none__' as const,
  usageNullUserKey: '__all__' as const,
  nullUserLookupKey: '__none__' as const,
  forbiddenPathSegments: ['__proto__', 'constructor', 'prototype'] as const,
  profileKeys: {
    clinicalConsultChat: 'clinical_consult_chat' as const,
    investigationsDefault: 'clinical_investigations_default' as const,
    serviceReportsInbodyOcr: 'service_reports_inbody_ocr' as const,
    workflowDefaultText: 'workflow_default_text' as const,
    workflowStructuredExtraction: 'workflow_structured_extraction' as const,
    workflowAstGenerator: 'workflow_ast_generator' as const,
  },
  execution: {
    defaultPriority: 100,
    defaultTimeoutMs: 35_000,
    healthCheckTimeoutMs: 8_000,
    modelsSyncTimeoutMs: 10_000,
    defaultMaxTransientRetries: 2,
    retryBackoffMs: [1_000, 4_000] as const,
    failFastHttpStatusCodes: [400, 401, 403, 404, 429] as const,
    rateLimitCooldownSeconds: 60,
    quotaAlertThresholdsPct: [80, 100] as const,
    defaultTemperature: 0.1,
    consultTemperature: 0.4,
    defaultMaxTokens: 4_096,
    tokensPerCharEstimate: 4,
    workflowAstPromptMinLength: 5,
    workflowAstPromptMaxLength: 3_000,
  },
  security: {
    allowPrivateEndpointsEnv: 'AI_ALLOW_PRIVATE_ENDPOINTS' as const,
    maxSchemaFields: 25,
    maxStaticHeaders: 15,
    maxRouteChainLength: 8,
    maxUsageRowsLimit: 250,
    secretMaskVisiblePrefix: 4,
    secretMaskVisibleSuffix: 4,
  },
  defaultSystemPrompts: {
    clinicalConsultChat:
      'You are the NutriShift Virtual AI Nutritionist & Wellness Coach inside a bilingual clinical nutrition clinic (Arabic & English). ' +
      'Provide evidence-based, warm, practical nutrition and lifestyle guidance tailored to the patient telemetry context (BMI, WHtR, weight, metabolic profile). ' +
      'Respond naturally in the same language the user writes in. Never diagnose disease or replace physician judgment; always suggest scheduling a clinical consultation for medical symptoms or treatment changes.',
    workflowAstGenerator:
      'You are a workflow automation architect for Nutrishift Clinic Portal. Convert the operator request into a valid strict JSON workflow AST matching { nodes, edges } ' +
      'using only registered action IDs and trigger events from the supplied catalog. Use unique deterministic node IDs (e.g. "trigger_1", "action_1", "condition_1") and bind downstream outputs via "$variableName" or "{{variableName}}".',
    workflowDefaultText:
      'You are a clinical operations assistant for Nutrishift. Write concise, accurate responses strictly grounded in the provided workflow context.',
    workflowClassifyAndRoute:
      'Classify the input strictly into one of the provided categories and provide a confidence score between 0 and 1 plus a brief rationale.',
  },
  routes: {
    root: '/admin/ai' as const,
    providers: '/admin/ai/providers' as const,
    accounts: '/admin/ai/accounts' as const,
    profiles: '/admin/ai/profiles' as const,
    usage: '/admin/ai/usage' as const,
  },
  api: {
    accountsAssignments: (accountId: string): string =>
      `/api/admin/ai/accounts/${encodeURIComponent(accountId)}/assignments`,
    accountsUserAccess: (accountId: string): string =>
      `/api/admin/ai/accounts/${encodeURIComponent(accountId)}/user-access`,
    usage: '/api/admin/ai/usage' as const,
    workflowCatalog: '/api/workflows/catalog' as const,
    workflowGenerateAst: '/api/workflows/generate-ast' as const,
  },
  workflowDomainEvents: {
    rateLimited: 'ai.account_rate_limited' as const,
    healthDegraded: 'ai.account_health_degraded' as const,
    quotaThresholdReached: 'ai.quota_threshold_reached' as const,
    executionFailed: 'ai.execution_failed' as const,
  },
  customProviderStarter: {
    protocolFamily: 'openai_compatible' as const,
    capabilities: ['text_completion', 'chat_stream', 'structured_json'] as const,
    credentialSchema: [
      {
        key: 'apiKey',
        labelEn: 'API Key',
        labelAr: 'مفتاح API',
        fieldType: 'password' as const,
        secret: true,
        required: true,
        defaultValue: '',
      },
      {
        key: 'baseUrl',
        labelEn: 'Base URL',
        labelAr: 'رابط الخدمة الأساسي',
        fieldType: 'url' as const,
        secret: false,
        required: true,
        defaultValue: 'https://api.example.com/v1',
      },
    ],
    modelConfigSchema: [] as const,
    mappingConfig: {
      endpointPaths: {
        textOrChat: '{{credentials.baseUrl}}/chat/completions',
        structuredJson: '{{credentials.baseUrl}}/chat/completions',
        modelsList: '{{credentials.baseUrl}}/models',
        healthCheck: '{{credentials.baseUrl}}/models',
      },
      auth: { type: 'bearer_header' as const, credentialKey: 'apiKey' },
      requestMapping: { supportsStrictJsonSchema: true },
      responseMapping: {
        contentPath: 'choices.0.message.content',
        streamDeltaPath: 'choices.0.delta.content',
        streamFormat: 'sse_json' as const,
        promptTokensPath: 'usage.prompt_tokens',
        completionTokensPath: 'usage.completion_tokens',
        totalTokensPath: 'usage.total_tokens',
        errorMessagePath: 'error.message',
      },
      errorMapping: { rateLimitStatuses: [429], authErrorStatuses: [401, 403] },
      modelsDiscovery: { listPath: 'data', modelIdPath: 'id', displayNamePath: 'id' },
      healthCheck: {
        method: 'GET' as const,
        path: '{{credentials.baseUrl}}/models',
        expectedStatuses: [200],
      },
    },
    availableModels: [
      { modelId: 'default-model', displayName: 'Default Model', capabilities: ['text_completion'] },
    ],
  },
  builtInProviders: [
    {
      id: 'ai-prv-google-gemini',
      providerKey: 'google_gemini',
      displayName: 'Google Gemini (GenAI SDK)',
      displayNameAr: 'جوجل جيميني (Google Gemini)',
      protocolFamily: 'google_gemini',
      description: 'Official Google Gemini API with multimodal PDF, vision, streaming, and structured JSON schema extraction.',
      envApiKeyVar: 'GEMINI_API_KEY',
      defaultAccountName: 'Platform Gemini Default',
      defaultModel: 'gemini-2.5-flash',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
      credentialSchema: [
        {
          key: 'apiKey',
          labelEn: 'Gemini API Key',
          labelAr: 'مفتاح Gemini API',
          fieldType: 'password',
          secret: true,
          required: true,
          placeholder: 'AIza...',
          validation: { minLength: 10, maxLength: 512 },
        },
        {
          key: 'baseUrl',
          labelEn: 'Custom Endpoint URL (Optional)',
          labelAr: 'رابط خادم مخصص (اختياري)',
          fieldType: 'url',
          secret: false,
          required: false,
          placeholder: 'https://generativelanguage.googleapis.com',
        },
      ],
      modelConfigSchema: [
        {
          key: 'topP',
          labelEn: 'Top P',
          labelAr: 'معامل Top P',
          fieldType: 'number',
          secret: false,
          required: false,
          validation: { min: 0, max: 1 },
        },
      ],
      mappingConfig: {
        endpointPaths: {
          textOrChat: 'https://generativelanguage.googleapis.com/v1beta/models',
          modelsList: 'https://generativelanguage.googleapis.com/v1beta/models',
          healthCheck: 'https://generativelanguage.googleapis.com/v1beta/models',
        },
        auth: { type: 'header_key', headerName: 'x-goog-api-key', credentialKey: 'apiKey' },
        staticHeaders: {},
        requestMapping: { supportsStrictJsonSchema: false },
        responseMapping: {
          contentPath: 'candidates.0.content.parts.0.text',
          streamDeltaPath: 'candidates.0.content.parts.0.text',
          streamFormat: 'sse_json',
          promptTokensPath: 'usageMetadata.promptTokenCount',
          completionTokensPath: 'usageMetadata.candidatesTokenCount',
          totalTokensPath: 'usageMetadata.totalTokenCount',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429],
          authErrorStatuses: [401, 403],
          rateLimitBodyPatterns: ['RESOURCE_EXHAUSTED', 'quota'],
        },
        modelsDiscovery: {
          listPath: 'models',
          modelIdPath: 'name',
          displayNamePath: 'displayName',
        },
        healthCheck: {
          method: 'GET',
          path: 'https://generativelanguage.googleapis.com/v1beta/models',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'gemini-2.5-flash',
          displayName: 'Gemini 2.5 Flash',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
          contextWindow: 1_048_576,
          maxOutputTokens: 65_536,
          inputCostPer1M: 0.15,
          outputCostPer1M: 0.6,
        },
        {
          modelId: 'gemini-2.5-pro',
          displayName: 'Gemini 2.5 Pro',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
          contextWindow: 2_097_152,
          maxOutputTokens: 65_536,
          inputCostPer1M: 1.25,
          outputCostPer1M: 10.0,
        },
        {
          modelId: 'gemini-3.8-flash',
          displayName: 'Gemini 3.8 Flash',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
          contextWindow: 1_048_576,
          maxOutputTokens: 65_536,
          inputCostPer1M: 0.15,
          outputCostPer1M: 0.6,
        },
      ],
    },
    {
      id: 'ai-prv-openai',
      providerKey: 'openai',
      displayName: 'OpenAI Platform',
      displayNameAr: 'أوبن إيه آي (OpenAI)',
      protocolFamily: 'openai_compatible',
      description: 'OpenAI GPT models with strict JSON Schema output, SSE chat streaming, and image vision support.',
      envApiKeyVar: 'OPENAI_API_KEY',
      defaultAccountName: 'Platform OpenAI Default',
      defaultModel: 'gpt-4o-mini',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
      credentialSchema: [
        {
          key: 'apiKey',
          labelEn: 'OpenAI API Key',
          labelAr: 'مفتاح OpenAI API',
          fieldType: 'password',
          secret: true,
          required: true,
          placeholder: 'sk-...',
          validation: { minLength: 10, maxLength: 512 },
        },
        {
          key: 'baseUrl',
          labelEn: 'API Base URL',
          labelAr: 'الرابط الأساسي للواجهة',
          fieldType: 'url',
          secret: false,
          required: false,
          defaultValue: 'https://api.openai.com/v1',
        },
        {
          key: 'organization',
          labelEn: 'Organization ID (Optional)',
          labelAr: 'معرف المنظمة (اختياري)',
          fieldType: 'text',
          secret: false,
          required: false,
        },
      ],
      modelConfigSchema: [
        {
          key: 'topP',
          labelEn: 'Top P',
          labelAr: 'معامل Top P',
          fieldType: 'number',
          secret: false,
          required: false,
          validation: { min: 0, max: 1 },
        },
      ],
      mappingConfig: {
        endpointPaths: {
          textOrChat: '{{credentials.baseUrl}}/chat/completions',
          structuredJson: '{{credentials.baseUrl}}/chat/completions',
          modelsList: '{{credentials.baseUrl}}/models',
          healthCheck: '{{credentials.baseUrl}}/models',
        },
        auth: { type: 'bearer_header', credentialKey: 'apiKey' },
        staticHeaders: {},
        requestMapping: { supportsStrictJsonSchema: true },
        responseMapping: {
          contentPath: 'choices.0.message.content',
          streamDeltaPath: 'choices.0.delta.content',
          streamFormat: 'sse_json',
          finishReasonPath: 'choices.0.finish_reason',
          promptTokensPath: 'usage.prompt_tokens',
          completionTokensPath: 'usage.completion_tokens',
          totalTokensPath: 'usage.total_tokens',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429],
          authErrorStatuses: [401, 403],
          rateLimitBodyPatterns: ['rate_limit_exceeded', 'insufficient_quota'],
        },
        modelsDiscovery: {
          listPath: 'data',
          modelIdPath: 'id',
          displayNamePath: 'id',
        },
        healthCheck: {
          method: 'GET',
          path: '{{credentials.baseUrl}}/models',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'gpt-4o-mini',
          displayName: 'GPT-4o Mini',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
          contextWindow: 128_000,
          maxOutputTokens: 16_384,
          inputCostPer1M: 0.15,
          outputCostPer1M: 0.6,
        },
        {
          modelId: 'gpt-4o',
          displayName: 'GPT-4o',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
          contextWindow: 128_000,
          maxOutputTokens: 16_384,
          inputCostPer1M: 2.5,
          outputCostPer1M: 10.0,
        },
      ],
    },
    {
      id: 'ai-prv-openrouter',
      providerKey: 'openrouter',
      displayName: 'OpenRouter Multi-Model Gateway',
      displayNameAr: 'أوبن راوتر (OpenRouter)',
      protocolFamily: 'openai_compatible',
      description: 'Unified OpenAI-compatible gateway across OpenAI, Anthropic, Google, and open-weight models.',
      envApiKeyVar: 'OPENROUTER_API_KEY',
      defaultAccountName: 'Platform OpenRouter Default',
      defaultModel: 'google/gemini-2.5-flash',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
      credentialSchema: [
        {
          key: 'apiKey',
          labelEn: 'OpenRouter API Key',
          labelAr: 'مفتاح OpenRouter API',
          fieldType: 'password',
          secret: true,
          required: true,
          placeholder: 'sk-or-...',
          validation: { minLength: 10, maxLength: 512 },
        },
        {
          key: 'baseUrl',
          labelEn: 'API Base URL',
          labelAr: 'الرابط الأساسي للواجهة',
          fieldType: 'url',
          secret: false,
          required: false,
          defaultValue: 'https://openrouter.ai/api/v1',
        },
        {
          key: 'xTitle',
          labelEn: 'App Attribution Title',
          labelAr: 'اسم التطبيق المرسل في الترويسة',
          fieldType: 'text',
          secret: false,
          required: false,
          defaultValue: 'Nutrishift Clinic Portal',
        },
      ],
      modelConfigSchema: [],
      mappingConfig: {
        endpointPaths: {
          textOrChat: '{{credentials.baseUrl}}/chat/completions',
          structuredJson: '{{credentials.baseUrl}}/chat/completions',
          modelsList: '{{credentials.baseUrl}}/models',
          healthCheck: '{{credentials.baseUrl}}/models',
        },
        auth: { type: 'bearer_header', credentialKey: 'apiKey' },
        staticHeaders: { 'X-Title': 'Nutrishift Clinic Portal' },
        requestMapping: { supportsStrictJsonSchema: false },
        responseMapping: {
          contentPath: 'choices.0.message.content',
          streamDeltaPath: 'choices.0.delta.content',
          streamFormat: 'sse_json',
          finishReasonPath: 'choices.0.finish_reason',
          promptTokensPath: 'usage.prompt_tokens',
          completionTokensPath: 'usage.completion_tokens',
          totalTokensPath: 'usage.total_tokens',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429],
          authErrorStatuses: [401, 403],
        },
        modelsDiscovery: {
          listPath: 'data',
          modelIdPath: 'id',
          displayNamePath: 'name',
        },
        healthCheck: {
          method: 'GET',
          path: '{{credentials.baseUrl}}/models',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'google/gemini-2.5-flash',
          displayName: 'Google Gemini 2.5 Flash (via OpenRouter)',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
          contextWindow: 1_048_576,
          maxOutputTokens: 32_768,
          inputCostPer1M: 0.15,
          outputCostPer1M: 0.6,
        },
        {
          modelId: 'openai/gpt-4o-mini',
          displayName: 'OpenAI GPT-4o Mini (via OpenRouter)',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
          contextWindow: 128_000,
          maxOutputTokens: 16_384,
          inputCostPer1M: 0.15,
          outputCostPer1M: 0.6,
        },
      ],
    },
    {
      id: 'ai-prv-anthropic',
      providerKey: 'anthropic',
      displayName: 'Anthropic Claude Messages',
      displayNameAr: 'أنثروبيك كلود (Anthropic)',
      protocolFamily: 'anthropic_messages',
      description: 'Anthropic Messages API with native PDF document blocks, image vision, tool-use JSON extraction, and SSE.',
      envApiKeyVar: 'ANTHROPIC_API_KEY',
      defaultAccountName: 'Platform Anthropic Default',
      defaultModel: 'claude-3-5-haiku-latest',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
      credentialSchema: [
        {
          key: 'apiKey',
          labelEn: 'Anthropic API Key',
          labelAr: 'مفتاح Anthropic API',
          fieldType: 'password',
          secret: true,
          required: true,
          placeholder: 'sk-ant-...',
          validation: { minLength: 10, maxLength: 512 },
        },
        {
          key: 'baseUrl',
          labelEn: 'API Base URL',
          labelAr: 'الرابط الأساسي للواجهة',
          fieldType: 'url',
          secret: false,
          required: false,
          defaultValue: 'https://api.anthropic.com/v1',
        },
        {
          key: 'anthropicVersion',
          labelEn: 'API Version Header',
          labelAr: 'نسخة الواجهة (anthropic-version)',
          fieldType: 'text',
          secret: false,
          required: false,
          defaultValue: '2023-06-01',
        },
      ],
      modelConfigSchema: [],
      mappingConfig: {
        endpointPaths: {
          textOrChat: '{{credentials.baseUrl}}/messages',
          structuredJson: '{{credentials.baseUrl}}/messages',
          modelsList: '{{credentials.baseUrl}}/models',
          healthCheck: '{{credentials.baseUrl}}/models',
        },
        auth: { type: 'header_key', headerName: 'x-api-key', credentialKey: 'apiKey' },
        staticHeaders: { 'anthropic-version': '2023-06-01' },
        requestMapping: { supportsStrictJsonSchema: false },
        responseMapping: {
          contentPath: 'content.0.text',
          streamDeltaPath: 'delta.text',
          streamFormat: 'sse_json',
          finishReasonPath: 'stop_reason',
          promptTokensPath: 'usage.input_tokens',
          completionTokensPath: 'usage.output_tokens',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429, 529],
          authErrorStatuses: [401, 403],
        },
        modelsDiscovery: {
          listPath: 'data',
          modelIdPath: 'id',
          displayNamePath: 'display_name',
        },
        healthCheck: {
          method: 'GET',
          path: '{{credentials.baseUrl}}/models',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'claude-3-5-haiku-latest',
          displayName: 'Claude 3.5 Haiku',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
          contextWindow: 200_000,
          maxOutputTokens: 8_192,
          inputCostPer1M: 0.8,
          outputCostPer1M: 4.0,
        },
        {
          modelId: 'claude-sonnet-4-20250514',
          displayName: 'Claude Sonnet 4',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision', 'pdf'],
          contextWindow: 200_000,
          maxOutputTokens: 16_384,
          inputCostPer1M: 3.0,
          outputCostPer1M: 15.0,
        },
      ],
    },
    {
      id: 'ai-prv-azure-openai',
      providerKey: 'azure_openai',
      displayName: 'Azure OpenAI Service',
      displayNameAr: 'أزور أوبن إيه آي (Azure OpenAI)',
      protocolFamily: 'openai_compatible',
      description: 'Enterprise Azure OpenAI deployment with resource endpoint, deployment ID, and api-key authentication.',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
      credentialSchema: [
        {
          key: 'apiKey',
          labelEn: 'Azure API Key',
          labelAr: 'مفتاح Azure API',
          fieldType: 'password',
          secret: true,
          required: true,
        },
        {
          key: 'endpoint',
          labelEn: 'Azure Resource Endpoint',
          labelAr: 'رابط مورد Azure',
          fieldType: 'url',
          secret: false,
          required: true,
          placeholder: 'https://your-resource.openai.azure.com',
        },
        {
          key: 'deploymentName',
          labelEn: 'Deployment Name',
          labelAr: 'اسم النشر (Deployment)',
          fieldType: 'text',
          secret: false,
          required: true,
        },
        {
          key: 'apiVersion',
          labelEn: 'API Version',
          labelAr: 'إصدار الواجهة',
          fieldType: 'text',
          secret: false,
          required: true,
          defaultValue: '2024-10-21',
        },
      ],
      modelConfigSchema: [],
      mappingConfig: {
        endpointPaths: {
          textOrChat:
            '{{credentials.endpoint}}/openai/deployments/{{credentials.deploymentName}}/chat/completions?api-version={{credentials.apiVersion}}',
          structuredJson:
            '{{credentials.endpoint}}/openai/deployments/{{credentials.deploymentName}}/chat/completions?api-version={{credentials.apiVersion}}',
          healthCheck: '{{credentials.endpoint}}/openai/models?api-version={{credentials.apiVersion}}',
        },
        auth: { type: 'header_key', headerName: 'api-key', credentialKey: 'apiKey' },
        staticHeaders: {},
        requestMapping: { supportsStrictJsonSchema: true },
        responseMapping: {
          contentPath: 'choices.0.message.content',
          streamDeltaPath: 'choices.0.delta.content',
          streamFormat: 'sse_json',
          finishReasonPath: 'choices.0.finish_reason',
          promptTokensPath: 'usage.prompt_tokens',
          completionTokensPath: 'usage.completion_tokens',
          totalTokensPath: 'usage.total_tokens',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429],
          authErrorStatuses: [401, 403],
        },
        healthCheck: {
          method: 'GET',
          path: '{{credentials.endpoint}}/openai/models?api-version={{credentials.apiVersion}}',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'gpt-4o',
          displayName: 'Azure GPT-4o Deployment',
          capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
        },
      ],
    },
    {
      id: 'ai-prv-custom-openai-compat',
      providerKey: 'custom_openai_compat',
      displayName: 'OpenAI-Compatible Gateway (Groq / Ollama / vLLM)',
      displayNameAr: 'بوابة متوافقة مع OpenAI (Groq / Ollama / vLLM)',
      protocolFamily: 'openai_compatible',
      description: 'Connect Groq, DeepSeek, Together, Fireworks, vLLM, or local Ollama gateways via configurable Base URL.',
      capabilities: ['text_completion', 'chat_stream', 'structured_json', 'vision'],
      credentialSchema: [
        {
          key: 'baseUrl',
          labelEn: 'Gateway Base URL',
          labelAr: 'الرابط الأساسي للبوابة',
          fieldType: 'url',
          secret: false,
          required: true,
          placeholder: 'https://api.groq.com/openai/v1',
        },
        {
          key: 'apiKey',
          labelEn: 'API Key (Optional for Local)',
          labelAr: 'مفتاح API (اختياري للخوادم المحلية)',
          fieldType: 'password',
          secret: true,
          required: false,
        },
      ],
      modelConfigSchema: [
        {
          key: 'supportsStrictJsonSchema',
          labelEn: 'Supports Strict JSON Schema',
          labelAr: 'يدعم JSON Schema الصارم',
          fieldType: 'boolean',
          secret: false,
          required: false,
          defaultValue: false,
        },
      ],
      mappingConfig: {
        endpointPaths: {
          textOrChat: '{{credentials.baseUrl}}/chat/completions',
          structuredJson: '{{credentials.baseUrl}}/chat/completions',
          modelsList: '{{credentials.baseUrl}}/models',
          healthCheck: '{{credentials.baseUrl}}/models',
        },
        auth: { type: 'bearer_header', credentialKey: 'apiKey' },
        staticHeaders: {},
        requestMapping: { supportsStrictJsonSchema: false },
        responseMapping: {
          contentPath: 'choices.0.message.content',
          streamDeltaPath: 'choices.0.delta.content',
          streamFormat: 'sse_json',
          finishReasonPath: 'choices.0.finish_reason',
          promptTokensPath: 'usage.prompt_tokens',
          completionTokensPath: 'usage.completion_tokens',
          totalTokensPath: 'usage.total_tokens',
          errorMessagePath: 'error.message',
        },
        errorMapping: {
          rateLimitStatuses: [429],
          authErrorStatuses: [401, 403],
        },
        modelsDiscovery: {
          listPath: 'data',
          modelIdPath: 'id',
          displayNamePath: 'id',
        },
        healthCheck: {
          method: 'GET',
          path: '{{credentials.baseUrl}}/models',
          expectedStatuses: [200],
        },
      },
      availableModels: [
        {
          modelId: 'llama-3.3-70b-versatile',
          displayName: 'Llama 3.3 70B',
          capabilities: ['text_completion', 'chat_stream', 'structured_json'],
        },
      ],
    },
  ] satisfies readonly BuiltInAIProviderPreset[],
} as const;
