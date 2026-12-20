import { useMemo, useState, useEffect } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import {
  useCreateRoleMutation,
  useDeactivateRoleMutation,
  useGetPermissionsQuery,
  useGetRoleQuery,
  useGetRolesQuery,
  useSetRolePermissionsMutation,
  useUpdateRoleMutation,
} from "../accessApi";

function records(data) {
  return Array.isArray(data) ? data : data?.content ?? data?.data ?? [];
}

const EMPTY = { code: "", name: "", description: "", active: true };

const MODULE_LABELS = {
  DASHBOARD: "Dashboard Screen",
  PRODUCT: "Products Catalog",
  STOCK: "Stock & Inventory",
  PURCHASE: "Purchases",
  SALE: "Sales & Invoices",
  IMPORT: "Import Shipments",
  PARTY: "Parties & Ledgers",
  FINANCE: "Finance & Accounts",
  COMPANY: "Companies (Admin)",
  USER: "Users (Admin)",
  ROLE: "Roles (Admin)",
  PERMISSION: "Permissions (Admin)",
};

export default function RolesPage() {
  const { data, isLoading, error }    = useGetRolesQuery();
  const { data: permissionsData }     = useGetPermissionsQuery();
  const [createRole, createState]     = useCreateRoleMutation();
  const [updateRole, updateState]     = useUpdateRoleMutation();
  const [deactivateRole]              = useDeactivateRoleMutation();
  const [setRolePermissions, permSaveState] = useSetRolePermissionsMutation();
  const [draft, setDraft]             = useState(null);
  const [viewingRoleId, setViewingId] = useState(null);
  const [search, setSearch]           = useState("");

  const allRoles    = records(data);
  const permissions = records(permissionsData);

  const { data: roleDetail, isLoading: roleDetailLoading, error: roleDetailError } =
    useGetRoleQuery(viewingRoleId, { skip: !viewingRoleId });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return allRoles;
    return allRoles.filter((r) =>
      [r.name, r.code, r.description]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(term))
    );
  }, [allRoles, search]);

  const save = async (event) => {
    event.preventDefault();
    const values  = Object.fromEntries(new FormData(event.currentTarget));
    const payload = { ...values, active: values.active === "on" };
    try {
      if (draft.id) await updateRole({ id: draft.id, ...payload }).unwrap();
      else          await createRole(payload).unwrap();
      setDraft(null);
    } catch { /* errors shown in dialog */ }
  };

  return (
    <>
      <div className="access-page-heading">
        <div>
          <p className="access-kicker">Settings / Access groups</p>
          <h1>Roles &amp; Screen Permissions</h1>
          <p>Create roles and select exactly which screens and actions each user role can access.</p>
        </div>
        <Button size="sm" onClick={() => setDraft(EMPTY)}>
          + Create role
        </Button>
      </div>

      <div className="access-toolbar">
        <div style={{ position: "relative", flex: "1", maxWidth: "340px" }}>
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#94a3b8", pointerEvents: "none" }}
          >
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className="access-search"
            style={{ paddingLeft: 32, width: "100%" }}
            placeholder="Search roles by name, code, description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search roles"
          />
        </div>
        <span className="access-toolbar__meta">
          <strong>{filtered.length}</strong> of {allRoles.length} roles
        </span>
      </div>

      <section className="management-card">
        <ErrorMessage>{error?.data?.message || error?.error || ""}</ErrorMessage>

        {isLoading ? (
          <p className="access-empty">Loading roles…</p>
        ) : filtered.length === 0 ? (
          <p className="access-empty">
            {search ? "No roles match your search." : "No roles found."}
          </p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Role Name</th>
                  <th>Code</th>
                  <th>Description</th>
                  <th>Permissions</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((role, idx) => (
                  <tr key={role.id}>
                    <td style={{ color: "#94a3b8", fontSize: 11, width: 36 }}>{idx + 1}</td>
                    <td><strong>{role.name}</strong></td>
                    <td><code>{role.code}</code></td>
                    <td style={{ color: "#64748b", maxWidth: 260 }}>
                      {role.description || <span style={{ color: "#cbd5e1" }}>—</span>}
                    </td>
                    <td>
                      <button
                        className="permission-count-button"
                        onClick={() => setViewingId(role.id)}
                        title="Configure screen & action permissions"
                      >
                        {role.permissions?.length ?? 0} perms &nbsp;
                        <span aria-hidden="true">→</span>
                      </button>
                    </td>
                    <td>
                      <span className={role.active
                        ? "access-status access-status--active"
                        : "access-status access-status--inactive"}>
                        {role.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <button className="management-action" onClick={() => setViewingId(role.id)}>
                        Permissions
                      </button>
                      <button className="management-action" onClick={() => setDraft(role)}>
                        Edit
                      </button>
                      {role.code !== "ADMIN" && (
                        <button
                          className="management-action management-action--danger"
                          onClick={() => {
                            if (window.confirm(`Deactivate role "${role.name}"?`))
                              deactivateRole(role.id);
                          }}
                        >
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {draft && (
        <RoleDialog
          draft={draft}
          onClose={() => setDraft(null)}
          onSave={save}
          isLoading={createState.isLoading || updateState.isLoading}
        />
      )}

      {viewingRoleId && (
        <RolePermissionsDialog
          role={roleDetail}
          allPermissions={permissions}
          isLoading={roleDetailLoading}
          error={roleDetailError}
          isSaving={permSaveState.isLoading}
          saveError={permSaveState.error}
          onSavePermissions={async (permissionIds) => {
            await setRolePermissions({ id: viewingRoleId, permissionIds }).unwrap();
            setViewingId(null);
          }}
          onClose={() => setViewingId(null)}
        />
      )}
    </>
  );
}

function RoleDialog({ draft, onClose, onSave, isLoading }) {
  return (
    <div className="access-modal-backdrop">
      <form className="access-modal" onSubmit={onSave}>
        <div className="access-modal__head">
          <div>
            <p className="access-kicker">Access profile</p>
            <h2>{draft.id ? "Edit role" : "Create role"}</h2>
          </div>
          <button type="button" className="access-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <label>
          Role code *
          <input name="code" defaultValue={draft.code} required maxLength={100} placeholder="e.g. SALES_EXECUTIVE" />
        </label>
        <label>
          Role name *
          <input name="name" defaultValue={draft.name} required maxLength={150} placeholder="e.g. Sales Executive" />
        </label>
        <label>
          Description
          <textarea name="description" defaultValue={draft.description} rows={3} placeholder="Which screens and operations this role handles" />
        </label>
        <label className="access-checkbox">
          <input type="checkbox" name="active" defaultChecked={draft.active !== false} />
          Active
        </label>

        <div className="access-modal__actions">
          <Button size="sm" variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" isLoading={isLoading}>
            {draft.id ? "Save changes" : "Create role"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function RolePermissionsDialog({
  role,
  allPermissions,
  isLoading,
  error,
  isSaving,
  saveError,
  onSavePermissions,
  onClose,
}) {
  const [filterText, setFilterText] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  const byCode = useMemo(() => new Map(allPermissions.map((p) => [p.code, p])), [allPermissions]);

  useEffect(() => {
    if (!role) return;
    const assignedCodes = Array.isArray(role.permissions) ? role.permissions : [];
    const ids = assignedCodes
      .map((perm) => {
        const code = typeof perm === "string" ? perm : perm.code;
        return typeof perm === "object" && perm.id ? perm.id : byCode.get(code)?.id;
      })
      .filter(Boolean);
    setSelectedIds(ids);
  }, [role, byCode]);

  const groupedByModule = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    const groups = new Map();
    for (const p of allPermissions) {
      if (!p.active) continue;
      if (
        term &&
        ![p.name, p.code, p.module, MODULE_LABELS[p.module], p.description]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term))
      ) {
        continue;
      }
      const mod = p.module || "OTHER";
      if (!groups.has(mod)) groups.set(mod, []);
      groups.get(mod).push(p);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [allPermissions, filterText]);

  const togglePermission = (permId) => {
    setSelectedIds((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId]
    );
  };

  const toggleModuleAll = (perms) => {
    const ids = perms.map((p) => p.id);
    const allSelected = ids.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const isAdminRole = String(role?.code || "").toUpperCase() === "ADMIN";

  return (
    <div className="access-modal-backdrop">
      <section className="access-modal permission-detail-modal" style={{ maxWidth: "780px" }} aria-labelledby="rpd-title">
        <div className="access-modal__head">
          <div>
            <p className="access-kicker">Screen &amp; Action Access Matrix</p>
            <h2 id="rpd-title">{role?.name || "Role permissions"}</h2>
            <p style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
              Checked screens &amp; actions ({selectedIds.length} of {allPermissions.length} selected). Only checked screens appear in the sidebar for users with this role.
            </p>
          </div>
          <button type="button" className="access-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <ErrorMessage>{saveError?.data?.message || saveError?.error || ""}</ErrorMessage>

        {isLoading ? (
          <p className="access-empty">Loading permissions…</p>
        ) : error ? (
          <ErrorMessage>{error?.data?.message || error?.error || "Unable to load permissions."}</ErrorMessage>
        ) : (
          <>
            <div style={{ marginTop: 8, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <input
                className="access-search"
                style={{ flex: 1, minWidth: 220, maxWidth: 320, height: 32, fontSize: 12 }}
                placeholder="Search screens or permissions…"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
              {!isAdminRole && (
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="management-action"
                    onClick={() => setSelectedIds(allPermissions.filter((p) => p.code.endsWith("_VIEW")).map((p) => p.id))}
                  >
                    View-Only Screens
                  </button>
                  <button
                    type="button"
                    className="management-action"
                    onClick={() => setSelectedIds(allPermissions.map((p) => p.id))}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    className="management-action"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            <div className="permission-view-table-wrap" style={{ maxHeight: "52vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
              {groupedByModule.map(([mod, perms]) => {
                const allModChecked = perms.every((p) => selectedIds.includes(p.id));
                return (
                  <div
                    key={mod}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: "10px 12px",
                      background: "#f8fafc",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <strong style={{ fontSize: 12, color: "#0f172a" }}>
                        {MODULE_LABELS[mod] || mod}
                      </strong>
                      {!isAdminRole && (
                        <button
                          type="button"
                          onClick={() => toggleModuleAll(perms)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#2563eb",
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {allModChecked ? "Uncheck module" : "Select all in module"}
                        </button>
                      )}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 6 }}>
                      {perms.map((p) => {
                        const checked = selectedIds.includes(p.id);
                        const isScreenView = p.code.endsWith("_VIEW");
                        return (
                          <label
                            key={p.id}
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 7,
                              padding: "6px 8px",
                              borderRadius: 6,
                              background: checked ? "#ffffff" : "#f1f5f9",
                              border: checked ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                              cursor: isAdminRole ? "not-allowed" : "pointer",
                              fontSize: 11.5,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isAdminRole}
                              onChange={() => togglePermission(p.id)}
                              style={{ marginTop: 2 }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, color: "#0f172a", display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                                <span>{p.name}</span>
                                {isScreenView && (
                                  <span style={{ fontSize: 9, background: "#dcfce7", color: "#166534", padding: "1px 4px", borderRadius: 3, fontWeight: 700 }}>
                                    SCREEN
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 10, color: "#64748b" }}>{p.code}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="access-modal__actions">
          <Button size="sm" variant="secondary" type="button" onClick={onClose}>
            {isAdminRole ? "Close" : "Cancel"}
          </Button>
          {!isAdminRole && (
            <Button
              size="sm"
              type="button"
              isLoading={isSaving}
              onClick={() => onSavePermissions(selectedIds)}
            >
              Save Permissions
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
