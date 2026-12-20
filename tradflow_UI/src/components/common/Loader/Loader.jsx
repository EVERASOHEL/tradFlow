import "./Loader.css";

export default function Loader({
  label = "Loading TradeFlow data...",
  variant = "wave", // "wave", "table", "rows", "inline", "spinner"
  size = "md",
  columns = 8,
  rows = 7,
}) {
  // If explicitly requested legacy spinner
  if (variant === "spinner") {
    return (
      <div className="loader" role="status" aria-live="polite">
        <span className="loader__mark" aria-hidden="true" />
        <span className="loader__label">{label}</span>
      </div>
    );
  }

  // Real-Fill Skeleton Rows inside an existing <tbody>
  if (variant === "rows") {
    const getCellWidth = (cIdx, rIdx) => {
      const variations = [
        ["75%", "65%", "45%", "90%", "60%", "70%", "85%", "50%", "55%", "65%", "70%", "60%"],
        ["70%", "75%", "50%", "80%", "65%", "55%", "80%", "45%", "60%", "70%", "65%", "55%"],
        ["85%", "60%", "40%", "92%", "70%", "65%", "75%", "55%", "50%", "65%", "70%", "65%"],
        ["75%", "70%", "55%", "85%", "55%", "75%", "85%", "60%", "65%", "70%", "65%", "50%"],
      ];
      return variations[rIdx % variations.length][cIdx % variations[0].length];
    };

    return Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={`skel-row-${rIdx}`} className="skeleton-table-row">
        {Array.from({ length: columns }).map((_, cIdx) => (
          <td key={`skel-cell-${rIdx}-${cIdx}`}>
            <div
              className="skeleton-wave skeleton-td"
              style={{
                width: getCellWidth(cIdx, rIdx),
                animationDelay: `${((rIdx * 0.08) + (cIdx * 0.03)).toFixed(2)}s`,
              }}
            />
          </td>
        ))}
      </tr>
    ));
  }

  // Real-Fill Standalone Table Skeleton Wave (header + rows)
  if (variant === "table") {
    const getThWidth = (cIdx) => {
      const presets = ["70%", "60%", "50%", "85%", "65%", "60%", "75%", "50%", "55%", "65%", "70%"];
      return presets[cIdx % presets.length];
    };

    const getCellWidth = (cIdx, rIdx) => {
      const variations = [
        ["75%", "65%", "45%", "90%", "60%", "70%", "85%", "50%", "55%", "65%", "70%"],
        ["70%", "75%", "50%", "80%", "65%", "55%", "80%", "45%", "60%", "70%", "65%"],
        ["85%", "60%", "40%", "92%", "70%", "65%", "75%", "55%", "50%", "65%", "70%"],
        ["75%", "70%", "55%", "85%", "55%", "75%", "85%", "60%", "65%", "70%", "65%"],
      ];
      return variations[rIdx % variations.length][cIdx % 11];
    };

    return (
      <div className="loader-table-fill" role="status" aria-live="polite">
        <div className="loader-table-fill__top">
          <div className="loader-wave-visual-sm" aria-hidden="true">
            <span className="wave-bar wave-bar-1" />
            <span className="wave-bar wave-bar-2" />
            <span className="wave-bar wave-bar-3" />
            <span className="wave-bar wave-bar-4" />
            <span className="wave-bar wave-bar-5" />
          </div>
          <span className="loader-table-fill__label">{label}</span>
        </div>

        <div className="table-responsive">
          <table className="skeleton-grid-table">
            <thead>
              <tr>
                {Array.from({ length: columns }).map((_, cIdx) => (
                  <th key={`th-${cIdx}`}>
                    <div className="skeleton-wave skeleton-th" style={{ width: getThWidth(cIdx) }} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows }).map((_, rIdx) => (
                <tr key={`tr-${rIdx}`}>
                  {Array.from({ length: columns }).map((_, cIdx) => (
                    <td key={`td-${rIdx}-${cIdx}`}>
                      <div
                        className="skeleton-wave skeleton-td"
                        style={{
                          width: getCellWidth(cIdx, rIdx),
                          animationDelay: `${((rIdx * 0.08) + (cIdx * 0.03)).toFixed(2)}s`,
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Compact Inline Wave Loader
  if (variant === "inline") {
    return (
      <span className={`loader-inline loader--${size}`} role="status" aria-live="polite">
        <span className="loader-wave-visual-sm" aria-hidden="true">
          <span className="wave-bar wave-bar-1" />
          <span className="wave-bar wave-bar-2" />
          <span className="wave-bar wave-bar-3" />
        </span>
        {label && <span className="loader-inline__label">{label}</span>}
      </span>
    );
  }

  // Default: Standalone Wave Loader with harmonic bars
  return (
    <div className={`loader-wave-container loader--${size}`} role="status" aria-live="polite">
      <div className="loader-wave-visual" aria-hidden="true">
        <span className="wave-bar wave-bar-1" />
        <span className="wave-bar wave-bar-2" />
        <span className="wave-bar wave-bar-3" />
        <span className="wave-bar wave-bar-4" />
        <span className="wave-bar wave-bar-5" />
      </div>
      <div className="loader-wave-text">
        <span className="loader-wave-title">{label}</span>
        <span className="loader-wave-sub">Live wave synchronization...</span>
      </div>
    </div>
  );
}
