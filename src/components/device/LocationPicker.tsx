import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import { AlertCircle, Check, MapPin, RefreshCw, Search, X } from "lucide-react";
import {
  formatLocationLabel,
  searchLocations,
} from "../../services/geocoding.ts";
import type { GeocodingResult } from "../../types/Location.ts";

interface LocationPickerProps {
  inputId?: string;
  selectedLocation: GeocodingResult | null;
  onSelectLocation: (location: GeocodingResult | null) => void;
  disabled?: boolean;
  hasError?: boolean;
}

const DEBOUNCE_MS = 350;

const LocationPicker = ({
  inputId = "device-location",
  selectedLocation,
  onSelectLocation,
  disabled = false,
  hasError = false,
}: LocationPickerProps) => {
  const [query, setQuery] = useState(() =>
    selectedLocation ? formatLocationLabel(selectedLocation) : "",
  );
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [retryCount, setRetryCount] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();

    if (selectedLocation || trimmed.length < 2) {
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const locations = await searchLocations(trimmed, controller.signal);
        if (controller.signal.aborted) return;
        setResults(locations);
        setHasSearched(true);
        setHighlightedIndex(locations.length > 0 ? 0 : -1);
      } catch (err) {
        if (controller.signal.aborted) return;
        setResults([]);
        setHasSearched(true);
        setHighlightedIndex(-1);
        setSearchError(
          err instanceof Error && err.message
            ? "Could not load cities. Check your connection and try again."
            : "Failed to search cities.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedLocation, retryCount]);

  const handleSelect = (location: GeocodingResult) => {
    setQuery(formatLocationLabel(location));
    setResults([]);
    setHasSearched(false);
    setSearchError(null);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    onSelectLocation(location);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setQuery(nextValue);
    setHighlightedIndex(-1);

    if (selectedLocation) {
      onSelectLocation(null);
    }

    if (nextValue.trim().length >= 2) {
      setIsDropdownOpen(true);
      setHasSearched(false);
    } else {
      setIsDropdownOpen(false);
      setResults([]);
      setSearchError(null);
      setHasSearched(false);
    }
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setSearchError(null);
    setHasSearched(false);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    onSelectLocation(null);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsDropdownOpen(false);
      return;
    }

    if (!isDropdownOpen || results.length === 0) {
      if (e.key === "Enter" && !selectedLocation) {
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target =
        highlightedIndex >= 0 && highlightedIndex < results.length
          ? results[highlightedIndex]
          : results[0];
      if (target) {
        handleSelect(target);
      }
    }
  };

  const showDropdown =
    isDropdownOpen &&
    !selectedLocation &&
    query.trim().length >= 2 &&
    (isSearching || Boolean(searchError) || hasSearched);

  const showUnselectedHint =
    !selectedLocation && query.trim().length > 0 && !isSearching;

  return (
    <div ref={containerRef} className="form-control w-full">
      <label className="label" htmlFor={inputId}>
        <span className="label-text">Location (City)</span>
        {selectedLocation && (
          <span className="label-text-alt text-success inline-flex items-center gap-1 font-medium">
            <Check className="w-3.5 h-3.5" />
            Selected
          </span>
        )}
      </label>

      <div className="relative">
        <Search className="w-4 h-4 text-base-content/50 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-10" />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-controls={`${inputId}-listbox`}
          className={`input input-bordered w-full pl-9 pr-10 ${
            hasError ? "input-error" : ""
          }`}
          placeholder="Search city (e.g. Craiova)"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (!selectedLocation && query.trim().length >= 2) {
              setIsDropdownOpen(true);
            }
          }}
          disabled={disabled}
          autoComplete="off"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
          {isSearching ? (
            <span className="loading loading-spinner loading-xs text-primary mr-1"></span>
          ) : query ? (
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled}
              className="btn btn-ghost btn-xs btn-circle"
              aria-label="Clear location"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {showDropdown && (
        <div
          id={`${inputId}-listbox`}
          role="listbox"
          className="mt-1.5 max-h-52 overflow-y-auto rounded-box border border-base-300 bg-base-100 shadow-md divide-y divide-base-200"
        >
          {isSearching ? (
            <div className="flex items-center justify-center gap-2 py-4 px-3 text-sm text-base-content/60">
              <span className="loading loading-spinner loading-xs text-primary"></span>
              <span>Searching cities...</span>
            </div>
          ) : searchError ? (
            <div className="flex flex-col items-center justify-center gap-2 py-4 px-3 text-center">
              <div className="flex items-center gap-1.5 text-xs text-error">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
              <button
                type="button"
                onClick={() => setRetryCount((prev) => prev + 1)}
                disabled={disabled}
                className="btn btn-outline btn-xs gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="py-4 px-3 text-center text-xs text-base-content/60">
              No cities found
            </div>
          ) : (
            results.map((location, index) => {
              const label = formatLocationLabel(location);
              const isHighlighted = index === highlightedIndex;
              return (
                <button
                  key={location.id}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  disabled={disabled}
                  onClick={() => handleSelect(location)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isHighlighted
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-base-200/70"
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0 opacity-60" />
                  <span className="text-sm truncate flex-1">{label}</span>
                  {location.country_code && (
                    <span className="badge badge-ghost badge-xs shrink-0">
                      {location.country_code}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {hasError ? (
        <label className="label py-1">
          <span className="label-text-alt text-error">
            {selectedLocation
              ? "Please pick a different city from the suggestions."
              : "Please select a valid city from the suggestions."}
          </span>
        </label>
      ) : showUnselectedHint ? (
        <label className="label py-1">
          <span className="label-text-alt text-base-content/60">
            {query.trim().length < 2
              ? "Type at least 2 characters to search cities."
              : "Pick a city from the suggestions list to confirm."}
          </span>
        </label>
      ) : null}
    </div>
  );
};

export default LocationPicker;
