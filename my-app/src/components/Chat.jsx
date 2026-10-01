import React, { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const socket = io(BACKEND_URL);

export default function Chat({ roomId, workspaceName = "Workspace" }) {
  const [username, setUsername] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  const { user } = useAuth();
  const bottomRef = useRef();

  useEffect(() => {
    if (user?.name) {
      setUsername(user.name);
      socket.emit("join_user", user.name);
    }
  }, [user]);

  useEffect(() => {
    if (!roomId || !user?.id) return;

    socket.emit("join_room", roomId, user.id);
    setMessages([]);

    socket.on("chat_history", (msgs) => setMessages(msgs || []));
    socket.on("receive_message", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => {
      socket.off("chat_history");
      socket.off("receive_message");
    };
  }, [roomId, user?.id]);

  const send = (e) => {
    e?.preventDefault();
    if (input.trim()) {
      socket.emit("send_message", { roomId, text: input.trim() });
      setInput("");
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const getUserGradient = (uname = "User") => {
    const hash = uname.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const hue1 = hash % 360;
    const hue2 = (hash + 90) % 360;
    return `linear-gradient(135deg, hsl(${hue1}, 75%, 55%) 0%, hsl(${hue2}, 75%, 45%) 100%)`;
  };

  const getInitials = (uname = "U") => {
    return uname.slice(0, 2).toUpperCase();
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return "";
    try {
      const d = new Date(timestamp);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-primary)",
        color: "var(--text-primary)",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "1rem 1.15rem",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-secondary)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, letterSpacing: "-0.01em" }}>
              Team Chat
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "1px" }}>
              <div
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "var(--accent-emerald)",
                  boxShadow: "0 0 6px var(--accent-emerald)",
                }}
              />
              <span style={{ fontSize: "0.725rem", color: "var(--text-muted)" }}>
                Active in room
              </span>
            </div>
          </div>
        </div>

        <span
          className="badge badge-primary"
          style={{
            fontSize: "0.7rem",
            padding: "0.15rem 0.5rem",
            maxWidth: "120px",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={username}
        >
          {username}
        </span>
      </div>

      {/* Message Stream */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.875rem",
        }}
      >
        {messages.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "2.5rem 1rem",
              color: "var(--text-dim)",
              margin: "auto 0",
            }}
          >
            <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text-secondary)" }}>
              No messages yet
            </p>
            <p style={{ fontSize: "0.775rem", marginTop: "0.25rem" }}>
              Say hello to everyone in this room!
            </p>
          </div>
        ) : (
          messages.map((m, i) => {
            const isOwn = m.user === username;
            return (
              <div
                key={i}
                className="animate-slideIn"
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  flexDirection: isOwn ? "row-reverse" : "row",
                  alignItems: "flex-start",
                }}
              >
                {/* Avatar */}
                <div
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "50%",
                    background: getUserGradient(m.user),
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: "#ffffff",
                    flexShrink: 0,
                    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.3)",
                  }}
                  title={m.user}
                >
                  {getInitials(m.user)}
                </div>

                {/* Message Bubble */}
                <div
                  style={{
                    maxWidth: "76%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isOwn ? "flex-end" : "flex-start",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      marginBottom: "0.2rem",
                      fontSize: "0.7rem",
                      color: "var(--text-dim)",
                      padding: "0 0.25rem",
                    }}
                  >
                    <span style={{ fontWeight: 600, color: isOwn ? "var(--text-accent)" : "var(--text-muted)" }}>
                      {isOwn ? "You" : m.user}
                    </span>
                    {m.timestamp && (
                      <span>{formatTime(m.timestamp)}</span>
                    )}
                  </div>

                  <div
                    style={{
                      background: isOwn
                        ? "var(--gradient-primary)"
                        : "var(--bg-elevated)",
                      padding: "0.55rem 0.85rem",
                      borderRadius: isOwn
                        ? "14px 14px 2px 14px"
                        : "14px 14px 14px 2px",
                      boxShadow: isOwn
                        ? "0 3px 10px rgba(99, 102, 241, 0.3)"
                        : "var(--shadow-sm)",
                      border: isOwn ? "none" : "1px solid var(--border-subtle)",
                      wordBreak: "break-word",
                      overflowWrap: "break-word",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "0.85rem",
                        lineHeight: 1.45,
                        color: isOwn ? "#ffffff" : "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      {m.text}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={send}
        style={{
          padding: "0.85rem 1rem",
          borderTop: "1px solid var(--border-subtle)",
          background: "var(--bg-secondary)",
          display: "flex",
          gap: "0.45rem",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          style={{
            flex: 1,
            padding: "0.55rem 0.85rem",
            fontSize: "0.85rem",
            borderRadius: "var(--radius-full)",
            background: "var(--bg-input)",
          }}
        />

        <button
          type="submit"
          disabled={!input.trim()}
          style={{
            background: "var(--gradient-primary)",
            color: "#ffffff",
            padding: "0.55rem 0.95rem",
            borderRadius: "var(--radius-full)",
            fontWeight: 700,
            fontSize: "0.85rem",
            boxShadow: "0 2px 8px rgba(99, 102, 241, 0.3)",
          }}
          className="hover-lift"
        >
          <span>Send</span>
          <span>➤</span>
        </button>
      </form>
    </div>
  );
}
