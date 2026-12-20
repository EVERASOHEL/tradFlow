import { useState } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useAuth } from "../../../hooks/useAuth";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import {
  useGetProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetCategoriesQuery,
  useGetUnitsQuery,
  useGetTaxRatesQuery,
} from "../productsApi";
import ProductDialog from "../components/ProductDialog";
import ProductMasterDialog from "../components/ProductMasterDialog";
import ProductSpecDrawer from "../components/ProductSpecDrawer";
import "../products.css";

const EMPTY_PRODUCT = {
  productCode: "",
  productName: "",
  categoryId: "",
  subcategoryId: "",
  unitId: "",
  taxRateId: "",
  brand: "",
  modelNo: "",
  partNumber: "",
  hsnCode: "",
  purchasePrice: 0,
  sellingPrice: 0,
  minimumSellingPrice: 0,
  reorderLevel: 0,
  minimumStock: 0,
  maximumStock: "",
  description: "",
  active: true,
  isGlobal: false,
  specifications: {},
};

export default function ProductsPage() {
  const { user } = useAuth();
  const { activeCompany } = useActiveCompany();
  const isAdmin = Array.isArray(user?.roles)
    ? user.roles.some((r) => String(r?.code || r?.name || r).toUpperCase().includes("ADMIN"))
    : false;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Dialog & Drawer states
  const [productDraft, setProductDraft] = useState(null);
  const [masterOpen, setMasterOpen] = useState(false);
  const [activeSpecProduct, setActiveSpecProduct] = useState(null);

  // Master queries (Company-Scoped)
  const { data: categories = [], refetch: refetchCategories } = useGetCategoriesQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });
  const { data: units = [], refetch: refetchUnits } = useGetUnitsQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });
  const { data: taxRates = [], refetch: refetchTaxRates } = useGetTaxRatesQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });

  // Products query (Company-Scoped)
  const { data, isLoading, isFetching, error, refetch: refetchProducts } = useGetProductsQuery(
    {
      page: Math.max(page - 1, 0),
      size: pageSize,
      search: search.trim(),
      categoryId: selectedCategory,
      companyId: activeCompany?.id,
    },
    { skip: !activeCompany?.id }
  );

  const [createProduct, createState] = useCreateProductMutation();
  const [updateProduct, updateState] = useUpdateProductMutation();
  const [deleteProduct] = useDeleteProductMutation();

  const products = data?.records || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, totalCount);

  const renderPaginationButtons = () => {
    const pages = [];
    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);

    if (startPage > 1) {
      pages.push(1);
      if (startPage > 2) pages.push("...");
    }

    for (let pNum = startPage; pNum <= endPage; pNum++) {
      pages.push(pNum);
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }

    return pages.map((pNum, idx) =>
      pNum === "..." ? (
        <span key={`dots-${idx}`} style={{ padding: "0 4px", color: "#94a3b8", fontSize: "11px" }}>
          ...
        </span>
      ) : (
        <button
          key={pNum}
          type="button"
          className={`btn-pagination-page ${page === pNum ? "btn-pagination-page--active" : ""}`}
          onClick={() => setPage(pNum)}
        >
          {pNum}
        </button>
      )
    );
  };

  const handleSaveProduct = async (payload) => {
    try {
      if (productDraft?.id) {
        await updateProduct({ id: productDraft.id, ...payload }).unwrap();
      } else {
        await createProduct(payload).unwrap();
      }
      setProductDraft(null);
      refetchProducts();
    } catch {
      // Error handled via dialog props
    }
  };

  const handleDeleteProduct = async (product) => {
    if (window.confirm(`Deactivate product "${product.productName}" (${product.productCode})?`)) {
      try {
        await deleteProduct(product.id).unwrap();
        refetchProducts();
      } catch (err) {
        alert(err?.data?.message || "Failed to deactivate product");
      }
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="product-page">
      {/* Page Header */}
      <div className="product-page-heading">
        <div>
          <p className="access-kicker">Inventory &amp; Technical Catalog</p>
          <h1>Products &amp; Items</h1>
        </div>
        <div className="heading-actions">
          <Button variant="ghost" size="sm" onClick={() => setMasterOpen(true)}>
            ⚙ Manage Masters
          </Button>
          <Button size="sm" onClick={() => setProductDraft({ ...EMPTY_PRODUCT })}>
            + Add Product
          </Button>
        </div>
      </div>

      {/* Toolbar: Search, Filters & Counter */}
      <div className="product-toolbar">
        <div className="product-toolbar__left">
          <div className="product-search-box">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              className="product-search-input"
              placeholder="Search by code, name, brand, HSN, specs..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
              >
                ×
              </button>
            )}
          </div>

          <select
            className="product-select-filter"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="product-toolbar__right">
          <span className="product-count-badge">
            {totalCount} Product{totalCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {error && (
        <ErrorMessage style={{ marginBottom: "12px" }}>
          {error?.data?.message || error?.error || "Error loading products from server."}
        </ErrorMessage>
      )}

      {/* High-Density Products Table + Integrated Pagination */}
      <div className="product-table-card">
        <div className="product-table-wrapper">
          <table className="product-table">
          <thead>
            <tr>
              <th style={{ width: "44px", textAlign: "center" }}>Sr. No.</th>
              <th style={{ width: "118px" }}>Code</th>
              <th>Product Name &amp; Brand</th>
              <th>Category</th>
              <th>Unit</th>
              <th>GST</th>
              <th style={{ textAlign: "right" }}>Purchase (₹)</th>
              <th style={{ textAlign: "right" }}>Selling (₹)</th>
              <th>Key Specs</th>
              <th style={{ textAlign: "center" }}>Stock Lvl</th>
              <th>Scope</th>
              <th style={{ textAlign: "center" }}>Status</th>
              <th style={{ width: "120px", textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <Loader variant="rows" columns={13} rows={7} />
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={13} style={{ textAlign: "center", padding: "36px 0", color: "#64748b" }}>
                  No products found matching the criteria. Click <strong>+ Add Product</strong> to register an item.
                </td>
              </tr>
            ) : (
              products.map((p, idx) => {
                const specs = p.specifications || {};
                const elec = specs.electricalSpecifications;
                const phys = specs.physicalConstruction;
                const srNo = (page - 1) * pageSize + idx + 1;

                return (
                  <tr key={p.id}>
                    <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                      {srNo}
                    </td>
                    <td className="product-code-col">
                      <span
                        className="product-code-link"
                        title="Click to view technical specifications"
                        onClick={() => setActiveSpecProduct(p)}
                      >
                        {p.productCode}
                      </span>
                    </td>
                    <td className="product-name-col">
                      <div
                        className="product-name-clickable"
                        title={p.productName}
                        onClick={() => setActiveSpecProduct(p)}
                      >
                        <strong>{p.productName}</strong>
                        {p.brand && <small className="product-brand-tag">{p.brand}</small>}
                      </div>
                    </td>
                    <td>
                      <span>{p.categoryName || "—"}</span>
                      {p.subcategoryName && (
                        <small style={{ color: "#64748b", display: "block", fontSize: "10px" }}>
                          {p.subcategoryName}
                        </small>
                      )}
                    </td>
                    <td>{p.unitShortCode || p.unitName || "—"}</td>
                    <td>
                      {p.gstRate != null ? (
                        <span className="badge-gst">{p.gstRate}%</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="product-price-col">{formatCurrency(p.purchasePrice)}</td>
                    <td className="product-price-col product-price-selling">{formatCurrency(p.sellingPrice)}</td>
                    <td>
                      {elec ? (
                        <span className="spec-quick-badge">
                          {elec.ratedCurrent ? `${elec.ratedCurrent}${elec.ratedCurrentUnit || "A"}` : ""}
                          {elec.poleConfiguration ? ` • ${elec.poleConfiguration}` : ""}
                          {elec.utilizationCategory ? ` • ${elec.utilizationCategory}` : ""}
                        </span>
                      ) : phys?.contactMaterial ? (
                        <span className="spec-quick-badge">{phys.contactMaterial}</span>
                      ) : (
                        <span style={{ color: "#cbd5e1" }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "center", fontFamily: "monospace", fontSize: "11px" }}>
                      {p.reorderLevel ? (
                        <span title={`Reorder Level: ${p.reorderLevel} | Min: ${p.minimumStock}`}>
                          {p.reorderLevel}
                        </span>
                      ) : (
                        0
                      )}
                    </td>
                    <td>
                      <span className={`scope-badge ${p.isGlobal ? "scope-badge--global" : "scope-badge--company"}`}>
                        {p.isGlobal ? "Global" : p.companyName || "Company"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        className={`product-status-dot ${p.active ? "active" : "inactive"}`}
                        title={p.active ? "Active" : "Inactive"}
                      />
                      <span style={{ fontSize: "11px", color: p.active ? "#15803d" : "#64748b" }}>
                        {p.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="table-actions" style={{ justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="table-btn-spec"
                          title="View Specifications"
                          onClick={() => setActiveSpecProduct(p)}
                        >
                          ⚡ Specs
                        </button>
                        <button
                          type="button"
                          className="table-btn-icon"
                          title="Edit Product"
                          onClick={() => setProductDraft(p)}
                        >
                          ✏
                        </button>
                        <button
                          type="button"
                          className="table-btn-icon danger"
                          title="Deactivate Product"
                          onClick={() => handleDeleteProduct(p)}
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
            </tbody>
          </table>
        </div>

        {/* Integrated Pagination Footer */}
        <div className="product-pagination">
          <div className="pagination-left">
            <span className="pagination-entries-info">
              Showing <strong style={{ color: "#0f172a" }}>{startIndex}</strong> to{" "}
              <strong style={{ color: "#0f172a" }}>{endIndex}</strong> of{" "}
              <strong style={{ color: "#0f172a" }}>{totalCount}</strong> products
              {isFetching && <span style={{ marginLeft: "8px", fontStyle: "italic" }}>(refreshing...)</span>}
            </span>
            <div className="pagination-pagesize-wrap">
              <span className="pagesize-label">Rows per page:</span>
              <select
                className="pagination-pagesize-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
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
              disabled={page <= 1}
              onClick={() => setPage(1)}
              title="First Page"
            >
              «
            </button>
            <button
              type="button"
              className="btn-pagination-nav"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              title="Previous Page"
            >
              ‹
            </button>

            {renderPaginationButtons()}

            <button
              type="button"
              className="btn-pagination-nav"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              title="Next Page"
            >
              ›
            </button>
            <button
              type="button"
              className="btn-pagination-nav"
              disabled={page >= totalPages}
              onClick={() => setPage(totalPages)}
              title="Last Page"
            >
              »
            </button>
          </div>
        </div>
      </div>

      {/* Product Create/Edit Dialog */}
      {productDraft && (
        <ProductDialog
          draft={productDraft}
          onClose={() => setProductDraft(null)}
          onSave={handleSaveProduct}
          isLoading={createState.isLoading || updateState.isLoading}
          error={createState.error || updateState.error}
          isAdmin={isAdmin}
          activeCompany={activeCompany}
          categories={categories}
          units={units}
          taxRates={taxRates}
        />
      )}

      {/* Product Specifications Drawer */}
      {activeSpecProduct && (
        <ProductSpecDrawer
          product={activeSpecProduct}
          onClose={() => setActiveSpecProduct(null)}
          onEdit={(prod) => {
            setActiveSpecProduct(null);
            setProductDraft(prod);
          }}
        />
      )}

      {/* Master Data Management Dialog */}
      {masterOpen && (
        <ProductMasterDialog
          onClose={() => setMasterOpen(false)}
          isAdmin={isAdmin}
          activeCompany={activeCompany}
          categories={categories}
          units={units}
          taxRates={taxRates}
          refetchCategories={refetchCategories}
          refetchUnits={refetchUnits}
          refetchTaxRates={refetchTaxRates}
        />
      )}
    </div>
  );
}
