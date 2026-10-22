import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";

export default function SaleProductAutocomplete({
  products = [],
  value,
  onChange,
  placeholder = "Search product code, name, SKU...",
  disabled = false,
}) {
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === value),
    [products, value]
  );

  const formatProductDisplay = (p) => {
    if (!p) return "";
    const code = p.productCode || p.code || p.sku || "";
    const name = p.productName || p.name || "";
    return code ? `${code} — ${name}` : name;
  };

  const [query, setQuery] = useState(formatProductDisplay(selectedProduct));
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 440, openUpwards: false });

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Sync display text when value or products list updates
  useEffect(() => {
    if (selectedProduct) {
      setQuery(formatProductDisplay(selectedProduct));
    } else if (!value) {
      setQuery("");
    }
  }, [value, selectedProduct]);

  // Filter products by search query
  const filteredProducts = useMemo(() => {
    if (!query) return products;
    if (selectedProduct && query === formatProductDisplay(selectedProduct)) {
      return products;
    }
    const q = query.toLowerCase().trim();
    return products.filter((p) => {
      const name = (p.productName || p.name || "").toLowerCase();
      const code = (p.productCode || p.code || p.sku || "").toLowerCase();
      const brand = (p.brand || "").toLowerCase();
      const category = (p.category || "").toLowerCase();
      const hsn = (p.hsnCode || "").toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        brand.includes(q) ||
        category.includes(q) ||
        hsn.includes(q)
      );
    });
  }, [products, query, selectedProduct]);

  const updatePosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const dropdownHeight = 290;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpwards = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

      const desiredWidth = Math.max(rect.width, 420);
      let left = rect.left;
      if (left + desiredWidth > window.innerWidth - 16) {
        left = window.innerWidth - desiredWidth - 16;
      }
      if (left < 12) left = 12;

      setCoords({
        top: openUpwards ? rect.top - dropdownHeight - 4 : rect.bottom + 4,
        left,
        width: desiredWidth,
        openUpwards,
      });
    }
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

  // Handle clicking outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(e.target))
      ) {
        setIsOpen(false);
        if (selectedProduct) {
          setQuery(formatProductDisplay(selectedProduct));
        } else if (!value) {
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedProduct, value]);

  const handleSelect = (product) => {
    onChange(product.id);
    setQuery(formatProductDisplay(product));
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange("");
    setQuery("");
    setIsOpen(true);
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
      setHighlightIndex((prev) => (prev + 1 < filteredProducts.length ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredProducts.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredProducts[highlightIndex]) {
        handleSelect(filteredProducts[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="sale-product-autocomplete-wrapper">
      <div className="sale-product-autocomplete-box">
        <input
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
            setQuery(e.target.value);
            setIsOpen(true);
            updatePosition();
            setHighlightIndex(0);
            if (!e.target.value) {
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
            title="Clear product selection"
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
          title="Toggle product suggestions"
        >
          ▾
        </span>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            className="sale-product-autocomplete-portal"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              zIndex: 999999,
            }}
          >
            <div className="sale-product-autocomplete-header">
              <span>Matching Products ({filteredProducts.length})</span>
              <small>Use ↑↓ keys, Enter to select</small>
            </div>

            <ul className="sale-product-autocomplete-list">
              {filteredProducts.length === 0 ? (
                <li className="sale-product-autocomplete-empty">
                  No products found matching &ldquo;{query}&rdquo;
                </li>
              ) : (
                filteredProducts.slice(0, 50).map((p, idx) => {
                  const stock = Number(p.currentStock || 0);
                  const sellingRate = Number(p.sellingPrice || p.purchasePrice || 0);
                  const code = p.productCode || p.code || p.sku || "PROD";
                  const isSelected = p.id === value;

                  return (
                    <li
                      key={p.id}
                      className={`sale-product-autocomplete-item ${
                        idx === highlightIndex ? "highlighted" : ""
                      } ${isSelected ? "selected" : ""}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(p);
                      }}
                      onMouseEnter={() => setHighlightIndex(idx)}
                    >
                      <div className="sale-product-autocomplete-item-row1">
                        <span className="sale-product-code-badge">{code}</span>
                        <strong className="sale-product-name">{p.productName || p.name}</strong>
                      </div>

                      <div className="sale-product-autocomplete-item-row2">
                        {/* Stock Status Badge */}
                        <span
                          className={`sale-product-stock-badge ${
                            stock <= 0
                              ? "stock-badge--out"
                              : stock <= 10
                              ? "stock-badge--low"
                              : "stock-badge--ok"
                          }`}
                        >
                          {stock <= 0
                            ? "🚫 Out of Stock (0)"
                            : stock <= 10
                            ? `⚠️ Low Stock (${stock} PCS)`
                            : `📦 Available: ${stock} PCS`}
                        </span>

                        <span className="sale-product-price-badge">
                          Selling: ₹
                          {sellingRate.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>

                        {p.brand && (
                          <span className="sale-product-brand-tag">🏢 {p.brand}</span>
                        )}
                        {p.category && (
                          <span className="sale-product-cat-tag">🏷️ {p.category}</span>
                        )}
                      </div>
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

