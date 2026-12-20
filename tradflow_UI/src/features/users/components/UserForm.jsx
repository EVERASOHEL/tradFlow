import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import { createUserSchema, updateUserSchema } from "../user.schemas";
import { useGetRolesQuery } from "../../access/accessApi";
import { useGetCompaniesQuery } from "../../companies/companiesApi";

function getRecords(data) {
  return Array.isArray(data) ? data : data?.records ?? data?.content ?? data?.data ?? [];
}

function resolveInitialRoleId(user) {
  const assigned = user?.roles ?? user?.role;
  const role = Array.isArray(assigned) ? assigned[0] : assigned;
  if (!role) return "";
  if (typeof role === "object") return String(role.id ?? "");
  return String(role);
}

const CREATE_DEFAULTS = {
  username: "",
  email: "",
  password: "",
  fullName: "",
  phone: "",
  active: true,
  roleId: "",
};

export default function UserForm({ user, onCancel, onSubmit, isLoading, error }) {
  const isEditing = Boolean(user);

  const { data: rolesData, isLoading: rolesLoading } = useGetRolesQuery();
  const roles = getRecords(rolesData).filter((r) => r.active !== false);

  const { data: companiesData, isLoading: companiesLoading } = useGetCompaniesQuery({ page: 0, size: 200, status: "active" });
  const companies = getRecords(companiesData).filter((c) => c.active !== false);

  const [selectedCompanyIds, setSelectedCompanyIds] = useState(() =>
    Array.isArray(user?.companies) ? user.companies.map((c) => c.id) : []
  );
  const [defaultCompanyId, setDefaultCompanyId] = useState(() => {
    const def = Array.isArray(user?.companies) ? user.companies.find((c) => c.isDefault) : null;
    return def?.id || user?.companies?.[0]?.id || "";
  });

  const editDefaults = {
    email:         user?.email         ?? "",
    fullName:      user?.fullName      ?? "",
    phone:         user?.phone         ?? "",
    active:        user?.active        ?? true,
    accountLocked: user?.accountLocked ?? false,
    roleId:        resolveInitialRoleId(user),
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEditing ? updateUserSchema : createUserSchema),
    defaultValues: isEditing ? editDefaults : CREATE_DEFAULTS,
  });

  useEffect(() => {
    reset(isEditing ? {
      email:         user?.email         ?? "",
      fullName:      user?.fullName      ?? "",
      phone:         user?.phone         ?? "",
      active:        user?.active        ?? true,
      accountLocked: user?.accountLocked ?? false,
      roleId:        resolveInitialRoleId(user),
    } : CREATE_DEFAULTS);

    const initialIds = Array.isArray(user?.companies) ? user.companies.map((c) => c.id) : [];
    setSelectedCompanyIds(initialIds);
    const def = Array.isArray(user?.companies) ? user.companies.find((c) => c.isDefault) : null;
    setDefaultCompanyId(def?.id || initialIds[0] || "");
  }, [isEditing, reset, user]);

  const toggleCompany = (id) => {
    setSelectedCompanyIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      if (!next.includes(defaultCompanyId)) {
        setDefaultCompanyId(next[0] || "");
      }
      return next;
    });
  };

  const submit = (values) =>
    onSubmit({
      ...(isEditing ? { id: user.id } : {}),
      ...values,
      companyIds: selectedCompanyIds,
      defaultCompanyId: selectedCompanyIds.includes(defaultCompanyId)
        ? defaultCompanyId
        : (selectedCompanyIds[0] || null),
    });

  return (
    <form className="user-modal-form" onSubmit={handleSubmit(submit)}>
      <div className="user-modal-head">
        <div>
          <p className="access-kicker">
            {isEditing ? "Account maintenance" : "New account"}
          </p>
          <h2>{isEditing ? "Edit user" : "Create user"}</h2>
        </div>
        <button className="access-close" type="button" onClick={onCancel} aria-label="Close dialog">
          ×
        </button>
      </div>

      <ErrorMessage>{error?.data?.message || error?.error || ""}</ErrorMessage>

      <div className="user-modal-grid">
        {!isEditing && (
          <div className="user-modal-field">
            <label htmlFor="username">Username *</label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="e.g. john"
              className={`user-modal-input ${errors.username ? "user-modal-input--error" : ""}`}
              {...register("username")}
            />
            {errors.username?.message && (
              <span className="user-modal-field-error">{errors.username.message}</span>
            )}
          </div>
        )}

        <div className="user-modal-field">
          <label htmlFor="email">Email *</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="user@example.com"
            className={`user-modal-input ${errors.email ? "user-modal-input--error" : ""}`}
            {...register("email")}
          />
          {errors.email?.message && (
            <span className="user-modal-field-error">{errors.email.message}</span>
          )}
        </div>

        {!isEditing && (
          <div className="user-modal-field">
            <label htmlFor="password">Password *</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Min. 8 characters"
              className={`user-modal-input ${errors.password ? "user-modal-input--error" : ""}`}
              {...register("password")}
            />
            {errors.password?.message && (
              <span className="user-modal-field-error">{errors.password.message}</span>
            )}
          </div>
        )}

        <div className="user-modal-field">
          <label htmlFor="fullName">Full name *</label>
          <input
            id="fullName"
            type="text"
            placeholder="First and last name"
            className={`user-modal-input ${errors.fullName ? "user-modal-input--error" : ""}`}
            {...register("fullName")}
          />
          {errors.fullName?.message && (
            <span className="user-modal-field-error">{errors.fullName.message}</span>
          )}
        </div>

        <div className="user-modal-field">
          <label htmlFor="phone">Phone</label>
          <input
            id="phone"
            type="tel"
            placeholder="+91-..."
            className={`user-modal-input ${errors.phone ? "user-modal-input--error" : ""}`}
            {...register("phone")}
          />
          {errors.phone?.message && (
            <span className="user-modal-field-error">{errors.phone.message}</span>
          )}
        </div>

        <div className="user-modal-field">
          <label htmlFor="roleId">Role (Permissions Profile) *</label>
          <select
            id="roleId"
            className={`user-modal-input user-modal-select ${errors.roleId ? "user-modal-input--error" : ""}`}
            disabled={rolesLoading}
            {...register("roleId")}
          >
            <option value="">
              {rolesLoading ? "Loading roles..." : "Select a role"}
            </option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
          {errors.roleId?.message && (
            <span className="user-modal-field-error">{errors.roleId.message}</span>
          )}
        </div>
      </div>

      {/* Multi-Company Assignment Section */}
      <div
        style={{
          marginTop: "12px",
          padding: "12px",
          borderRadius: "8px",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <strong style={{ fontSize: "0.78rem", color: "#0f172a" }}>
            🏢 Allowed Companies ({selectedCompanyIds.length} selected)
          </strong>
          {companies.length > 0 && (
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={() => {
                  const all = companies.map((c) => c.id);
                  setSelectedCompanyIds(all);
                  if (!defaultCompanyId) setDefaultCompanyId(all[0] || "");
                }}
                style={{ fontSize: "0.7rem", color: "#2563eb", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCompanyIds([]);
                  setDefaultCompanyId("");
                }}
                style={{ fontSize: "0.7rem", color: "#64748b", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {companiesLoading ? (
          <p style={{ margin: 0, fontSize: "0.76rem", color: "#64748b" }}>Loading companies...</p>
        ) : companies.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.76rem", color: "#b45309" }}>
            No companies created yet. Create a company under Settings → Companies first.
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: "6px", maxHeight: "145px", overflowY: "auto" }}>
            {companies.map((c) => {
              const checked = selectedCompanyIds.includes(c.id);
              const isDef = checked && defaultCompanyId === c.id;
              return (
                <div
                  key={c.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "6px",
                    padding: "6px 8px",
                    borderRadius: "6px",
                    border: checked ? "1px solid #93c5fd" : "1px solid #cbd5e1",
                    background: checked ? "#eff6ff" : "#ffffff",
                    fontSize: "0.75rem",
                  }}
                >
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", flex: 1, minWidth: 0 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCompany(c.id)}
                    />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: checked ? 600 : 400 }}>
                      <code>{c.companyCode}</code> {c.companyName}
                    </span>
                  </label>
                  {checked && (
                    <button
                      type="button"
                      onClick={() => setDefaultCompanyId(c.id)}
                      title="Set as user's default company"
                      style={{
                        border: "none",
                        borderRadius: "4px",
                        padding: "1px 5px",
                        fontSize: "0.65rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        background: isDef ? "#2563eb" : "#e2e8f0",
                        color: isDef ? "#ffffff" : "#475569",
                      }}
                    >
                      {isDef ? "Default" : "Set"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="user-modal-toggles">
        <label className="user-modal-checkbox">
          <input type="checkbox" {...register("active")} />
          <span>Active</span>
        </label>
        {isEditing && (
          <label className="user-modal-checkbox">
            <input type="checkbox" {...register("accountLocked")} />
            <span>Account locked</span>
          </label>
        )}
      </div>

      <div className="user-modal-actions">
        <Button size="sm" variant="secondary" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" type="submit" isLoading={isLoading}>
          {isEditing ? "Save changes" : "Create user"}
        </Button>
      </div>
    </form>
  );
}
