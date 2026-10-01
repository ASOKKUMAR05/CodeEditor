import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import WorkspaceManager from "./WorkspaceManager";
import CodeEditor from "./Editor";
import Chat from "./Chat";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export default function Layout() {
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMobileTab, setActiveMobileTab] = useState("editor"); // 'workspaces', 'editor', 'chat'

  const navigate = useNavigate();
  const { user, logout, getAuthHeaders } = useAuth();

  const fetchWorkspaces = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/workspaces`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();

      if (Array.isArray(data)) {
        setWorkspaces(data);
        if (data.length > 0) setActiveWorkspace(data[0]);
      }
    } catch (err) {
      console.error("Error fetching workspaces:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspaces();
    runMigration();
  }, []);

  const runMigration = async () => {
    try {
      await fetch(`${BACKEND_URL}/api/workspaces/migrate`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
    } catch (err) {
      // Silent fail - migration is best-effort
    }
  };

  const handleCreateWorkspace = async (name) => {
    const res = await fetch(`${BACKEND_URL}/api/workspaces`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({ name }),
    });

    if (!res.ok) throw new Error("Failed to create workspace");

    const newWorkspace = await res.json();
    setWorkspaces((prev) => [newWorkspace, ...prev]);
    setActiveWorkspace(newWorkspace);
  };

  const handleDeleteWorkspace = async (id) => {
    const res = await fetch(`${BACKEND_URL}/api/workspaces/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });

    if (!res.ok) throw new Error("Failed to delete workspace");

    setWorkspaces((prev) => prev.filter((ws) => ws._id !== id));

    if (activeWorkspace?._id === id) {
      const remaining = workspaces.filter((ws) => ws._id !== id);
      setActiveWorkspace(remaining[0] || null);
    }
  };

  const handleRenameWorkspace = async (id, name) => {
    const res = await fetch(`${BACKEND_URL}/api/workspaces/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });

    if (!res.ok) throw new Error("Failed to rename workspace");

    const updated = await res.json();

    setWorkspaces((prev) =>
      prev.map((ws) => (ws._id === id ? updated : ws))
    );

    if (activeWorkspace?._id === id) {
      setActiveWorkspace(updated);
    }
  };

  const handleJoinRoom = (workspace) => {
    setWorkspaces((prev) => {
      const exists = prev.some((ws) => ws._id === workspace._id);
      if (exists) return prev.map((ws) => (ws._id === workspace._id ? workspace : ws));
      return [workspace, ...prev];
    });
    setActiveWorkspace(workspace);
  };

  if (loading) {
    return (
      <div
        style={{
          width: "100vw",
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-base)",
          color: "var(--text-primary)",
          gap: "1.25rem",
        }}
      >
        <div className="spinner-lg" />
        <div style={{ fontSize: "1.05rem", fontWeight: 600, color: "var(--text-secondary)" }}>
          Loading your collaborative workspace...
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        background: "var(--bg-base)",
        color: "var(--text-primary)",
      }}
    >
      {/* Top Header Bar */}
      <header
        style={{
          height: "64px",
          minHeight: "64px",
          padding: "0 1.25rem",
          background: "var(--bg-primary)",
          borderBottom: "1px solid var(--border-primary)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "var(--shadow-sm)",
          zIndex: 30,
        }}
      >
        {/* Brand Logo & Title */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "var(--gradient-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "1.1rem",
              fontWeight: 800,
              boxShadow: "0 2px 10px rgba(99, 102, 241, 0.35)",
            }}
          >
            &lt;/&gt;
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <h1
                className="gradient-text"
                style={{
                  fontSize: "1.15rem",
                  fontWeight: 800,
                  letterSpacing: "-0.01em",
                }}
              >
                Code Editor
              </h1>
              <span className="badge badge-primary" style={{ fontSize: "0.65rem", padding: "0.1rem 0.45rem" }}>
                PRO
              </span>
            </div>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "-2px" }}>
              {activeWorkspace ? `Space: ${activeWorkspace.name}` : "Real-Time Collaborative Studio"}
            </p>
          </div>
        </div>

        {/* User Info & Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
          {/* User Profile Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.625rem",
              padding: "0.35rem 0.75rem",
              background: "var(--bg-secondary)",
              borderRadius: "var(--radius-full)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "50%",
                background: "var(--gradient-accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "0.8rem",
                fontWeight: 700,
                color: "white",
                boxShadow: "0 2px 6px rgba(236, 72, 153, 0.3)",
              }}
            >
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div style={{ display: "flex", flexDirection: "column", maxWidth: "140px" }}>
              <span
                style={{
                  fontSize: "0.825rem",
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user?.name || "User"}
              </span>
              <span
                style={{
                  fontSize: "0.7rem",
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user?.email || ""}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="hover-lift"
            style={{
              padding: "0.45rem 0.875rem",
              background: "rgba(244, 63, 94, 0.1)",
              color: "#fb7185",
              border: "1px solid rgba(244, 63, 94, 0.25)",
              borderRadius: "var(--radius-md)",
              fontWeight: 600,
              fontSize: "0.825rem",
              cursor: "pointer",
            }}
            title="Sign out of your account"
          >
            <span>⏻</span>
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Content */}
      <main className="layout-container">
        {/* Left Sidebar: Workspace Manager */}
        <aside
          className={`sidebar-left ${activeMobileTab !== "workspaces" ? "hide-on-mobile" : ""}`}
        >
          <WorkspaceManager
            workspaces={workspaces}
            active={activeWorkspace}
            onSelect={(ws) => {
              setActiveWorkspace(ws);
              if (window.innerWidth <= 840) setActiveMobileTab("editor");
            }}
            onCreate={handleCreateWorkspace}
            onDelete={handleDeleteWorkspace}
            onRename={handleRenameWorkspace}
            onJoinRoom={handleJoinRoom}
          />
        </aside>

        {/* Center: Monaco Code Editor */}
        <section
          className={`editor-area ${activeMobileTab !== "editor" ? "hide-on-mobile" : ""}`}
        >
          <CodeEditor
            roomId={activeWorkspace?.roomId || "default-room"}
            workspaceName={activeWorkspace?.name || "Workspace"}
          />
        </section>

        {/* Right Sidebar: Real-Time Team Chat */}
        <aside
          className={`sidebar-right ${activeMobileTab !== "chat" ? "hide-on-mobile" : ""}`}
        >
          <Chat
            roomId={activeWorkspace?.roomId || "default-room"}
            workspaceName={activeWorkspace?.name || "Workspace"}
          />
        </aside>
      </main>

      {/* Bottom Mobile Tab Bar */}
      <nav className="mobile-nav">
        <button
          className={`mobile-nav-btn ${activeMobileTab === "workspaces" ? "active" : ""}`}
          onClick={() => setActiveMobileTab("workspaces")}
        >
          <span style={{ fontSize: "1.1rem" }}>📁</span>
          <span>Spaces</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeMobileTab === "editor" ? "active" : ""}`}
          onClick={() => setActiveMobileTab("editor")}
        >
          <span style={{ fontSize: "1.1rem" }}>⚡</span>
          <span>Editor</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeMobileTab === "chat" ? "active" : ""}`}
          onClick={() => setActiveMobileTab("chat")}
        >
          <span style={{ fontSize: "1.1rem" }}>💬</span>
          <span>Chat</span>
        </button>
      </nav>
    </div>
  );
}
