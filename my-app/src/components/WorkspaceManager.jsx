import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export default function WorkspaceManager({
  workspaces = [],
  active,
  onSelect,
  onCreate,
  onDelete,
  onRename,
  onJoinRoom,
}) {
  const [newWorkspace, setNewWorkspace] = useState("");
  const [joinRoomId, setJoinRoomId] = useState("");
  const [activeTab, setActiveTab] = useState("create"); // 'create' | 'join'
  const [editingId, setEditingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [error, setError] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joinSuccess, setJoinSuccess] = useState("");
  const [copiedRoomId, setCopiedRoomId] = useState(null);

  const { user, getAuthHeaders } = useAuth();

  const handleCreate = async (e) => {
    e?.preventDefault();
    if (!newWorkspace.trim()) return;
    setLoading(true);
    setError("");

    try {
      await onCreate(newWorkspace.trim());
      setNewWorkspace("");
    } catch (err) {
      console.error("Error creating workspace:", err);
      setError("Failed to create workspace");
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async (ws) => {
    if (!renameValue.trim()) {
      alert("Workspace name cannot be empty");
      return;
    }

    try {
      await onRename(ws._id, renameValue.trim());
      setEditingId(null);
      setRenameValue("");
    } catch (err) {
      console.error("Rename failed:", err);
      alert("Failed to rename workspace");
    }
  };

  const handleDelete = async (ws, e) => {
    e?.stopPropagation();
    const isOwner = ws.ownerId === user?.id;

    const confirmMessage = isOwner
      ? `Delete workspace "${ws.name}"? This will permanently remove it for all collaborators.`
      : `Leave workspace "${ws.name}"? You can rejoin anytime using the room ID.`;

    if (!window.confirm(confirmMessage)) return;

    try {
      await onDelete(ws._id);
    } catch (err) {
      console.error(isOwner ? "Delete failed:" : "Leave failed:", err);
      alert(isOwner ? "Delete failed" : "Leave failed");
    }
  };

  const handleJoinRoom = async (e) => {
    e?.preventDefault();
    if (!joinRoomId.trim()) return;
    setJoinLoading(true);
    setJoinError("");
    setJoinSuccess("");

    try {
      const res = await fetch(`${BACKEND_URL}/api/workspaces/join`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ roomId: joinRoomId.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to join room");
      }

      setJoinSuccess(data.message || "Joined successfully!");
      setJoinRoomId("");

      if (onJoinRoom && data.workspace) {
        onJoinRoom(data.workspace);
      }
    } catch (err) {
      console.error("Error joining room:", err);
      setJoinError(err.message || "Failed to join room");
    } finally {
      setJoinLoading(false);
    }
  };

  const copyRoomId = (roomId) => {
    navigator.clipboard.writeText(roomId);
    setCopiedRoomId(roomId);
    setTimeout(() => setCopiedRoomId(null), 2000);
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        background: "var(--bg-primary)",
      }}
    >
      {/* Top Header & Mode Tabs */}
      <div
        style={{
          padding: "1.25rem 1.25rem 1rem",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-secondary)",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
        }}
      >
        {/* Header Title */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "1.2rem" }}>📁</span>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, letterSpacing: "-0.01em" }}>
              Workspaces
            </h2>
            <span className="badge badge-primary" style={{ fontSize: "0.725rem", padding: "0.15rem 0.5rem" }}>
              {workspaces.length}
            </span>
          </div>
        </div>

        {/* Tab Switcher: Create vs Join */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.35rem",
            background: "var(--bg-base)",
            padding: "0.3rem",
            borderRadius: "var(--radius-md)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab("create");
              setError("");
            }}
            style={{
              padding: "0.45rem 0.5rem",
              background: activeTab === "create" ? "var(--bg-elevated)" : "transparent",
              color: activeTab === "create" ? "var(--text-primary)" : "var(--text-dim)",
              border: activeTab === "create" ? "1px solid var(--border-accent)" : "1px solid transparent",
              borderRadius: "var(--radius-sm)",
              fontSize: "0.8rem",
              fontWeight: 600,
              boxShadow: activeTab === "create" ? "var(--shadow-sm)" : "none",
            }}
          >
            <span>➕ Create New</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("join");
              setJoinError("");
              setJoinSuccess("");
            }}
            style={{
              padding: "0.45rem 0.5rem",
              background: activeTab === "join" ? "var(--bg-elevated)" : "transparent",
              color: activeTab === "join" ? "var(--accent-cyan)" : "var(--text-dim)",
              border: activeTab === "join" ? "1px solid var(--border-accent)" : "1px solid transparent",
              borderRadius: "var(--radius-sm)",
              fontSize: "0.8rem",
              fontWeight: 600,
              boxShadow: activeTab === "join" ? "var(--shadow-sm)" : "none",
            }}
          >
            <span>🔗 Join by ID</span>
          </button>
        </div>

        {/* Tab 1: Create Workspace Card */}
        {activeTab === "create" && (
          <form
            onSubmit={handleCreate}
            className="animate-fadeIn"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.6rem",
              background: "var(--bg-elevated)",
              padding: "0.85rem",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-secondary)",
              }}
            >
              Workspace Name
            </label>
            <input
              type="text"
              placeholder="e.g. Web App Project..."
              value={newWorkspace}
              onChange={(e) => setNewWorkspace(e.target.value)}
              style={{
                width: "100%",
                padding: "0.55rem 0.85rem",
                fontSize: "0.875rem",
                borderRadius: "var(--radius-md)",
              }}
            />
            <button
              type="submit"
              disabled={loading || !newWorkspace.trim()}
              style={{
                width: "100%",
                background: "var(--gradient-primary)",
                color: "#ffffff",
                padding: "0.6rem 1rem",
                borderRadius: "var(--radius-md)",
                fontSize: "0.85rem",
                fontWeight: 700,
                boxShadow: "0 3px 10px rgba(99, 102, 241, 0.3)",
                marginTop: "0.2rem",
              }}
              className="hover-lift"
            >
              {loading ? (
                <>
                  <div className="spinner" />
                  <span>Creating Workspace...</span>
                </>
              ) : (
                "+ Create Workspace"
              )}
            </button>

            {error && (
              <div
                style={{
                  background: "rgba(244, 63, 94, 0.1)",
                  color: "#fb7185",
                  padding: "0.45rem 0.65rem",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.775rem",
                  marginTop: "0.25rem",
                  border: "1px solid rgba(244, 63, 94, 0.25)",
                }}
              >
                ⚠️ {error}
              </div>
            )}
          </form>
        )}

        {/* Tab 2: Join Room Card */}
        {activeTab === "join" && (
          <form
            onSubmit={handleJoinRoom}
            className="animate-fadeIn"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.6rem",
              background: "var(--bg-elevated)",
              padding: "0.85rem",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color: "var(--text-secondary)",
              }}
            >
              Enter Room ID
            </label>
            <input
              type="text"
              placeholder="Paste shared Room ID..."
              value={joinRoomId}
              onChange={(e) => setJoinRoomId(e.target.value)}
              style={{
                width: "100%",
                padding: "0.55rem 0.85rem",
                fontSize: "0.875rem",
                borderRadius: "var(--radius-md)",
              }}
            />
            <button
              type="submit"
              disabled={joinLoading || !joinRoomId.trim()}
              style={{
                width: "100%",
                background: "var(--gradient-emerald)",
                color: "#ffffff",
                padding: "0.6rem 1rem",
                borderRadius: "var(--radius-md)",
                fontSize: "0.85rem",
                fontWeight: 700,
                boxShadow: "0 3px 10px rgba(16, 185, 129, 0.25)",
                marginTop: "0.2rem",
              }}
              className="hover-lift"
            >
              {joinLoading ? (
                <>
                  <div className="spinner" />
                  <span>Joining Room...</span>
                </>
              ) : (
                "Join Workspace"
              )}
            </button>

            {joinError && (
              <div
                style={{
                  background: "rgba(244, 63, 94, 0.1)",
                  color: "#fb7185",
                  padding: "0.45rem 0.65rem",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.775rem",
                  marginTop: "0.25rem",
                  border: "1px solid rgba(244, 63, 94, 0.25)",
                }}
              >
                ⚠️ {joinError}
              </div>
            )}
            {joinSuccess && (
              <div
                style={{
                  background: "rgba(16, 185, 129, 0.12)",
                  color: "#34d399",
                  padding: "0.45rem 0.65rem",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.775rem",
                  marginTop: "0.25rem",
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                }}
              >
                ✅ {joinSuccess}
              </div>
            )}
          </form>
        )}
      </div>

      {/* Workspaces Scrollable List */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.85rem",
        }}
      >
        {/* Active Workspace Share Box */}
        {active && (
          <div
            className="animate-fadeIn"
            style={{
              padding: "1rem",
              background: "linear-gradient(135deg, rgba(99, 102, 241, 0.2) 0%, rgba(6, 182, 212, 0.14) 100%)",
              border: "1px solid rgba(99, 102, 241, 0.4)",
              borderRadius: "var(--radius-lg)",
              boxShadow: "0 4px 16px rgba(0, 0, 0, 0.25)",
              display: "flex",
              flexDirection: "column",
              gap: "0.6rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--accent-cyan)", letterSpacing: "0.06em" }}>
                ⚡ ACTIVE WORKSPACE
              </span>
              <span className="badge badge-emerald" style={{ fontSize: "0.675rem", padding: "0.1rem 0.4rem" }}>
                ● Online
              </span>
            </div>

            <div style={{ fontSize: "1rem", fontWeight: 700, color: "#ffffff" }}>
              {active.name}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "rgba(0, 0, 0, 0.4)",
                padding: "0.4rem 0.6rem",
                borderRadius: "var(--radius-md)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
              }}
            >
              <code
                style={{
                  flex: 1,
                  fontSize: "0.775rem",
                  color: "var(--text-secondary)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={active.roomId}
              >
                {active.roomId}
              </code>
              <button
                onClick={() => copyRoomId(active.roomId)}
                style={{
                  padding: "0.35rem 0.75rem",
                  background: copiedRoomId === active.roomId ? "rgba(16, 185, 129, 0.3)" : "rgba(255, 255, 255, 0.12)",
                  color: copiedRoomId === active.roomId ? "#34d399" : "#ffffff",
                  border: `1px solid ${copiedRoomId === active.roomId ? "rgba(16, 185, 129, 0.5)" : "rgba(255, 255, 255, 0.2)"}`,
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
                title="Copy Room ID to invite others"
              >
                {copiedRoomId === active.roomId ? "✓ Copied" : "Copy ID"}
              </button>
            </div>
          </div>
        )}

        {/* Section Heading */}
        <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.06em", marginTop: "0.25rem" }}>
          Your Workspaces ({workspaces.length})
        </div>

        {/* Workspace Cards */}
        {workspaces.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "2.5rem 1.25rem",
              color: "var(--text-muted)",
              background: "var(--bg-secondary)",
              borderRadius: "var(--radius-lg)",
              border: "1px dashed var(--border-primary)",
            }}
          >
            <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>✨</div>
            <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--text-primary)" }}>
              No workspaces yet
            </div>
            <div style={{ fontSize: "0.825rem", color: "var(--text-muted)", marginTop: "0.35rem" }}>
              Use the form above to create or join a space
            </div>
          </div>
        ) : (
          workspaces.map((ws) => {
            const isActive = active?._id === ws._id;
            const isOwner = ws.ownerId === user?.id;
            const isEditing = editingId === ws._id;

            return (
              <div
                key={ws._id}
                onClick={() => !isEditing && onSelect(ws)}
                className="hover-lift animate-slideIn"
                style={{
                  padding: "0.85rem 1rem",
                  background: isActive
                    ? "var(--bg-elevated)"
                    : "var(--bg-secondary)",
                  borderRadius: "var(--radius-md)",
                  border: `1px solid ${
                    isActive ? "var(--border-accent)" : "var(--border-subtle)"
                  }`,
                  boxShadow: isActive ? "var(--shadow-glow)" : "var(--shadow-sm)",
                  cursor: isEditing ? "default" : "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                  position: "relative",
                }}
              >
                {isEditing ? (
                  <div
                    style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(ws);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      autoFocus
                      style={{
                        flex: 1,
                        padding: "0.4rem 0.6rem",
                        fontSize: "0.85rem",
                      }}
                    />
                    <button
                      onClick={() => handleRename(ws)}
                      style={{
                        padding: "0.4rem 0.65rem",
                        background: "var(--accent-emerald)",
                        color: "#ffffff",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "0.825rem",
                      }}
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      style={{
                        padding: "0.4rem 0.65rem",
                        background: "var(--bg-tertiary)",
                        color: "var(--text-muted)",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "0.825rem",
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.6rem",
                    }}
                  >
                    {/* Left: Active Indicator + Name + Info */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          background: isActive ? "var(--accent-cyan)" : "rgba(255, 255, 255, 0.2)",
                          boxShadow: isActive ? "0 0 8px var(--accent-cyan)" : "none",
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontWeight: isActive ? 700 : 600,
                            fontSize: "0.9rem",
                            color: isActive ? "#ffffff" : "var(--text-secondary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {ws.name}
                        </div>
                        <div
                          style={{
                            fontSize: "0.725rem",
                            color: "var(--text-dim)",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.45rem",
                            marginTop: "2px",
                          }}
                        >
                          <span>{isOwner ? "Owner" : "Collaborator"}</span>
                          <span>•</span>
                          <span>{ws.members?.length || 1} member{(ws.members?.length || 1) !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div
                      style={{ display: "flex", alignItems: "center", gap: "0.3rem", flexShrink: 0 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          setEditingId(ws._id);
                          setRenameValue(ws.name);
                        }}
                        style={{
                          padding: "0.3rem 0.5rem",
                          background: "transparent",
                          color: "var(--text-dim)",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "0.8rem",
                        }}
                        title="Rename workspace"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={(e) => handleDelete(ws, e)}
                        style={{
                          padding: "0.3rem 0.5rem",
                          background: "transparent",
                          color: "#fb7185",
                          borderRadius: "var(--radius-sm)",
                          fontSize: "0.8rem",
                        }}
                        title={isOwner ? "Delete workspace" : "Leave workspace"}
                      >
                        {isOwner ? "🗑️" : "🚪"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
