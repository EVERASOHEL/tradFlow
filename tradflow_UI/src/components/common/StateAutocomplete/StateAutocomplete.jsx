import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  INDIAN_STATES,
  getStateByCode,
  getStateDisplayName,
} from "../../../constants/indianStates";
import "./StateAutocomplete.css";

export default function StateAutocomplete({
  name = "stateId",
  id = "stateId",
  value = "",
  onChange,
  required = false,
  placeholder = "Search Indian State (e.g. Gujarat, 24, Delhi)...",
  disabled = false,
}) {
  const initialSelected = useMemo(() => getStateByCode(value), [value]);
  const [selectedState, setSelectedState] = useState(initialSelected);
  const [query, setQuery] = useState(initialSelected ? getStateDisplayName(initialSelected) : "");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  // Sync state if external value changes (e.g. editing different company)
  useEffect(() => {
    const matched = getStateByCode(value);
    setSelectedState(matched);
    setQuery(matched ? getStateDisplayName(matched) : "");
  }, [value]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        // Reset query to selected state display if closed without selecting
        if (selectedState) {
          setQuery(getStateDisplayName(selectedState));
        } else {
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedState]);

  // Filter states
  const filteredStates = useMemo(() => {
    if (!query) return INDIAN_STATES;
    const q = query.toLowerCase().trim();
    return INDIAN_STATES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.gstCode.includes(q) ||
        String(s.code).includes(q) ||
        s.type.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (state) => {
    setSelectedState(state);
    setQuery(getStateDisplayName(state));
    setIsOpen(false);
    if (onChange) {
      onChange(state);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setSelectedState(null);
    setQuery("");
    setIsOpen(true);
    if (onChange) {
      onChange(null);
    }
    inputRef.current?.focus();
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev < filteredStates.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev > 0 ? prev - 1 : filteredStates.length - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredStates[highlightIndex]) {
        handleSelect(filteredStates[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="state-autocomplete-wrapper" ref={wrapperRef}>
      {/* Hidden input to pass stateId to HTML form submissions */}
      <input
        type="hidden"
        name={name}
        id={id}
        value={selectedState?.code ?? ""}
      />

      <div className="state-autocomplete-input-wrap">
        <input
          ref={inputRef}
          type="text"
          className="state-autocomplete-input"
          placeholder={placeholder}
          value={query}
          disabled={disabled}
          required={required && !selectedState}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setHighlightIndex(0);
          }}
          onFocus={(e) => {
            // Auto text select so user can immediately type without backspacing
            e.target.select();
            setIsOpen(true);
          }}
          onClick={(e) => {
            // Auto text select on click
            e.target.select();
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />

        {selectedState && !disabled && (
          <button
            type="button"
            className="state-autocomplete-clear-btn"
            onClick={handleClear}
            title="Clear selected state"
            tabIndex={-1}
          >
            ✕
          </button>
        )}

        <span className={`state-autocomplete-chevron ${isOpen ? "open" : ""}`}>
          ▼
        </span>
      </div>

      {isOpen && (
        <ul className="state-autocomplete-dropdown" role="listbox">
          {filteredStates.length === 0 ? (
            <li className="state-autocomplete-empty">No matching states found</li>
          ) : (
            filteredStates.map((state, index) => {
              const isSelected = selectedState?.code === state.code;
              const isHighlighted = index === highlightIndex;
              return (
                <li
                  key={state.code}
                  role="option"
                  aria-selected={isSelected}
                  className={`state-autocomplete-item ${
                    isSelected ? "selected" : ""
                  } ${isHighlighted ? "highlighted" : ""}`}
                  onMouseDown={(e) => {
                    e.preventDefault(); // Prevent blur before select
                    handleSelect(state);
                  }}
                  onMouseEnter={() => setHighlightIndex(index)}
                >
                  <span className="state-item-name">
                    <span className="state-code-pill">{state.gstCode}</span>
                    <span>{state.name}</span>
                  </span>
                  <span className="state-type-badge">{state.type}</span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

