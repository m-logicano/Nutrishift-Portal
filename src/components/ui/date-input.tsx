'use client';

import * as React from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDateDDMMYYYY, parseDDMMYYYYToISO, isValidDDMMYYYY } from '@/lib/formatters/date';

export interface DateInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /**
   * ISO date string ('YYYY-MM-DD') or empty string
   */
  value?: string;
  defaultValue?: string;
  /**
   * Called with standard ChangeEvent where e.target.value is standard ISO 'YYYY-MM-DD' (or '')
   */
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /**
   * Optional placeholder. Defaults to 'DD/MM/YYYY'
   */
  placeholder?: string;
  /**
   * Additional wrapper class
   */
  containerClassName?: string;
  /**
   * Minimum selectable ISO date ('YYYY-MM-DD')
   */
  min?: string;
  /**
   * Maximum selectable ISO date ('YYYY-MM-DD')
   */
  max?: string;
}

export const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      value,
      defaultValue,
      onChange,
      placeholder = 'DD/MM/YYYY',
      className,
      containerClassName,
      disabled,
      min,
      max,
      id,
      name,
      required,
      autoFocus,
      ...props
    },
    ref
  ) => {
    // Convert initial ISO date ('YYYY-MM-DD') to 'DD/MM/YYYY'
    const formatInitialValue = (val?: string) => {
      if (!val) return '';
      return formatDateDDMMYYYY(val, { fallback: '' });
    };

    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = React.useState<string>(() =>
      formatInitialValue(value ?? defaultValue)
    );

    const pickerRef = React.useRef<HTMLInputElement>(null);
    const textInputRef = React.useRef<HTMLInputElement>(null);

    // Merge external ref with textInputRef
    React.useImperativeHandle(ref, () => textInputRef.current as HTMLInputElement);

    // Keep internal text in sync with controlled value prop
    React.useEffect(() => {
      if (isControlled) {
        setInternalValue(formatInitialValue(value));
      }
    }, [value, isControlled]);

    // Dispatch synthetic change event to parent with ISO 'YYYY-MM-DD'
    const triggerParentChange = React.useCallback(
      (isoValue: string) => {
        if (!onChange || !textInputRef.current) return;

        const syntheticEvent = {
          target: {
            name: name || '',
            id: id || '',
            value: isoValue,
          },
          currentTarget: {
            name: name || '',
            id: id || '',
            value: isoValue,
          },
          type: 'change',
          bubbles: true,
          cancelable: true,
        } as unknown as React.ChangeEvent<HTMLInputElement>;

        onChange(syntheticEvent);
      },
      [onChange, name, id]
    );

    // Format typing with auto slash injection: DD/MM/YYYY
    const handleTextInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target.value;

      // Allow digits and slashes only
      const raw = input.replace(/[^\d/]/g, '');

      // Clean digits only for formatting
      const digits = raw.replace(/\D/g, '').slice(0, 8);

      let formatted = digits;
      if (digits.length >= 5) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
      } else if (digits.length >= 3) {
        formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
      }

      setInternalValue(formatted);

      if (formatted.length === 10) {
        if (isValidDDMMYYYY(formatted)) {
          const iso = parseDDMMYYYYToISO(formatted);
          if (iso) triggerParentChange(iso);
        }
      } else if (formatted.length === 0) {
        triggerParentChange('');
      }
    };

    // When picker changes (via calendar UI popup)
    const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedIso = e.target.value;
      if (!selectedIso) {
        setInternalValue('');
        triggerParentChange('');
        return;
      }
      const dmy = formatDateDDMMYYYY(selectedIso, { fallback: '' });
      setInternalValue(dmy);
      triggerParentChange(selectedIso);
    };

    // Open calendar popup
    const openCalendarPicker = () => {
      if (disabled) return;
      if (pickerRef.current) {
        try {
          if (typeof pickerRef.current.showPicker === 'function') {
            pickerRef.current.showPicker();
          } else {
            pickerRef.current.focus();
            pickerRef.current.click();
          }
        } catch {
          pickerRef.current.focus();
          pickerRef.current.click();
        }
      }
    };

    // Current ISO value for the native picker
    const currentIsoValue = React.useMemo(() => {
      if (isControlled && value) return value;
      return parseDDMMYYYYToISO(internalValue) || '';
    }, [isControlled, value, internalValue]);

    return (
      <div className={cn('relative flex items-center w-full', containerClassName)}>
        {/* Visible Text Input formatted as DD/MM/YYYY */}
        <input
          ref={textInputRef}
          type="text"
          inputMode="numeric"
          dir="ltr"
          id={id}
          name={name}
          disabled={disabled}
          required={required}
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={internalValue}
          onChange={handleTextInputChange}
          aria-label={props['aria-label'] || 'Date in DD/MM/YYYY format'}
          className={cn(
            'block h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-10 py-2 text-sm leading-normal text-slate-900 placeholder:text-slate-400 font-mono tracking-wide focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 transition-all shadow-xs text-left',
            className
          )}
          {...props}
        />

        {/* Calendar Picker Trigger Button */}
        <button
          type="button"
          onClick={openCalendarPicker}
          disabled={disabled}
          tabIndex={-1}
          aria-label="Open calendar picker"
          className={cn(
            'absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500',
            disabled && 'opacity-40 cursor-not-allowed hover:text-slate-400'
          )}
        >
          <Calendar className="w-4 h-4" />
        </button>

        {/* Hidden native date picker used solely for visual calendar popup */}
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          min={min}
          max={max}
          value={currentIsoValue}
          onChange={handlePickerChange}
          className="sr-only absolute pointer-events-none opacity-0 w-0 h-0"
        />
      </div>
    );
  }
);

DateInput.displayName = 'DateInput';
