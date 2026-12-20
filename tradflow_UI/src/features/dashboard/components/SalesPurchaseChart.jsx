import { useState } from "react";

function formatCompactInr(val) {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(0)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

function formatFullInr(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SalesPurchaseChart({ data = [] }) {
  const [chartMode, setChartMode] = useState("TRADE"); // 'TRADE' | 'CASHFLOW'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="pbi-empty-state">
        <span>📊</span>
        <p>No monthly sales or purchase transactions found for this filter.</p>
      </div>
    );
  }

  const isTrade = chartMode === "TRADE";
  const primaryVals = data.map((d) => Number(isTrade ? d.salesAmount : d.receiptsAmount) || 0);
  const secondaryVals = data.map((d) => Number(isTrade ? d.purchaseAmount : d.expensesAmount) || 0);
  const maxVal = Math.max(...primaryVals, ...secondaryVals, 100);
  const niceMax = Math.ceil((maxVal * 1.18) / 10) * 10;

  const svgWidth = Math.max(660, data.length * 64 + 76);
  const svgHeight = 258;
  const padLeft = 60;
  const padRight = 20;
  const padTop = 28;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const slotW = plotW / data.length;
  const barW = Math.min(22, Math.max(10, slotW * 0.28));
  const barGap = 4;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const yFor = (val) => {
    const ratio = Math.max(0, Math.min(1, Number(val || 0) / niceMax));
    return padTop + plotH - ratio * plotH;
  };

  const spreadPoints = isTrade
    ? data
        .map((d, i) => {
          const cx = padLeft + i * slotW + slotW / 2;
          const clamped = Math.max(0, Number(d.netSpread || 0));
          return `${cx},${yFor(clamped)}`;
        })
        .join(" ")
    : "";

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="pbi-chart-wrap">
      <div className="pbi-chart-toolbar">
        <div className="pbi-chart-legend">
          <span className="pbi-legend-item">
            <i className="pbi-dot pbi-dot--sales" />
            {isTrade ? "Sales Revenue" : "Receipts"}
          </span>
          <span className="pbi-legend-item">
            <i className="pbi-dot pbi-dot--purchase" />
            {isTrade ? "Purchases" : "Expenses"}
          </span>
          {isTrade && (
            <>
              <span className="pbi-legend-item">
                <i className="pbi-line-swatch" />
                Positive Margin
              </span>
              <span className="pbi-legend-item pbi-legend-item--peak">
                ★ Peak Selling Month
              </span>
            </>
          )}
        </div>

        <div className="pbi-seg">
          <button
            type="button"
            className={`pbi-seg-btn ${isTrade ? "is-active" : ""}`}
            onClick={() => setChartMode("TRADE")}
          >
            Sales vs Purchase
          </button>
          <button
            type="button"
            className={`pbi-seg-btn ${!isTrade ? "is-active" : ""}`}
            onClick={() => setChartMode("CASHFLOW")}
          >
            Receipts vs Expenses
          </button>
        </div>
      </div>

      <div className="pbi-svg-scroll">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="pbi-svg-chart"
          preserveAspectRatio="xMidYMid meet"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="pbiSalesBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <linearGradient id="pbiPeakBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="pbiPurchaseBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
            <linearGradient id="pbiExpenseBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="100%" stopColor="#e11d48" />
            </linearGradient>
          </defs>

          {yTicks.map((t) => {
            const val = niceMax * t;
            const y = padTop + plotH - t * plotH;
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke={t === 0 ? "#cbd5e1" : "#eef2f6"}
                  strokeWidth={t === 0 ? 1.2 : 1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="600"
                  fill="#64748b"
                >
                  {formatCompactInr(val)}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const slotX = padLeft + idx * slotW;
            const center = slotX + slotW / 2;
            const val1 = Number(isTrade ? d.salesAmount : d.receiptsAmount) || 0;
            const val2 = Number(isTrade ? d.purchaseAmount : d.expensesAmount) || 0;
            const y1 = yFor(val1);
            const y2 = yFor(val2);
            const h1 = Math.max(val1 > 0 ? 4 : 0, padTop + plotH - y1);
            const h2 = Math.max(val2 > 0 ? 4 : 0, padTop + plotH - y2);
            const isHovered = hoveredIdx === idx;
            const isPeak = isTrade && d.peakSalesMonth;

            return (
              <g
                key={d.monthKey}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredIdx(idx)}
              >
                <rect
                  x={slotX + 3}
                  y={padTop - 8}
                  width={Math.max(4, slotW - 6)}
                  height={plotH + 10}
                  rx="6"
                  fill={isHovered ? "rgba(37, 99, 235, 0.06)" : isPeak ? "rgba(245, 158, 11, 0.07)" : "transparent"}
                />

                <rect
                  x={center - barW - barGap / 2}
                  y={padTop + plotH - h1}
                  width={barW}
                  height={h1}
                  rx="3"
                  fill={isPeak ? "url(#pbiPeakBar)" : "url(#pbiSalesBar)"}
                  opacity={hoveredIdx !== null && !isHovered ? 0.65 : 1}
                />

                <rect
                  x={center + barGap / 2}
                  y={padTop + plotH - h2}
                  width={barW}
                  height={h2}
                  rx="3"
                  fill={isTrade ? "url(#pbiPurchaseBar)" : "url(#pbiExpenseBar)"}
                  opacity={hoveredIdx !== null && !isHovered ? 0.65 : 1}
                />

                {isPeak && val1 > 0 && (
                  <text
                    x={center - barW / 2 - barGap / 2}
                    y={Math.max(13, padTop + plotH - h1 - 5)}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#b45309"
                  >
                    ★ {formatCompactInr(val1)}
                  </text>
                )}

                <text
                  x={center}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isPeak || isHovered ? "700" : "600"}
                  fill={isPeak ? "#b45309" : isHovered ? "#1d4ed8" : "#475569"}
                >
                  {d.monthLabel}
                </text>
              </g>
            );
          })}

          {isTrade && data.length > 1 && (
            <>
              <polyline
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="4 3"
                points={spreadPoints}
                pointerEvents="none"
              />
              {data.map((d, idx) => {
                const cx = padLeft + idx * slotW + slotW / 2;
                const clamped = Math.max(0, Number(d.netSpread || 0));
                return (
                  <circle
                    key={`pt-${d.monthKey}`}
                    cx={cx}
                    cy={yFor(clamped)}
                    r={hoveredIdx === idx ? 4.5 : 3}
                    fill="#ffffff"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    pointerEvents="none"
                  />
                );
              })}
            </>
          )}
        </svg>
      </div>

      <div className="pbi-chart-footer">
        {hovered ? (
          <div className="pbi-hover-row">
            <strong>
              {hovered.monthLabel}
              {hovered.peakSalesMonth && <span className="pbi-peak-pill">★ Best Month</span>}
            </strong>
            <span>
              {isTrade ? "Sales" : "Receipts"}:{" "}
              <strong className="text-emerald">
                {formatFullInr(isTrade ? hovered.salesAmount : hovered.receiptsAmount)}
              </strong>{" "}
              {isTrade && <small>({hovered.salesCount} inv)</small>}
            </span>
            <span>
              {isTrade ? "Purchases" : "Expenses"}:{" "}
              <strong className="text-blue">
                {formatFullInr(isTrade ? hovered.purchaseAmount : hovered.expensesAmount)}
              </strong>{" "}
              {isTrade && <small>({hovered.purchaseCount} bills)</small>}
            </span>
            {isTrade && (
              <span>
                Net Spread:{" "}
                <strong className={Number(hovered.netSpread) >= 0 ? "text-emerald" : "text-rose"}>
                  {formatFullInr(hovered.netSpread)}
                </strong>
              </span>
            )}
          </div>
        ) : (
          <span className="pbi-hover-hint">
            Hover over any month column to inspect Sales, Purchases &amp; Margin values.
          </span>
        )}
      </div>
    </div>
  );
}

