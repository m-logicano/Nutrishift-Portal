import * as React from 'react';
import { cn } from '@/lib/utils';
import { DateInput, DateInputProps } from './date-input';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    if (type === 'date') {
      const { value, defaultValue, onChange, min, max, placeholder, ...rest } = props;
      return (
        <DateInput
          ref={ref}
          value={typeof value === 'string' ? value : undefined}
          defaultValue={typeof defaultValue === 'string' ? defaultValue : undefined}
          onChange={onChange as DateInputProps['onChange']}
          min={typeof min === 'string' ? min : undefined}
          max={typeof max === 'string' ? max : undefined}
          placeholder={placeholder || 'DD/MM/YYYY'}
          className={className}
          {...rest}
        />
      );
    }

    return (
      <input
        type={type}
        className={cn(
          'block h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm leading-normal text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 transition-all shadow-xs',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input, DateInput };
