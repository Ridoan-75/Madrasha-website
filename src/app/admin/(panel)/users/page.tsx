import { KeyRound, LogOut, Pencil, Plus, Trash2, Unlock } from "lucide-react";
import { ActionButton, ConfirmAction } from "@/components/admin/confirm-action";
import { CrudDialog, type FieldDef } from "@/components/admin/crud-dialog";
import { DataTable, StatusBadge } from "@/components/admin/data-table";
import { AdminPage, Panel } from "@/components/admin/page";
import { TabsNav } from "@/components/admin/tabs-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/i18n/format";
import { PERMISSIONS } from "@/lib/permissions";
import { createUser, deleteRole, deleteUser, resetUserPassword, revokeUserSessions, saveRole, unlockUser, updateUser } from "@/server/actions/admin/user-actions";
import { can, requirePagePermission } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Staff accounts" };

export default async function UsersAdmin(props: PageProps<"/admin/users">) {
  const user = await requirePagePermission(["users.manage", "roles.manage"]);
  const sp = await props.searchParams;
  const tabs = [...(can(user, "users.manage") ? [{ value: "accounts", label: "Accounts" }] : []), ...(can(user, "roles.manage") ? [{ value: "roles", label: "Roles & permissions" }] : [])];
  const tab = tabs.some((t) => t.value === sp.tab) ? String(sp.tab) : tabs[0].value;
  return (
    <AdminPage title="Staff accounts" description="Only authorised staff have accounts. There is no public sign-up; new accounts are created here by a Super Admin." crumbs={[{ label: "Staff accounts" }]}>
      <TabsNav tabs={tabs} current={tab} basePath="/admin/users" />
      {tab === "accounts" ? <Accounts currentUserId={user.id} /> : <Roles />}
    </AdminPage>
  );
}

async function Accounts({ currentUserId }: { currentUserId: string }) {
  const [users, roles] = await Promise.all([
    db.user.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "asc" }, include: { roles: { include: { role: true } }, _count: { select: { sessions: true } } } }),
    db.role.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }] }),
  ]);
  const roleOptions = roles.map((r) => ({ value: r.id, label: r.name, description: r.description }));
  const base: FieldDef[] = [
    { type: "text", name: "name", label: "Full name", required: true },
    { type: "text", name: "email", label: "Email (sign-in)", required: true, inputType: "email" },
    { type: "text", name: "phone", label: "Phone", inputType: "tel" },
    { type: "select", name: "status", label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "DISABLED", label: "Disabled — cannot sign in" }] },
    { type: "checkboxes", name: "roleIds", label: "Roles", options: roleOptions, hint: "Permissions are the combination of all selected roles." },
  ];
  const now = new Date();
  return (
    <Panel
      title={`Accounts (${users.length})`}
      actions={
        <CrudDialog
          title="Create staff account"
          description="Share the temporary password securely. The person must choose a new password at first sign-in."
          fields={[...base, { type: "text", name: "password", label: "Temporary password", required: true, inputType: "password", hint: "At least 12 characters, mixing letters with numbers or symbols." }, { type: "switch", name: "mustChangePassword", label: "Require password change at first sign-in" }]}
          action={createUser}
          defaults={{ name: "", email: "", phone: "", status: "ACTIVE", roleIds: [], password: "", mustChangePassword: true }}
          trigger={<Button size="sm"><Plus aria-hidden /> New account</Button>}
        />
      }
    >
      <DataTable
        caption="Staff accounts"
        rows={users}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", header: "Name", mobile: "primary", cell: (r) => <span><span className="font-medium">{r.name}</span>{r.id === currentUserId ? <Badge tone="brand" className="ms-2">You</Badge> : null}<span className="block text-xs text-sand-500">{r.email}</span></span> },
          { key: "roles", header: "Roles", cell: (r) => <span className="flex flex-wrap gap-1">{r.roles.map((x) => <Badge key={x.roleId} tone={x.role.key === "SUPER_ADMIN" ? "gold" : "neutral"}>{x.role.name}</Badge>)}</span> },
          { key: "status", header: "Status", cell: (r) => <span className="flex flex-wrap items-center gap-1"><StatusBadge status={r.status} />{r.lockedUntil && r.lockedUntil > now ? <Badge tone="danger">Locked</Badge> : null}{r.mustChangePassword ? <Badge tone="warning">Must change password</Badge> : null}</span> },
          { key: "login", header: "Last sign-in", cell: (r) => (r.lastLoginAt ? formatDateTime(r.lastLoginAt, "en", { month: "short", hour: "numeric", minute: "2-digit" }) : "Never") },
        ]}
        actions={(r) => (
          <>
            <CrudDialog title={`Edit ${r.name}`} fields={base} action={updateUser} defaults={{ id: r.id, name: r.name, email: r.email, phone: r.phone ?? "", status: r.status, roleIds: r.roles.map((x) => x.roleId) }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
            <CrudDialog title={`Reset password — ${r.name}`} description="All of their sessions are signed out; they must choose a new password at next sign-in." size="md" fields={[{ type: "text", name: "password", label: "New temporary password", required: true, inputType: "password" }]} action={resetUserPassword} defaults={{ id: r.id, password: "" }} submitLabel="Reset password" trigger={<Button size="sm" variant="ghost"><KeyRound aria-hidden /> Password</Button>} />
            {r.lockedUntil && r.lockedUntil > now ? <ActionButton action={unlockUser.bind(null, { id: r.id })} variant="ghost" successMessage="Account unlocked"><Unlock aria-hidden /> Unlock</ActionButton> : null}
            {r._count.sessions ? <ActionButton action={revokeUserSessions.bind(null, { id: r.id })} variant="ghost" successMessage="Signed out everywhere"><LogOut aria-hidden /> Sign out</ActionButton> : null}
            {r.id !== currentUserId ? <ConfirmAction action={deleteUser.bind(null, { id: r.id })} title={`Delete ${r.name}’s account?`} description="They will be signed out and can no longer sign in. Their past activity stays in the audit log." confirmLabel="Delete account" confirmWord="DELETE" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} /> : null}
          </>
        )}
      />
    </Panel>
  );
}

async function Roles() {
  const roles = await db.role.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }], include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } } });
  const options = Object.entries(PERMISSIONS).map(([key, p]) => ({ value: key, label: `${p.group}: ${key}`, description: p.description }));
  const fields: FieldDef[] = [
    { type: "text", name: "name", label: "Role name", required: true },
    { type: "text", name: "description", label: "Description" },
    { type: "checkboxes", name: "permissions", label: "Permissions", options },
  ];
  return (
    <Panel title="Roles" description="Authorization is enforced on the server for every page and action. The Super Admin role always has every permission." actions={<CrudDialog title="New role" size="xl" fields={fields} action={saveRole} defaults={{ name: "", description: "", permissions: ["dashboard.view"] }} trigger={<Button size="sm"><Plus aria-hidden /> New role</Button>} />}>
      <DataTable
        caption="Roles"
        rows={roles}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", header: "Role", mobile: "primary", cell: (r) => <span><span className="font-medium">{r.name}</span>{r.isSystem ? <Badge className="ms-2">System</Badge> : null}<span className="block text-xs text-sand-500">{r.description}</span></span> },
          { key: "perms", header: "Permissions", cell: (r) => (r.key === "SUPER_ADMIN" ? "All" : r.permissions.length) },
          { key: "users", header: "Accounts", cell: (r) => r._count.users },
        ]}
        actions={(r) =>
          r.key === "SUPER_ADMIN" ? null : (
            <>
              <CrudDialog title={`Edit role — ${r.name}`} size="xl" fields={fields} action={saveRole} defaults={{ id: r.id, name: r.name, description: r.description, permissions: r.permissions.map((p) => p.permission.key) }} trigger={<Button size="sm" variant="ghost"><Pencil aria-hidden /> Edit</Button>} />
              {!r.isSystem ? <ConfirmAction action={deleteRole.bind(null, { id: r.id })} title="Delete this role?" description="Only possible when no account uses it." confirmLabel="Delete" trigger={<Button size="sm" variant="ghost" className="text-danger-700"><Trash2 aria-hidden /></Button>} /> : null}
            </>
          )
        }
      />
    </Panel>
  );
}
