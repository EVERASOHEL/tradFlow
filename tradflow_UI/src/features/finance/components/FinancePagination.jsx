import "./FinancePagination.css";

export default function FinancePagination({
  currentPage,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "entries",
}) {
  const totalPages = Math.max(1, Math.ceil((totalCount || 0) / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, totalCount || 0);

  const pages = [];
  const startPage = Math.max(1, safePage - 2);
  const endPage = Math.min(totalPages, safePage + 2);

  if (startPage > 1) {
    pages.push(1);
    if (startPage > 2) pages.push("...");
  }
  for (let p = startPage; p <= endPage; p += 1) {
    pages.push(p);
  }
  if (endPage < totalPages) {
    if (endPage < totalPages - 1) pages.push("...");
    pages.push(totalPages);
  }

  return (
    <div className="finance-pagination">
      <div className="pagination-left">
        <span className="pagination-entries-info">
          Showing <strong style={{ color: "#0f172a" }}>{startIndex}</strong> to{" "}
          <strong style={{ color: "#0f172a" }}>{endIndex}</strong> of{" "}
          <strong style={{ color: "#0f172a" }}>{totalCount || 0}</strong> {itemLabel}
        </span>
        <div className="pagination-pagesize-wrap">
          <span className="pagesize-label">Rows per page:</span>
          <select
            className="pagination-pagesize-select"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn-pagination-nav"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          title="First Page"
        >
          «
        </button>
        <button
          type="button"
          className="btn-pagination-nav"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(safePage - 1, 1))}
          title="Previous Page"
        >
          ‹
        </button>

        {pages.map((pNum, idx) =>
          pNum === "..." ? (
            <span
              key={`dots-${idx}`}
              style={{ padding: "0 4px", color: "#94a3b8", fontSize: "11px" }}
            >
              ...
            </span>
          ) : (
            <button
              key={pNum}
              type="button"
              className={`btn-pagination-page ${
                safePage === pNum ? "btn-pagination-page--active" : ""
              }`}
              onClick={() => onPageChange(pNum)}
            >
              {pNum}
            </button>
          )
        )}

        <button
          type="button"
          className="btn-pagination-nav"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(safePage + 1, totalPages))}
          title="Next Page"
        >
          ›
        </button>
        <button
          type="button"
          className="btn-pagination-nav"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          title="Last Page"
        >
          »
        </button>
      </div>
    </div>
  );
}
