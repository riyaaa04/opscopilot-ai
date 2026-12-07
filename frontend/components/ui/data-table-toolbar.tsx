"use client";

import { Search } from "lucide-react";

export interface FilterOption {
  label: string;
  value: string;
  count?: number;
}

interface DataTableToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterOptions?: FilterOption[];
  activeFilter?: string;
  onFilterChange?: (value: string) => void;
  totalVisible: number;
  totalCount: number;
  itemLabel?: string;
}

export function DataTableToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search records...",
  filterOptions,
  activeFilter,
  onFilterChange,
  totalVisible,
  totalCount,
  itemLabel = "records",
}: DataTableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {filterOptions && onFilterChange ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter options">
            {filterOptions.map((option) => {
              const isActive = activeFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onFilterChange(option.value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  <span>{option.label}</span>
                  {typeof option.count === "number" ? (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white text-slate-600"
                      }`}
                    >
                      {option.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 sm:w-64 sm:flex-initial">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <span className="hidden text-xs text-slate-500 md:inline whitespace-nowrap">
          {totalVisible} of {totalCount} {itemLabel}
        </span>
      </div>
    </div>
  );
}
