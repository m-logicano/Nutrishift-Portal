'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Search, User, Phone, Plus, Loader2, X, Clock, AlertCircle, ChevronDown, RotateCcw } from 'lucide-react';
import type { PatientDoc } from '@/lib/erpnext/types';
import { PatientSearchResponseSchema } from '@/lib/patients/patient-search.contracts';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';
import { truncatePatientDisplayName } from '@/lib/patients/format-patient-name';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { cn } from '@/lib/utils';
import { QuickPatientCreateDialog } from './QuickPatientCreateDialog';

export interface SelectedPatient {
  patientId: string;
  patientName: string;
  email: string;
  phone: string;
  customFamilyRole?: string | null;
  primaryGoal?: PatientPrimaryGoal | null;
}

export interface PatientSearchComboboxProps {
  /** The currently selected patient or null. */
  selectedPatient?: SelectedPatient | null;

  /** Fired when a patient is selected or cleared. */
  onSelect: (patient: SelectedPatient | null) => void;

  /**
   * Optional callback fired on raw text changes, useful for real-time table filtering.
   */
  onQueryChange?: (query: string) => void;

  /**
   * Optional callback fired when user presses Enter without an item highlighted.
   */
  onSubmitQuery?: (query: string) => void;

  /**
   * Optional external handler invoked when user clicks "+ Register new patient".
   * If provided, overrides internal creation dialog.
   */
  onCreateNew?: () => void;

  /**
   * Controls whether patient registration option is displayed.
   * Defaults to true if onCreateNew or enableQuickCreate is provided.
   */
  allowCreate?: boolean;

  /**
   * If true and onCreateNew is not provided, automatically manages an internal
   * QuickPatientCreateDialog and auto-selects newly created patients.
   */
  enableQuickCreate?: boolean;

  /** Custom label element or text. Omit or use hideLabel={true} to remove. */
  label?: React.ReactNode;

  /** If true, hides the field label completely. */
  hideLabel?: boolean;

  /** Renders a red asterisk indicating field requirement. */
  required?: boolean;

  /** Input placeholder override. */
  placeholder?: string;

  /** Helper text displayed beneath the field. */
  helperText?: string;

  /** Error message displaying red validation border and caption. */
  error?: string;

  /**
   * Size variant for different UI contexts:
   * - 'sm': compact (h-9, 12px font) for dialogs, tables, filters
   * - 'md': standard (h-11, 14px font) for forms (default)
   * - 'lg': prominent (h-12, 16px font) for hero search blocks
   */
  size?: 'sm' | 'md' | 'lg';

  /** Container class name override. */
  className?: string;

  /** Inner input class name override. */
  inputClassName?: string;

  /** Disables combobox input. */
  disabled?: boolean;

  /** Number of latest created patients to fetch on empty focus (defaults to 5). */
  recentLimit?: number;

  /** Maximum search results to return on query (defaults to 10). */
  searchLimit?: number;

  /**
   * Whether to display the small green confirmation badge underneath when selected.
   * Defaults to true. Set to false if parent renders a custom summary card.
   */
  showSelectedBadge?: boolean;

  /** Optional callback fired when clear (X) is clicked. */
  onClear?: () => void;

  /** Focus input on initial mount. */
  autoFocus?: boolean;

  /** HTML input name. */
  name?: string;

  /** HTML input id. */
  id?: string;

  /**
   * Maximum characters shown for patient full names in options and selected input
   * before truncating with ellipsis (full name appears on hover).
   */
  maxDisplayNameLength?: number;

  /**
   * Whether to include ERPNext Disabled patients in dropdown options.
   * Defaults to false so booking and clinical action pickers only show active accounts.
   */
  includeDisabled?: boolean;
}

interface PatientNameHoverPreviewProps {
  readonly fullName: string;
  readonly enabled: boolean;
  readonly isRtl: boolean;
  readonly children: React.ReactElement;
}

function PatientNameHoverPreview({
  fullName,
  enabled,
  isRtl,
  children,
}: PatientNameHoverPreviewProps): React.ReactElement {
  if (!enabled || !fullName) {
    return children;
  }

  return (
    <HoverCard
      openDelay={PATIENT_SEARCH_CONFIG.hoverPreviewOpenDelayMs}
      closeDelay={PATIENT_SEARCH_CONFIG.hoverPreviewCloseDelayMs}
    >
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        side="top"
        align={isRtl ? 'end' : 'start'}
        dir={isRtl ? 'rtl' : 'ltr'}
        className="z-[80] pointer-events-none w-auto max-w-xs px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg shadow-lg break-words"
      >
        {fullName}
      </HoverCardContent>
    </HoverCard>
  );
}

/** Props for a single selectable patient row inside the combobox dropdown. */
export interface PatientOptionRowProps {
  readonly patient: PatientDoc;
  readonly isActive: boolean;
  readonly isRtl: boolean;
  readonly maxDisplayNameLength: number;
  readonly itemPadding: string;
  readonly avatarSize: string;
  readonly nameText: string;
  readonly subText: string;
  readonly onSelect: (patient: PatientDoc) => void;
}

/**
 * Renders a single patient option row with bounded display name and full-name hover preview.
 */
export function PatientOptionRow({
  patient,
  isActive,
  isRtl,
  maxDisplayNameLength,
  itemPadding,
  avatarSize,
  nameText,
  subText,
  onSelect,
}: PatientOptionRowProps): React.ReactElement {
  const { fullName, displayName, isTruncated } = truncatePatientDisplayName(
    patient.patient_name || patient.name,
    maxDisplayNameLength
  );

  return (
    <PatientNameHoverPreview fullName={fullName} enabled={isTruncated} isRtl={isRtl}>
      <button
        type="button"
        onMouseDown={() => onSelect(patient)}
        title={fullName}
        className={cn(
          'w-full text-start flex items-center gap-3 transition-colors cursor-pointer',
          itemPadding,
          isActive ? 'bg-emerald-50' : 'hover:bg-slate-50'
        )}
      >
        <div
          className={cn(
            avatarSize,
            'rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold'
          )}
        >
          {fullName.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <div
            className={cn('font-semibold text-slate-900 truncate flex items-center gap-2', nameText)}
            title={fullName}
          >
            <span className="truncate">{displayName}</span>
            {(patient.status || '').trim().toLowerCase() === 'disabled' && (
              <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                {isRtl ? 'معطل' : 'Disabled'}
              </span>
            )}
          </div>
          <div className={cn('flex items-center gap-2 text-slate-500 font-mono', subText)}>
            <span>{patient.name}</span>
            {patient.mobile && (
              <>
                <span className="text-slate-300">|</span>
                <Phone className="w-3 h-3" />
                <span>{patient.mobile}</span>
              </>
            )}
          </div>
        </div>
      </button>
    </PatientNameHoverPreview>
  );
}

export function PatientSearchCombobox({
  selectedPatient = null,
  onSelect,
  onQueryChange,
  onSubmitQuery,
  onCreateNew,
  allowCreate,
  enableQuickCreate = false,
  label,
  hideLabel = false,
  required = false,
  placeholder,
  helperText,
  error,
  size = 'md',
  className,
  inputClassName,
  disabled = false,
  recentLimit = PATIENT_SEARCH_CONFIG.defaultRecentLimit,
  searchLimit = PATIENT_SEARCH_CONFIG.defaultSearchLimit,
  showSelectedBadge = true,
  onClear,
  autoFocus = false,
  name,
  id,
  maxDisplayNameLength = PATIENT_SEARCH_CONFIG.maxDisplayNameLength,
  includeDisabled = false,
}: PatientSearchComboboxProps) {
  const { t, locale } = useSafeLocale();
  const isRtl = locale !== 'en';

  const [query, setQuery] = useState(selectedPatient?.patientName || '');
  const [internalSelectedName, setInternalSelectedName] = useState<string | null>(
    selectedPatient?.patientName ?? null
  );
  const [isFocused, setIsFocused] = useState(false);
  const [hasUserTyped, setHasUserTyped] = useState(false);
  const [searchResults, setSearchResults] = useState<PatientDoc[]>([]);
  const [recentPatients, setRecentPatients] = useState<PatientDoc[]>([]);
  const [currentRecentLimit, setCurrentRecentLimit] = useState(recentLimit);
  const [currentSearchLimit, setCurrentSearchLimit] = useState(searchLimit);
  const [isLoadingRecent, setIsLoadingRecent] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [hasMoreRecent, setHasMoreRecent] = useState(true);
  const [hasMoreSearch, setHasMoreSearch] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const prevSelectedPatientRef = useRef<SelectedPatient | null>(selectedPatient);
  const isOpenRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [prevIncludeDisabled, setPrevIncludeDisabled] = useState(includeDisabled);

  if (prevIncludeDisabled !== includeDisabled) {
    setPrevIncludeDisabled(includeDisabled);
    setRecentPatients([]);
    setSearchResults([]);
    setCurrentRecentLimit(recentLimit);
    setCurrentSearchLimit(searchLimit);
    setHasMoreRecent(true);
    setHasMoreSearch(true);
    setFetchError(null);
  }

  const canCreate = allowCreate ?? (Boolean(onCreateNew) || Boolean(enableQuickCreate));
  // Mode: Only search mode if user has actively typed a search query
  const isSearchMode = hasUserTyped && query.trim().length > 0;
  const currentList = isSearchMode ? searchResults : recentPatients;
  const isListLoading = isSearchMode ? isSearching : (isLoadingRecent && recentPatients.length === 0);
  const hasMore = isSearchMode ? hasMoreSearch : hasMoreRecent;
  const searchErrorFallback = t.reception.searchPatientsError;

  // Sizing definitions
  const sizeStyles = {
    sm: {
      input: 'h-9 text-xs rounded-lg',
      iconSize: 'w-3.5 h-3.5',
      iconPos: isRtl ? 'right-2.5' : 'left-2.5',
      actionPos: isRtl ? 'left-2' : 'right-2',
      padding: isRtl ? 'pr-8 pl-14' : 'pl-8 pr-14',
      itemPadding: 'px-2.5 py-1.5',
      avatarSize: 'w-6 h-6 text-[10px]',
      nameText: 'text-xs',
      subText: 'text-[10px]',
    },
    md: {
      input: 'h-11 text-sm rounded-xl',
      iconSize: 'w-4 h-4',
      iconPos: isRtl ? 'right-3.5' : 'left-3.5',
      actionPos: isRtl ? 'left-2.5' : 'right-2.5',
      padding: isRtl ? 'pr-10 pl-16' : 'pl-10 pr-16',
      itemPadding: 'px-3.5 py-2.5',
      avatarSize: 'w-8 h-8 text-xs',
      nameText: 'text-sm',
      subText: 'text-[11px]',
    },
    lg: {
      input: 'h-12 text-base rounded-xl',
      iconSize: 'w-5 h-5',
      iconPos: isRtl ? 'right-4' : 'left-4',
      actionPos: isRtl ? 'left-3' : 'right-3',
      padding: isRtl ? 'pr-11 pl-18' : 'pl-11 pr-18',
      itemPadding: 'px-4 py-3',
      avatarSize: 'w-9 h-9 text-sm',
      nameText: 'text-base',
      subText: 'text-xs',
    },
  }[size];

  const beginRequest = useCallback((): AbortController => {
    requestAbortRef.current?.abort();
    const controller = new AbortController();
    requestAbortRef.current = controller;
    return controller;
  }, []);

  const requestPatients = useCallback(
    async (searchText: string, limitToFetch: number, signal: AbortSignal): Promise<PatientDoc[]> => {
      const url = PATIENT_SEARCH_CONFIG.api.searchPatients(searchText, limitToFetch, {
        includeDisabled,
      });
      const res = await fetch(url, { signal, cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const parsed = PatientSearchResponseSchema.parse(await res.json());
      return parsed.patients;
    },
    [includeDisabled]
  );

  // Fetch the latest N created patients (decoupled from currentRecentLimit to prevent duplicate fetches)
  const fetchRecentPatients = useCallback(
    async (limitToFetch: number) => {
      const controller = beginRequest();
      setIsLoadingRecent(true);
      setFetchError(null);
      try {
        const patients = await requestPatients('', limitToFetch, controller.signal);
        if (!controller.signal.aborted) {
          setRecentPatients(patients);
          setHasMoreRecent(
            patients.length >= limitToFetch && limitToFetch < PATIENT_SEARCH_CONFIG.maxLimit
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('[PatientSearchCombobox] Error loading recent patients:', err);
        setFetchError(searchErrorFallback);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingRecent(false);
        }
      }
    },
    [beginRequest, requestPatients, searchErrorFallback]
  );

  // Load 5 more patients (in recent mode or search mode)
  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || isSearching) return;
    const controller = beginRequest();
    setIsLoadingMore(true);
    setFetchError(null);

    try {
      if (!isSearchMode) {
        const nextLimit = Math.min(
          currentRecentLimit + PATIENT_SEARCH_CONFIG.pageSizeIncrement,
          PATIENT_SEARCH_CONFIG.maxLimit
        );
        const patients = await requestPatients('', nextLimit, controller.signal);
        if (!controller.signal.aborted) {
          setRecentPatients(patients);
          setCurrentRecentLimit(nextLimit);
          setHasMoreRecent(
            patients.length >= nextLimit && nextLimit < PATIENT_SEARCH_CONFIG.maxLimit
          );
        }
      } else {
        const nextLimit = Math.min(
          currentSearchLimit + PATIENT_SEARCH_CONFIG.pageSizeIncrement,
          PATIENT_SEARCH_CONFIG.maxLimit
        );
        const patients = await requestPatients(query.trim(), nextLimit, controller.signal);
        if (!controller.signal.aborted) {
          setSearchResults(patients);
          setCurrentSearchLimit(nextLimit);
          setHasMoreSearch(
            patients.length >= nextLimit && nextLimit < PATIENT_SEARCH_CONFIG.maxLimit
          );
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('[PatientSearchCombobox] Error loading more patients:', err);
      setFetchError(searchErrorFallback);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingMore(false);
      }
    }
  }, [
    isLoadingMore,
    isSearching,
    beginRequest,
    isSearchMode,
    currentRecentLimit,
    requestPatients,
    currentSearchLimit,
    query,
    searchErrorFallback,
  ]);

  const setDropdownOpen = useCallback((nextOpen: boolean) => {
    isOpenRef.current = nextOpen;
    setIsOpen(nextOpen);
  }, []);

  const openDropdownAndRefresh = useCallback(() => {
    if (isOpenRef.current) return;
    setDropdownOpen(true);
    setActiveIndex(-1);
    if (!isSearchMode) {
      void fetchRecentPatients(currentRecentLimit);
    }
  }, [setDropdownOpen, isSearchMode, fetchRecentPatients, currentRecentLimit]);

  // Click handler for down arrow button on input
  const handleDownArrowClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (disabled) return;

    if (!isOpenRef.current) {
      openDropdownAndRefresh();
      inputRef.current?.focus();
    } else {
      // If already open, clicking down arrow loads 5 more names
      void handleLoadMore();
    }
  };

  // Cleanup debounce timer and abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      requestAbortRef.current?.abort();
    };
  }, []);

  // Synchronize when selectedPatient changes externally (e.g. cleared or created via modal)
  useEffect(() => {
    if (selectedPatient && selectedPatient.patientId !== prevSelectedPatientRef.current?.patientId) {
      setQuery(selectedPatient.patientName);
      setInternalSelectedName(selectedPatient.patientName);
      setHasUserTyped(false);
    } else if (!selectedPatient && prevSelectedPatientRef.current !== null) {
      setQuery('');
      setInternalSelectedName(null);
      setHasUserTyped(false);
    }
    prevSelectedPatientRef.current = selectedPatient;
  }, [selectedPatient]);

  // Abort in-flight requests and refetch only when includeDisabled changes while open
  const lastFetchedIncludeDisabledRef = useRef(includeDisabled);
  const latestQueryRef = useRef(query);
  const latestHasUserTypedRef = useRef(hasUserTyped);

  useEffect(() => {
    latestQueryRef.current = query;
    latestHasUserTypedRef.current = hasUserTyped;
  }, [query, hasUserTyped]);

  useEffect(() => {
    if (lastFetchedIncludeDisabledRef.current === includeDisabled) return;
    lastFetchedIncludeDisabledRef.current = includeDisabled;
    if (!isOpenRef.current) return;

    const currentQuery = latestQueryRef.current.trim();
    const isActiveSearch = latestHasUserTypedRef.current && currentQuery.length > 0;
    const searchText = isActiveSearch ? currentQuery : '';
    const limitToFetch = isActiveSearch ? searchLimit : recentLimit;
    const controller = beginRequest();

    void (async () => {
      try {
        const patients = await requestPatients(searchText, limitToFetch, controller.signal);
        if (controller.signal.aborted) return;
        const hasMoreItems =
          patients.length >= limitToFetch && limitToFetch < PATIENT_SEARCH_CONFIG.maxLimit;
        if (isActiveSearch) {
          setSearchResults(patients);
          setHasMoreSearch(hasMoreItems);
        } else {
          setRecentPatients(patients);
          setHasMoreRecent(hasMoreItems);
        }
        setFetchError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('[PatientSearchCombobox] Error refreshing filtered patients:', err);
        setFetchError(searchErrorFallback);
      }
    })();

    return () => {
      controller.abort();
    };
  }, [includeDisabled, recentLimit, searchLimit, beginRequest, requestPatients, searchErrorFallback]);

  // Debounced search for matching results
  const doSearch = useCallback(
    (q: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      requestAbortRef.current?.abort();
      setIsSearching(true);
      setFetchError(null);
      debounceRef.current = setTimeout(() => {
        const controller = beginRequest();
        void (async () => {
          try {
            const patients = await requestPatients(q, searchLimit, controller.signal);
            if (!controller.signal.aborted) {
              setSearchResults(patients);
              setCurrentSearchLimit(searchLimit);
              setHasMoreSearch(
                patients.length >= searchLimit && searchLimit < PATIENT_SEARCH_CONFIG.maxLimit
              );
              setDropdownOpen(true);
              setActiveIndex(-1);
            }
          } catch (err) {
            if (controller.signal.aborted) return;
            console.error('[PatientSearchCombobox] Error searching patients:', err);
            setSearchResults([]);
            setFetchError(searchErrorFallback);
            setDropdownOpen(true);
          } finally {
            if (!controller.signal.aborted) {
              setIsSearching(false);
            }
          }
        })();
      }, PATIENT_SEARCH_CONFIG.debounceMs);
    },
    [beginRequest, requestPatients, searchLimit, searchErrorFallback, setDropdownOpen]
  );

  const handleRetry = useCallback(() => {
    if (isSearchMode) {
      doSearch(query.trim());
    } else {
      void fetchRecentPatients(currentRecentLimit);
    }
  }, [isSearchMode, doSearch, query, fetchRecentPatients, currentRecentLimit]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setQuery(v);
    onQueryChange?.(v);

    // If input is emptied, clear search and immediately revert to recent patients
    if (!v.trim()) {
      setHasUserTyped(false);
      setInternalSelectedName(null);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      requestAbortRef.current?.abort();
      setIsSearching(false);
      setFetchError(null);
      setSearchResults([]);
      setCurrentSearchLimit(searchLimit);
      setHasMoreSearch(true);
      setDropdownOpen(true);
      setActiveIndex(-1);
      if (recentPatients.length === 0 && !isLoadingRecent) {
        void fetchRecentPatients(currentRecentLimit);
      }
      return;
    }

    // User started typing: switch to search mode and query
    setHasUserTyped(true);
    setInternalSelectedName(null);
    doSearch(v.trim());
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (disabled) return;
    setIsFocused(true);
    openDropdownAndRefresh();

    // If text already exists, select it so typing immediately replaces it
    if (query.trim()) {
      e.target.select();
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const handleClick = () => {
    if (disabled) return;
    openDropdownAndRefresh();
  };

  const handleSelect = (patient: PatientDoc) => {
    const selected: SelectedPatient = {
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      email: patient.email || `${(patient.mobile || '').replace(/[^0-9]/g, '')}@portal.nutri-shift.com`,
      phone: patient.mobile || '',
      customFamilyRole: patient.custom_family_role ?? null,
      primaryGoal: patient.custom_primary_goal ?? null,
    };
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestAbortRef.current?.abort();
    setIsSearching(false);
    setFetchError(null);
    onSelect(selected);
    onQueryChange?.(selected.patientName);
    setQuery(selected.patientName);
    setInternalSelectedName(selected.patientName);
    setHasUserTyped(false);
    setDropdownOpen(false);
  };

  const handleClear = () => {
    if (disabled) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    requestAbortRef.current?.abort();
    setIsSearching(false);
    setFetchError(null);
    onSelect(null);
    onQueryChange?.('');
    onClear?.();
    setQuery('');
    setInternalSelectedName(null);
    setHasUserTyped(false);
    setSearchResults([]);
    setCurrentSearchLimit(searchLimit);
    setHasMoreSearch(true);
    setDropdownOpen(true);
    setActiveIndex(-1);
    void fetchRecentPatients(currentRecentLimit);
    inputRef.current?.focus();
  };

  const handleTriggerCreate = () => {
    if (onCreateNew) {
      onCreateNew();
    } else if (enableQuickCreate) {
      setIsCreateOpen(true);
    }
    setDropdownOpen(false);
  };

  const handleInternalCreated = (p: SelectedPatient) => {
    setIsCreateOpen(false);
    onSelect(p);
    onQueryChange?.(p.patientName);
    setQuery(p.patientName);
    setInternalSelectedName(p.patientName);
    setHasUserTyped(false);
    // Prepend newly created patient to recent list
    setRecentPatients((prev) => [
      {
        name: p.patientId,
        patient_name: p.patientName,
        mobile: p.phone,
        email: p.email,
        status: 'Active',
        custom_subscription_tier: 'free',
      },
      ...prev.filter((item) => item.name !== p.patientId),
    ]);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || currentList.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, currentList.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && currentList[activeIndex]) {
        handleSelect(currentList[activeIndex]);
      } else {
        onSubmitQuery?.(query);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [setDropdownOpen]);

  const activeSelectedName = selectedPatient?.patientName ?? (!hasUserTyped ? internalSelectedName : null);
  const selectedNameFormat = activeSelectedName
    ? truncatePatientDisplayName(activeSelectedName, maxDisplayNameLength)
    : null;
  const isShowingBoundedSelectedName =
    Boolean(selectedNameFormat) && !isFocused && !hasUserTyped;
  const inputDisplayValue =
    isShowingBoundedSelectedName && selectedNameFormat
      ? selectedNameFormat.displayName
      : query;
  const showInputHoverPreview =
    isShowingBoundedSelectedName && Boolean(selectedNameFormat?.isTruncated) && !isOpen;

  return (
    <div className={cn('space-y-2 pt-0.5', isOpen ? 'relative z-50' : 'relative z-10', className)}>
      {/* Label */}
      {!hideLabel && (
        <label
          htmlFor={id}
          className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal"
        >
          {label !== undefined ? (
            label
          ) : (
            <>
              <User className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {t.reception.patientSearchLabel}
                {required && <span className="text-red-500 mr-1">*</span>}
              </span>
            </>
          )}
        </label>
      )}

      <div className={cn('relative', isOpen && 'z-50')}>
        {/* Input */}
        <div className="relative flex items-center">
          <Search
            className={cn(
              sizeStyles.iconSize,
              'text-slate-600 absolute pointer-events-none transition-colors',
              sizeStyles.iconPos
            )}
          />
          <PatientNameHoverPreview
            fullName={selectedNameFormat?.fullName ?? ''}
            enabled={showInputHoverPreview}
            isRtl={isRtl}
          >
            <input
              ref={inputRef}
              id={id}
              name={name}
              type="text"
              value={inputDisplayValue}
              title={selectedNameFormat?.fullName}
              disabled={disabled}
              autoFocus={autoFocus}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onClick={handleClick}
              placeholder={placeholder ?? t.reception.patientSearchPlaceholder}
              dir={locale === 'en' ? 'ltr' : 'rtl'}
              className={cn(
                'w-full border transition-all font-sans',
                sizeStyles.input,
                sizeStyles.padding,
                'bg-white text-slate-900',
                error
                  ? 'border-red-400 focus:border-red-600 focus:ring-2 focus:ring-red-500/20'
                  : 'border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20',
                selectedPatient && !error && 'border-emerald-400 bg-emerald-50/40',
                disabled && 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed',
                inputClassName
              )}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isOpen}
              aria-controls="patient-search-results-list"
              aria-invalid={Boolean(error)}
            />
          </PatientNameHoverPreview>
          {/* Trailing actions: Spinner, Clear, and Down Arrow */}
          <div
            className={cn(
              'absolute flex items-center gap-1 text-slate-500',
              sizeStyles.actionPos
            )}
          >
            {isSearching && (
              <Loader2
                className={cn(
                  sizeStyles.iconSize,
                  'text-emerald-500 animate-spin'
                )}
              />
            )}
            {!isSearching && !disabled && (selectedPatient || query) && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleClear();
                }}
                className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer p-0.5 rounded-md"
                aria-label={t.reception.clearSelection}
              >
                <X className={sizeStyles.iconSize} />
              </button>
            )}
            {!disabled && (
              <button
                type="button"
                onMouseDown={handleDownArrowClick}
                className="text-slate-400 hover:text-emerald-700 transition-colors cursor-pointer p-0.5 rounded-md"
                aria-label={isOpen ? t.reception.loadMorePatients : t.reception.recentPatientsTitle}
                title={isOpen ? t.reception.loadMorePatients : t.reception.recentPatientsTitle}
              >
                <ChevronDown
                  className={cn(
                    sizeStyles.iconSize,
                    'transition-transform duration-200',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
            )}
          </div>
        </div>

        {/* Dropdown */}
        {isOpen && !disabled && (
          <div
            id="patient-search-results-list"
            ref={dropdownRef}
            className={cn(
              'absolute z-50 mt-1.5 min-w-full sm:min-w-[300px] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-in fade-in-50 duration-150',
              isRtl ? 'right-0' : 'left-0'
            )}
          >
            {/* Mode Header */}
            {!isSearchMode ? (
              <div className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-50/90 flex items-center justify-between border-b border-slate-100">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.reception.recentPatientsTitle}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {recentPatients.length} {t.reception.recentCountBadge}
                </span>
              </div>
            ) : (
              <div className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-50/90 flex items-center justify-between border-b border-slate-100">
                <span className="flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.reception.searchResultsTitle}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {searchResults.length}
                </span>
              </div>
            )}

            {/* List / Loader / Error / Empty State */}
            {fetchError ? (
              <div className="px-4 py-4 space-y-2.5 text-center" role="alert">
                <AlertCircle className="w-5 h-5 text-rose-500 mx-auto" />
                <p className="text-xs font-medium text-rose-700">{fetchError}</p>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleRetry();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.reception.retryLoadPatients}</span>
                </button>
              </div>
            ) : isListLoading ? (
              <div className="px-4 py-6 text-center space-y-2">
                <Loader2 className="w-5 h-5 text-emerald-600 animate-spin mx-auto" />
                <p className="text-xs text-slate-500">
                  {!isSearchMode
                    ? t.reception.loadingRecentPatients
                    : t.reception.patientSearchPlaceholder}
                </p>
              </div>
            ) : currentList.length > 0 ? (
              <>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {currentList.map((p, idx) => (
                    <PatientOptionRow
                      key={p.name}
                      patient={p}
                      isActive={idx === activeIndex}
                      isRtl={isRtl}
                      maxDisplayNameLength={maxDisplayNameLength}
                      itemPadding={sizeStyles.itemPadding}
                      avatarSize={sizeStyles.avatarSize}
                      nameText={sizeStyles.nameText}
                      subText={sizeStyles.subText}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>

                {/* Load 5 More Patients Action with Down Arrow */}
                {hasMore && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleLoadMore();
                    }}
                    disabled={isLoadingMore}
                    className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 border-t border-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label={t.reception.loadMorePatients}
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                        <span>{t.reception.loadingMorePatients}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t.reception.loadMorePatients}</span>
                      </>
                    )}
                  </button>
                )}

                {/* Subtle all-loaded indicator */}
                {!hasMore && currentList.length >= PATIENT_SEARCH_CONFIG.pageSizeIncrement && (
                  <div className="px-3.5 py-2 text-center text-[10px] text-slate-400 font-medium border-t border-slate-100 bg-slate-50/50">
                    {t.reception.allPatientsLoaded}
                  </div>
                )}

                {/* "New Patient" footer */}
                {canCreate && (
                  <button
                    type="button"
                    onMouseDown={handleTriggerCreate}
                    className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 border-t border-slate-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.reception.registerNewPatientPrompt}</span>
                  </button>
                )}
              </>
            ) : (
              <div className="px-4 py-4 space-y-2 text-center">
                <p className="text-xs text-slate-500">
                  {isSearchMode
                    ? `${t.reception.noResultsFor} "${query}"`
                    : t.reception.noPatientsYet}
                </p>
                {canCreate && (
                  <button
                    type="button"
                    onMouseDown={handleTriggerCreate}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors mx-auto cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.reception.registerNewPatient}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Validation Error or Helper Text or Selected Confirmation Badge */}
      {error ? (
        <p className="text-xs text-red-600 flex items-center gap-1 pt-0.5 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-xs text-slate-500 pt-0.5">{helperText}</p>
      ) : selectedPatient && showSelectedBadge ? (
        <p className="text-[11px] text-emerald-700 font-mono font-medium pt-0.5">
          {t.reception.patientSelectedPrefix} {selectedPatient.patientId}
        </p>
      ) : null}

      {/* Built-in Walk-in Patient Create Modal */}
      {enableQuickCreate && (
        <QuickPatientCreateDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          onCreated={handleInternalCreated}
          prefillName={query}
        />
      )}
    </div>
  );
}
