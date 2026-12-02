import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "./api";

const emptyForm = {
  user_id: "",
  name: "",
  email: "",
  role_id: "",
  password: ""
};

function UserManagement({ token, currentUser }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [audit, setAudit] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [resetPasswords, setResetPasswords] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resettingUserId, setResettingUserId] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load user accounts.");
        }
        if (
          !Array.isArray(data.users) ||
          !Array.isArray(data.roles) ||
          !Array.isArray(data.audit)
        ) {
          throw new Error("The user management API returned invalid data.");
        }

        setUsers(data.users);
        setRoles(data.roles);
        setAudit(data.audit);
        setForm((current) => ({
          ...current,
          role_id: current.role_id || String(data.roles[0]?.role_id || "")
        }));
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          console.error("User management load error:", loadError);
          setError(loadError.message || "Unable to load user accounts.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [token, refreshKey]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return users;
    }

    return users.filter((user) =>
      [user.user_id, user.name, user.email, user.role_name]
        .some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [users, search]);

  async function handleCreateUser(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...form,
          user_id: Number(form.user_id),
          role_id: Number(form.role_id)
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create the user.");
      }

      setNotice(`User ${data.user.user_id} was created successfully.`);
      setForm({ ...emptyForm, role_id: String(roles[0]?.role_id || "") });
      setRefreshKey((key) => key + 1);
    } catch (submitError) {
      console.error("User creation error:", submitError);
      setError(submitError.message || "Unable to create the user.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateUserStatus(user, isActive) {
    setError("");
    setNotice("");
    setStatusUpdatingId(user.user_id);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/users/${user.user_id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ is_active: isActive })
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update account status.");
      }

      setNotice(
        `User ${user.user_id} was ${isActive ? "activated" : "deactivated"}.`
      );
      setRefreshKey((key) => key + 1);
    } catch (statusError) {
      console.error("User status update error:", statusError);
      setError(statusError.message || "Unable to update account status.");
    } finally {
      setStatusUpdatingId(null);
    }
  }

  async function resetPassword(user) {
    const nextPassword = resetPasswords[user.user_id] || "";
    setError("");
    setNotice("");
    setResettingUserId(user.user_id);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/admin/users/${user.user_id}/password-reset`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ password: nextPassword })
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to reset the user password.");
      }

      setResetPasswords((current) => ({
        ...current,
        [user.user_id]: ""
      }));
      setNotice(`Password reset for user ${user.user_id}.`);
      setRefreshKey((key) => key + 1);
    } catch (resetError) {
      console.error("User password reset error:", resetError);
      setError(resetError.message || "Unable to reset the user password.");
    } finally {
      setResettingUserId(null);
    }
  }

  return (
    <section className="user-management-module">
      <div className="user-management-heading">
        <div>
          <h2>User Management</h2>
          <p>
            Create accounts, assign roles, manage access and reset passwords.
          </p>
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh users"}
        </button>
      </div>

      {notice && <p className="report-success" role="status">{notice}</p>}
      {error && <p className="error-message report-error" role="alert">{error}</p>}

      <form className="failure-form user-create-form" onSubmit={handleCreateUser}>
        <h3>Create User</h3>
        <div className="failure-form-grid">
          <label>
            Employee ID
            <input
              type="number"
              min="1"
              step="1"
              required
              value={form.user_id}
              disabled={submitting}
              onChange={(event) =>
                setForm((current) => ({ ...current, user_id: event.target.value }))
              }
            />
          </label>
          <label>
            Name
            <input
              type="text"
              maxLength="100"
              required
              value={form.name}
              disabled={submitting}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </label>
          <label>
            Email
            <input
              type="email"
              maxLength="250"
              required
              value={form.email}
              disabled={submitting}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
            />
          </label>
          <label>
            Role
            <select
              required
              value={form.role_id}
              disabled={submitting || loading}
              onChange={(event) =>
                setForm((current) => ({ ...current, role_id: event.target.value }))
              }
            >
              <option value="">Select a role</option>
              {roles.map((role) => (
                <option key={role.role_id} value={role.role_id}>
                  {role.role_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Initial password
            <input
              type="password"
              minLength="12"
              maxLength="128"
              required
              value={form.password}
              autoComplete="new-password"
              disabled={submitting}
              onChange={(event) =>
                setForm((current) => ({ ...current, password: event.target.value }))
              }
            />
          </label>
        </div>
        <p className="user-management-help">
          Use at least 12 characters with uppercase and lowercase letters, a
          number, and a symbol. Passwords are stored as bcrypt hashes.
        </p>
        <div className="failure-form-actions">
          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create user"}
          </button>
        </div>
      </form>

      <section className="user-list-card">
        <div className="user-list-heading">
          <h3>Registered Users</h3>
          <label>
            Search employee ID, name, email or role
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users"
            />
          </label>
        </div>
        <div className="failure-table-wrapper">
          <table className="failure-cases-table user-management-table">
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Account</th>
                <th>Account actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="table-empty" colSpan="6">Loading users...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td className="table-empty" colSpan="6">No matching users.</td></tr>
              ) : filteredUsers.map((user) => {
                const isSelf = Number(user.user_id) === Number(currentUser.user_id);
                return (
                  <tr key={user.user_id}>
                    <td>{user.user_id}</td>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role_name}</td>
                    <td>{user.is_active ? "Active" : "Inactive"}</td>
                    <td>
                      <div className="user-row-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={isSelf || statusUpdatingId === user.user_id}
                          onClick={() => updateUserStatus(user, !user.is_active)}
                        >
                          {statusUpdatingId === user.user_id
                            ? "Saving..."
                            : user.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <div className="user-reset-control">
                          <input
                            type="password"
                            minLength="12"
                            maxLength="128"
                            autoComplete="new-password"
                            aria-label={`New password for user ${user.user_id}`}
                            placeholder="New password"
                            value={resetPasswords[user.user_id] || ""}
                            disabled={resettingUserId === user.user_id}
                            onChange={(event) =>
                              setResetPasswords((current) => ({
                                ...current,
                                [user.user_id]: event.target.value
                              }))
                            }
                          />
                          <button
                            className="qa-select-button"
                            type="button"
                            disabled={
                              resettingUserId === user.user_id ||
                              !resetPasswords[user.user_id]
                            }
                            onClick={() => resetPassword(user)}
                          >
                            {resettingUserId === user.user_id ? "Resetting..." : "Reset password"}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="user-list-card">
        <h3>Recent User-Management Audit</h3>
        {audit.length === 0 ? (
          <p className="user-management-help">No account-management actions recorded.</p>
        ) : (
          <div className="failure-table-wrapper">
            <table className="failure-cases-table">
              <thead>
                <tr><th>Action</th><th>Administrator ID</th><th>Employee ID</th><th>Date</th></tr>
              </thead>
              <tbody>
                {audit.map((entry) => (
                  <tr key={entry.audit_id}>
                    <td>{entry.action.replaceAll("_", " ")}</td>
                    <td>{entry.actor_user_id}</td>
                    <td>{entry.target_user_id}</td>
                    <td>{new Date(entry.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

export default UserManagement;
