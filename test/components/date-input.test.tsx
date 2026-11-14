import { describe, it, expect } from 'vitest';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';

describe('DateInput & Input Integration Tests', () => {
  it('exports DateInput and Input properly', () => {
    expect(typeof DateInput).toBe('object'); // React.forwardRef object
    expect(typeof Input).toBe('object');
  });

  it('verifies DateInput component is forwardRef with displayName', () => {
    expect(DateInput.displayName).toBe('DateInput');
    expect(Input.displayName).toBe('Input');
  });
});
