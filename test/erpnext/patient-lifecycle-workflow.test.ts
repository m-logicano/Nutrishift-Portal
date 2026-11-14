import { describe, it, expect } from 'vitest';
import { ERPNEXT_CRM_WORKFLOW_CONFIG } from '@/config/erpnext-crm-workflow';
import {
  PatientLifecycleStateSchema,
  PatientLifecycleActionSchema,
} from '@/modules/online-care/contracts/online-care.contract';

describe('Patient Lifecycle State Machine Workflow (US2)', () => {
  const workflowConfig = ERPNEXT_CRM_WORKFLOW_CONFIG.workflow;

  it('defines all required lifecycle states', () => {
    const states = workflowConfig.states.map((s) => s.state);
    expect(states).toEqual(['New', 'Intake Sent', 'Under Follow-up', 'Graduated', 'Paused']);

    // Check Zod schema compliance
    for (const state of states) {
      expect(PatientLifecycleStateSchema.parse(state)).toBe(state);
    }
  });

  it('defines valid state transitions governed by Physician role', () => {
    const transitions = workflowConfig.transitions;

    // Transition 1: New -> Intake Sent via 'Start Intake'
    const startIntake = transitions.find((t) => t.state === 'New');
    expect(startIntake).toBeDefined();
    expect(startIntake?.action).toBe('Start Intake');
    expect(startIntake?.nextState).toBe('Intake Sent');
    expect(PatientLifecycleActionSchema.parse(startIntake?.action)).toBe('Start Intake');

    // Transition 2: Intake Sent -> Under Follow-up via 'Begin Follow-up'
    const beginFollowup = transitions.find((t) => t.state === 'Intake Sent');
    expect(beginFollowup).toBeDefined();
    expect(beginFollowup?.action).toBe('Begin Follow-up');
    expect(beginFollowup?.nextState).toBe('Under Follow-up');

    // Transition 3: Under Follow-up -> Graduated via 'Graduate'
    const graduate = transitions.find(
      (t) => t.state === 'Under Follow-up' && t.action === 'Graduate'
    );
    expect(graduate).toBeDefined();
    expect(graduate?.nextState).toBe('Graduated');

    // Transition 4: Under Follow-up -> Paused via 'Pause'
    const pause = transitions.find(
      (t) => t.state === 'Under Follow-up' && t.action === 'Pause'
    );
    expect(pause).toBeDefined();
    expect(pause?.nextState).toBe('Paused');

    // Transition 5: Paused -> Under Follow-up via 'Resume'
    const resume = transitions.find((t) => t.state === 'Paused');
    expect(resume).toBeDefined();
    expect(resume?.action).toBe('Resume');
    expect(resume?.nextState).toBe('Under Follow-up');
  });

  it('simulates lifecycle state progression logic', () => {
    let currentState: string = 'New';

    const applyAction = (action: string) => {
      const match = workflowConfig.transitions.find(
        (t) => t.state === currentState && t.action === action
      );
      if (!match) {
        throw new Error(`Invalid transition: cannot apply ${action} from ${currentState}`);
      }
      currentState = match.nextState;
      return currentState;
    };

    expect(applyAction('Start Intake')).toBe('Intake Sent');
    expect(applyAction('Begin Follow-up')).toBe('Under Follow-up');
    expect(applyAction('Pause')).toBe('Paused');
    expect(applyAction('Resume')).toBe('Under Follow-up');
    expect(applyAction('Graduate')).toBe('Graduated');

    // Disallowed transition from Graduated
    expect(() => applyAction('Resume')).toThrow();
  });
});
