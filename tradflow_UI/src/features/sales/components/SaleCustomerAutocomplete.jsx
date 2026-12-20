import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";

export default function SaleCustomerAutocomplete({
  customers = [],
  value,
  onChange,
  placeholder = "Type to search customer name...",
  disabled = false,
  inputId = "customerSelect",
}) {
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === value),
    [customers, value]
  );

  const getCustomerLabel = (c) => (c ? c.partyName || c.name || "" : "");

  const [query, setQuery] = useState(getCustomerLabel(selectedCustomer));
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [coords, setCoords] = useState({
    top: 0,
    left: 0,
    width: 340,
    openUpwards: false,
    maxHeight: 260,
  });

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (selectedCustomer) {
      setQuery(getCustomerLabel(selectedCustomer));
    } else if (!value) {
      setQuery("");
    }
  }, [value, selectedCustomer]);

  const filteredCustomers = useMemo(() => {
    if (!query) return customers;
    if (selectedCustomer && query === getCustomerLabel(selectedCustomer)) {
      return customers;
    }
    const q = query.toLowerCase().trim();
    return customers.filter((c) => {
      const name = (c.partyName || c.name || "").toLowerCase();
      const trade = (c.tradeName || "").toLowerCase();
      const code = (c.companyCode || "").toLowerCase();
      const city = (c.city || "").toLowerCase();
      const gstin = (c.gstin || "").toLowerCase();
      return (
        name.includes(q) ||
        trade.includes(q) ||
        code.includes(q) ||
        city.includes(q) ||
        gstin.includes(q)
      );
    });
  }, [customers, query, selectedCustomer]);

  const updatePosition = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpwards = spaceBelow < 160 && spaceAbove > spaceBelow;

    const desiredWidth = Math.max(rect.width, 320);
    let left = rect.left;
    if (left + desiredWidth > window.innerWidth - 16) {
      left = window.innerWidth - desiredWidth - 16;
    }
    if (left < 12) left = 12;

    const maxHeight = openUpwards
      ? Math.min(260, Math.max(120, spaceAbove - 16))
      : Math.min(260, Math.max(120, spaceBelow - 16));

    setCoords({
      top: openUpwards ? rect.top - 4 : rect.bottom + 4,
      left,
      width: desiredWidth,
      openUpwards,
      maxHeight,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(e.target))
      ) {
        setIsOpen(false);
        if (selectedCustomer) {
          setQuery(getCustomerLabel(selectedCustomer));
        } else if (!value) {
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedCustomer, value]);

  const handleSelect = (customer) => {
    onChange(customer.id);
    setQuery(getCustomerLabel(customer));
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setQuery("");
    setIsOpen(true);
    setHighlightIndex(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        setIsOpen(true);
        updatePosition();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev + 1 < filteredCustomers.length ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) =>
        prev - 1 >= 0 ? prev - 1 : Math.max(0, filteredCustomers.length - 1)
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredCustomers[highlightIndex]) {
        handleSelect(filteredCustomers[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="sale-product-autocomplete-wrapper">
      <div className="sale-product-autocomplete-box">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          className="sale-product-autocomplete-input"
          placeholder={placeholder}
          value={query}
          disabled={disabled}
          onFocus={() => {
            setIsOpen(true);
            updatePosition();
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            setQuery(nextVal);
            setIsOpen(true);
            updatePosition();
            setHighlightIndex(0);
            if (value && nextVal !== getCustomerLabel(selectedCustomer)) {
              onChange("");
            }
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />

        {query && !disabled && (
          <button
            type="button"
            className="sale-product-autocomplete-clear"
            onClick={handleClear}
            tabIndex={-1}
            title="Clear customer selection"
          >
            ×
          </button>
        )}

        <span
          className="sale-product-autocomplete-arrow"
          onClick={() => {
            if (!disabled) {
              const next = !isOpen;
              setIsOpen(next);
              if (next) {
                updatePosition();
                inputRef.current?.focus();
              }
            }
          }}
          title="Toggle customer suggestions"
        >
          ▾
        </span>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            className={`sale-product-autocomplete-portal ${
              coords.openUpwards ? "open-upwards" : "open-downwards"
            }`}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              transform: coords.openUpwards ? "translateY(-100%)" : "none",
              zIndex: 999999,
            }}
          >
            <div className="sale-product-autocomplete-header">
              <span>Matching Customers ({filteredCustomers.length})</span>
              <small>Use ↑↓ keys, Enter to select</small>
            </div>

            <ul className="sale-product-autocomplete-list">
              {filteredCustomers.length === 0 ? (
                <li className="sale-product-autocomplete-empty">
                  No customers found matching &ldquo;{query}&rdquo;
                </li>
              ) : (
                filteredCustomers.slice(0, 50).map((c, idx) => {
                  const isSelected = c.id === value;
                  const name = getCustomerLabel(c);
                  return (
                    <li
                      key={c.id}
                      className={`sale-product-autocomplete-item sale-product-autocomplete-item--single-line ${
                        idx === highlightIndex ? "highlighted" : ""
                      } ${isSelected ? "selected" : ""}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(c);
                      }}
                      onMouseEnter={() => setHighlightIndex(idx)}
                    >
                      <strong className="sale-product-name-single" title={name}>
                        {name}
                      </strong>
                      {c.city && (
                        <span className="sale-customer-city-pill">{c.city}</span>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
