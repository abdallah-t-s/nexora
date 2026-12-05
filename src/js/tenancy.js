/* ============================================================================
   NEXORA tenancy + permissions seam
   ----------------------------------------------------------------------------
   Phase one runs single-user in one browser, but the data model already carries
   the fields a shared, multi-tenant deployment needs, and every permission
   question goes through this one object. Nothing in the views decides access on
   its own.

   Records carry:
     company_id   which tenant owns the row   (cmp_…)
     owner_id     which user created it       (usr_…)
     role_scope   the role that created it    (owner | admin | member | viewer)

   When the server arrives:
     - Tenancy.company / Tenancy.user are filled from the signed-in session.
     - Tenancy.can() asks the server (or reads the role from the token) instead
       of the local role table.
     - Store stamps the same fields on write, and the API filters by company_id.
   No module code changes: they already ask Tenancy.can(...) and never test roles
   themselves.
   ========================================================================== */
const Tenancy = {
  company: { id: "cmp_nexora_001", name: "NEXORA", nameEn: "NEXORA" },
  user: { id: "usr_owner_001", name: "المالك", nameEn: "Owner", role: "owner" },
  collections: ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios", "stories", "members"],

  roles: {
    owner: { ar: "مالك", en: "Owner", can: ["read", "write", "delete", "manage_users", "manage_settings", "export", "import", "reset"] },
    admin: { ar: "مدير", en: "Admin", can: ["read", "write", "delete", "manage_settings", "export", "import"] },
    member: { ar: "عضو", en: "Member", can: ["read", "write", "export"] },
    viewer: { ar: "مشاهد", en: "Viewer", can: ["read", "export"] }
  },

  role() { return (this.user && this.user.role) || "viewer"; },
  /* the role this browser acts as is a device setting kept out of the backup, so a restored file cannot lock anyone out */
  applyRole() { try { const r = localStorage.getItem("nexora.actAs"); if (r && this.roles[r]) this.user.role = r; } catch (e) {} },
  setRole(r) { if (!this.roles[r]) return false; this.user.role = r; try { localStorage.setItem("nexora.actAs", r); } catch (e) {} return true; },
  can(action, role) {
    const r = this.roles[role || this.role()];
    return !!r && r.can.indexOf(action) !== -1;
  },
  /* stamp a new record with the tenant, owner and the role that wrote it */
  stamp(rec) {
    if (!rec) return rec;
    if (!rec.company_id) rec.company_id = this.company.id;
    if (!rec.owner_id) rec.owner_id = this.user.id;
    if (!rec.role_scope) rec.role_scope = this.role();
    return rec;
  },
  /* one-time pass over a loaded dataset: older records get the fields too, so
     the model is uniform and a later server import does not need a special case */
  applyTo(db) {
    if (!db) return db;
    const self = this;
    this.collections.forEach((coll) => {
      const rows = db[coll];
      if (!Array.isArray(rows)) return;
      rows.forEach((row) => self.stamp(row));
    });
    if (db.company) {
      if (!db.company.id) db.company.id = this.company.id;
      if (!db.company.owner_id) db.company.owner_id = this.user.id;
    }
    return db;
  }
};
