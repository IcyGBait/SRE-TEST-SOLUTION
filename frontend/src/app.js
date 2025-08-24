import React, { useState, useEffect } from "react";
import "./app.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3001";

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loginForm, setLoginForm] = useState({
    username: "",
    password: "",
  });
  const [registerForm, setRegisterForm] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [showRegister, setShowRegister] = useState(false);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/auth/verify`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        fetchUsers(token);
      } else {
        localStorage.removeItem("token");
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      localStorage.removeItem("token");
    }
    setLoading(false);
  };

  const fetchUsers = async (token = null) => {
    const authToken = token || localStorage.getItem("token");
    if (!authToken) return;

    try {
      const response = await fetch(`${API_BASE}/api/users/all`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginForm),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("token", data.token);
        setUser(data.user);
        setLoginForm({ username: "", password: "" });
        fetchUsers(data.token);
      } else {
        setError(data.error || "Login failed");
      }
    } catch (error) {
      setError("Network error. Please try again.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(registerForm),
      });

      const data = await response.json();

      if (response.ok) {
        setShowRegister(false);
        setRegisterForm({ username: "", email: "", password: "" });
        setError("Registration successful! Please login.");
      } else {
        setError(data.error || "Registration failed");
      }
    } catch (error) {
      setError("Network error. Please try again.");
    }
  };

  const handleLogout = async () => {
    const token = localStorage.getItem("token");

    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      console.error("Logout error:", error);
    }

    localStorage.removeItem("token");
    setUser(null);
    setUsers([]);
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="App">
      <header className="header">
        <h1>SRE Assignment - Authentication Demo</h1>
        {user && (
          <div className="user-info">
            Welcome, {user.username}!
            <button onClick={handleLogout} className="btn btn-secondary">
              Logout
            </button>
          </div>
        )}
      </header>

      <main className="container">
        {!user ? (
          <div className="auth-section">
            {!showRegister ? (
              <div className="login-form">
                <h2>Login</h2>
                {error && <div className="error">{error}</div>}
                <form onSubmit={handleLogin}>
                  <div className="form-group">
                    <label>Username or Email:</label>
                    <input
                      type="text"
                      value={loginForm.username}
                      onChange={(e) =>
                        setLoginForm({ ...loginForm, username: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Password:</label>
                    <input
                      type="password"
                      value={loginForm.password}
                      onChange={(e) =>
                        setLoginForm({ ...loginForm, password: e.target.value })
                      }
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Login
                  </button>
                </form>
                <p>
                  Don't have an account?
                  <button
                    onClick={() => setShowRegister(true)}
                    className="btn btn-link"
                  >
                    Register here
                  </button>
                </p>
                <div className="demo-credentials">
                  <h4>Demo Credentials:</h4>
                  <p>
                    <strong>Username:</strong> admin, <strong>Password:</strong>{" "}
                    admin123
                  </p>
                  <p>
                    <strong>Username:</strong> testuser,{" "}
                    <strong>Password:</strong> test123
                  </p>
                </div>
              </div>
            ) : (
              <div className="register-form">
                <h2>Register</h2>
                {error && <div className="error">{error}</div>}
                <form onSubmit={handleRegister}>
                  <div className="form-group">
                    <label>Username:</label>
                    <input
                      type="text"
                      value={registerForm.username}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          username: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Email:</label>
                    <input
                      type="email"
                      value={registerForm.email}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          email: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Password:</label>
                    <input
                      type="password"
                      value={registerForm.password}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          password: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Register
                  </button>
                </form>
                <p>
                  Already have an account?
                  <button
                    onClick={() => setShowRegister(false)}
                    className="btn btn-link"
                  >
                    Login here
                  </button>
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="dashboard">
            <h2>Dashboard</h2>
            <div className="user-profile">
              <h3>Your Profile</h3>
              <p>
                <strong>ID:</strong> {user.id}
              </p>
              <p>
                <strong>Username:</strong> {user.username}
              </p>
              <p>
                <strong>Email:</strong> {user.email}
              </p>
            </div>

            <div className="users-list">
              <h3>All Users ({users.length})</h3>
              {users.length > 0 ? (
                <div className="users-table">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Username</th>
                        <th>Email</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>{u.id}</td>
                          <td>{u.username}</td>
                          <td>{u.email}</td>
                          <td>{new Date(u.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No users found.</p>
              )}
            </div>

            <div className="api-info">
              <h3>API Testing</h3>
              <p>Your authentication token is being sent with each request.</p>
              <p>
                Check the browser console and backend logs to see the structured
                logging in action.
              </p>
              <button
                onClick={() => fetchUsers()}
                className="btn btn-secondary"
              >
                Refresh Users
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
