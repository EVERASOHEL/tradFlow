import { useState } from "react";

const PBI_CORAL_PALETTE = [
  "#f46d75",
  "#f78f95",
  "#f9aeb3",
  "#fbc9cd",
  "#fddfe2",
  "#cbd5e1",
];

const PBI_MULTI_PALETTE = [
  "#1d4ed8",
  "#0ea5e9",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
];

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(cx, cy, rOuter, rInner, startAngle, endAngle) {
  // Handle full circle cleanly
  if (endAngle - startAngle >= 359.9) {
    endAngle = startAngle + 359.9;
  }
  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endAngle);
  const innerEnd = polarToCartesian(cx, cy, rInner, endAngle);
  const innerStart = polarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function formatInr(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

export default function DonutMixCard({
  slices = [],
  palette = "coral", // 'coral' | 'multi'
  emptyLabel = "No breakdown data available yet",
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const validSlices = slices.filter((s) => Number(s.amount || 0) > 0);
  const total = validSlices.reduce((acc, s) => acc + Number(s.amount || 0), 0);

  if (!validSlices.length || total <= 0) {
    return <div className="pbi-empty-state">{emptyLabel}</div>;
  }

  const colors = palette === "multi" ? PBI_MULTI_PALETTE : PBI_CORAL_PALETTE;
  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 94;
  const rInner = 46;
  const rLabel = (rOuter + rInner) / 2;

  let currentAngle = 0;
  const arcs = validSlices.map((s, idx) => {
    const val = Number(s.amount || 0);
    const pct = (val / total) * 100;
    const sweep = (val / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    const midAngle = startAngle + sweep / 2;
    currentAngle = endAngle;

    const labelPos = polarToCartesian(cx, cy, rLabel, midAngle);
    return {
      ...s,
      idx,
      pct,
      color: colors[idx % colors.length],
      path: describeDonutArc(cx, cy, rOuter, rInner, startAngle, endAngle),
      labelPos,
      showLabel: pct >= 7.5,
    };
  });

  const activeSlice = hoveredIdx !== null ? arcs[hoveredIdx] : null;

  return (
    <div className="pbi-donut-layout">
      <div className="pbi-donut-svg-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {arcs.map((arc) => (
            <g
              key={arc.label}
              onMouseEnter={() => setHoveredIdx(arc.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <path
                d={arc.path}
                fill={arc.color}
                stroke="#ffffff"
                strokeWidth="2.5"
                opacity={hoveredIdx !== null && hoveredIdx !== arc.idx ? 0.65 : 1}
              />
              {arc.showLabel && (
                <text
                  x={arc.labelPos.x}
                  y={arc.labelPos.y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={arc.idx >= 3 && palette === "coral" ? "#334155" : "#0f172a"}
                  pointerEvents="none"
                >
                  {arc.pct.toFixed(1)}%
                </text>
              )}
            </g>
          ))}
        </svg>

        <div className="pbi-donut-center">
          {activeSlice ? (
            <>
              <small title={activeSlice.label}>{activeSlice.label}</small>
              <strong>{formatInr(activeSlice.amount)}</strong>
            </>
          ) : (
            <>
              <small>Total</small>
              <strong>{formatInr(total)}</strong>
            </>
          )}
        </div>
      </div>

      <div className="pbi-donut-legend">
        {arcs.map((arc) => (
          <div
            key={arc.label}
            className={`pbi-donut-leg-item ${hoveredIdx === arc.idx ? "is-hovered" : ""}`}
            onMouseEnter={() => setHoveredIdx(arc.idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <span className="pbi-donut-dot" style={{ background: arc.color }} />
            <span className="pbi-donut-leg-label" title={arc.label}>
              {arc.label}
            </span>
            <span className="pbi-donut-leg-pct">{arc.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

