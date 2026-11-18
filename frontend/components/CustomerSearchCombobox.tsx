'use client';

import React, { useState, useEffect, useRef } from 'react';
import { searchCustomers, type Customer } from '@/lib/api/customers';
import {
  Search,
  Phone,
  IndianRupee,
  User,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react';

interface Props {
  /** Called when a customer is selected or cleared */
  onSelect: (customer: Customer | null) => void;
  /** Currently selected customer (controlled) */
  selected?: Customer | null;
  /** Placeholder text */
  placeholder?: string;
}

function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * CustomerSearchCombobox
 *
 * A reusable autocomplete widget for selecting a customer during POS billing.
 * Supports keyboard navigation, walk-in (no customer) mode, and displays
 * outstanding balance as a visual cue.
 */
export function CustomerSearchCombobox({
  onSelect,
  selected = null,
  placeholder = 'Search customer by name or phone…',
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await searchCustomers(query);
        setResults(data.customers);
        setOpen(true);
        setHighlightIndex(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (customer: Customer) => {
    onSelect(customer);
    setQuery('');
    setOpen(false);
  };

  const handleWalkIn = () => {
    onSelect(null);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(i + 1, results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex === results.length) {
        handleWalkIn();
      } else if (results[highlightIndex]) {
        handleSelect(results[highlightIndex]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  // If a customer is already selected, show the selected chip
  if (selected) {
    const overLimit =
      selected.creditLimit != null &&
      selected.outstandingBalance > selected.creditLimit;

    return (
      <div className="flex items-center gap-3 bg-white border border-brand-300 rounded-xl px-4 py-2.5 shadow-sm">
        <div className="w-8 h-8 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
          {selected.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {selected.name}
          </p>
          <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
            <span className="flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {selected.phone}
            </span>
            {selected.outstandingBalance > 0 && (
              <span
                className={`flex items-center gap-1 font-semibold ${
                  overLimit ? 'text-red-600' : 'text-amber-600'
                }`}
              >
                {overLimit && <AlertTriangle className="w-3 h-3" />}
                <IndianRupee className="w-3 h-3" />
                {formatINR(selected.outstandingBalance)} outstanding
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="text-slate-400 hover:text-red-500 transition"
          title="Remove customer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Input */}
      <div className="relative">
        {loading ? (
          <Loader2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-500 animate-spin pointer-events-none" />
        ) : (
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => query && results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white shadow-sm"
        />
      </div>

      {/* Dropdown */}
      {open && (
        <div
          ref={dropdownRef}
          className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden max-h-72 overflow-y-auto"
        >
          {/* Customer results */}
          {results.map((c, i) => {
            const overLimit =
              c.creditLimit != null && c.outstandingBalance > c.creditLimit;
            return (
              <button
                key={c.id}
                type="button"
                onMouseDown={() => handleSelect(c)}
                onMouseEnter={() => setHighlightIndex(i)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                  highlightIndex === i
                    ? 'bg-brand-50'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {c.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {c.name}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {c.phone}
                  </p>
                </div>
                {c.outstandingBalance > 0 && (
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                      overLimit
                        ? 'bg-red-100 text-red-600'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {overLimit && <AlertTriangle className="w-3 h-3" />}
                    {formatINR(c.outstandingBalance)}
                  </span>
                )}
              </button>
            );
          })}

          {/* Walk-in option */}
          <button
            type="button"
            onMouseDown={handleWalkIn}
            onMouseEnter={() => setHighlightIndex(results.length)}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left border-t border-slate-100 transition-colors ${
              highlightIndex === results.length
                ? 'bg-slate-50'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">
                Walk-in / Cash Sale
              </p>
              <p className="text-xs text-slate-400">
                Proceed without linking a customer record
              </p>
            </div>
          </button>

          {/* No results */}
          {results.length === 0 && !loading && query.trim() && (
            <div className="px-4 py-3 text-sm text-slate-500 text-center">
              No customers found for &quot;{query}&quot;
            </div>
          )}
        </div>
      )}
    </div>
  );
}
