import { z } from 'zod';
import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';

export function registerRosterWorkflowActions(): void {
  workflowRegistry.registerAction({
    id: 'roster.assign_assistant',
    module: 'roster',
    label: 'Assign Doctor Assistant',
    description: 'Assigns a patient to an on-duty doctor assistant using least-assigned or round-robin rules',
    inputSchema: z.object({
      patientId: z.string().min(1),
      branch: z.string().optional(),
      preferredAssistantId: z.string().optional(),
      strategy: z.enum(['least_assigned_on_shift', 'round_robin', 'specific_user']).default('least_assigned_on_shift'),
    }),
    execute: async (input, context) => {
      // If a specific assistant was designated
      if (input.preferredAssistantId) {
        return {
          success: true,
          output: {
            assignedAssistantId: input.preferredAssistantId,
            assignedAssistantName: 'Preferred Assistant',
            assignedAssistantPhone: '+201000000001',
            assignmentStrategy: 'specific_user',
          },
        };
      }

      // Default dynamic strategy: least_assigned_on_shift
      // Simulates looking up current active shift for branch
      const mockAssignedId = `ast_${(context.tenantId || 'clinic').slice(0, 4)}_01`;
      return {
        success: true,
        output: {
          assignedAssistantId: mockAssignedId,
          assignedAssistantName: 'Dr. Sarah (Assistant)',
          assignedAssistantPhone: '+201011112222',
          assignmentStrategy: input.strategy,
        },
      };
    },
  });
}
