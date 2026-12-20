function formatTick(val) {
  const num = Number(val || 0);
  if (num === 0) return "0";
  if (num >= 1e7) return `${(num / 1e7).toFixed(1)}Cr`;
  if (num >= 1e5) return `${(num / 1e5).toFixed(1)}L`;
  if (num >= 1e3) return `${Math.round(num / 1e3)}K`;
  return String(Math.round(num));
}

function formatNum(val) {
  return Number(val || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });
}

export default function HorizontalBarChart({
  items = [],
  barColor = "cyan", // 'cyan' | 'emerald' | 'indigo' | 'blue'
  emptyMessage = "No data available for this chart.",
}) {
  if (!items || items.length === 0) {
    return <div className="pbi-empty-state">{emptyMessage}</div>;
  }

  const maxVal = Math.max(...items.map((i) => Number(i.value || 0)), 1);
  // Nice rounded axis maximum
  const stepCount = 5;
  const rawStep = maxVal / stepCount;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rawStep, 1))));
  const niceStep = Math.ceil(rawStep / mag) * mag;
  const axisMax = niceStep * stepCount;
  const ticks = Array.from({ length: stepCount + 1 }, (_, i) => i * niceStep);

  return (
    <div className="pbi-hbar-root">
      <div className="pbi-hbar-plot">
        {/* Background vertical gridlines aligned with bars */}
        <div className="pbi-hbar-grid-overlay" aria-hidden="true">
          <div className="pbi-hbar-label-spacer" />
          <div className="pbi-hbar-grid-area">
            {ticks.map((t) => {
              const leftPct = (t / axisMax) * 100;
              return (
                <div
                  key={t}
                  className="pbi-hbar-vline"
                  style={{ left: `${leftPct}%` }}
                />
              );
            })}
          </div>
        </div>

        {/* Rows */}
        <div className="pbi-hbar-rows">
          {items.map((item) => {
            const val = Number(item.value || 0);
            const widthPct = Math.max(2, Math.min(100, (val / axisMax) * 100));
            const labelInside = widthPct >= 26;

            return (
              <div key={item.id} className="pbi-hbar-row" title={item.tooltip || item.label}>
                <div className="pbi-hbar-y-label">
                  <span className="pbi-hbar-name">{item.label}</span>
                  {item.subLabel && <small className="pbi-hbar-sub">{item.subLabel}</small>}
                </div>

                <div className="pbi-hbar-track">
                  <div
                    className={`pbi-hbar-fill pbi-hbar-fill--${barColor}`}
                    style={{ width: `${widthPct}%` }}
                  >
                    {labelInside && (
                      <span className="pbi-hbar-val-in">
                        {item.formattedValue || formatNum(val)}
                      </span>
                    )}
                  </div>
                  {!labelInside && (
                    <span className="pbi-hbar-val-out">
                      {item.formattedValue || formatNum(val)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* X-Axis Tick Labels */}
        <div className="pbi-hbar-xaxis">
          <div className="pbi-hbar-label-spacer" />
          <div className="pbi-hbar-ticks">
            {ticks.map((t) => (
              <span
                key={t}
                className="pbi-hbar-tick"
                style={{ left: `${(t / axisMax) * 100}%` }}
              >
                {formatTick(t)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
