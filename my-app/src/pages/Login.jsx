import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/editor");
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(ellipse at top, #181c2e 0%, #090a10 70%)",
        padding: "1.5rem",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Background Decorative Glow */}
      <div
        style={{
          position: "absolute",
          top: "15%",
          left: "50%",
          transform: "translateX(-50%)",
          width: "500px",
          height: "300px",
          background: "radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%)",
          filter: "blur(60px)",
          pointerEvents: "none",
        }}
      />

      <div
        className="glass-strong hover-glow animate-fadeIn"
        style={{
          width: "100%",
          maxWidth: "420px",
          padding: "2.5rem 2rem",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-xl)",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* Brand Logo & Header */}
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              margin: "0 auto 1.25rem",
              borderRadius: "14px",
              background: "var(--gradient-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(99, 102, 241, 0.35)",
              color: "#ffffff",
              fontSize: "1.6rem",
              fontWeight: 800,
            }}
          >
            &lt;/&gt;
          </div>
          <h1
            className="gradient-text"
            style={{
              fontSize: "1.85rem",
              fontWeight: 800,
              marginBottom: "0.35rem",
              letterSpacing: "-0.02em",
            }}
          >
            Welcome Back
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Sign in to continue to your collaborative workspace
          </p>
        </div>

        {/* Error Notification */}
        {error && (
          <div
            className="animate-slideIn"
            style={{
              background: "rgba(244, 63, 94, 0.12)",
              color: "#fb7185",
              padding: "0.75rem 1rem",
              borderRadius: "var(--radius-md)",
              fontSize: "0.875rem",
              marginBottom: "1.5rem",
              border: "1px solid rgba(244, 63, 94, 0.3)",
              display: "flex",
              alignItems: "center",
              gap: "0.625rem",
            }}
          >
            <span style={{ fontSize: "1.1rem" }}>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div>
            <label
              style={{
                display: "block",
                marginBottom: "0.4rem",
                color: "var(--text-secondary)",
                fontSize: "0.875rem",
                fontWeight: 600,
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              autoFocus
              style={{
                width: "100%",
                padding: "0.75rem 1rem",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
              <label
                style={{
                  color: "var(--text-secondary)",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                }}
              >
                Password
              </label>
            </div>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                style={{
                  width: "100%",
                  padding: "0.75rem 2.75rem 0.75rem 1rem",
                  fontSize: "0.95rem",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: "absolute",
                  right: "0.75rem",
                  background: "transparent",
                  color: "var(--text-muted)",
                  padding: "0.25rem",
                  fontSize: "0.85rem",
                }}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "👁️" : "👁️‍🗨️"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="hover-lift"
            style={{
              width: "100%",
              padding: "0.85rem 1.25rem",
              background: loading ? "var(--bg-elevated)" : "var(--gradient-primary)",
              color: "#ffffff",
              borderRadius: "var(--radius-md)",
              fontSize: "0.95rem",
              fontWeight: 700,
              boxShadow: loading ? "none" : "0 4px 14px rgba(99, 102, 241, 0.35)",
              marginTop: "0.5rem",
            }}
          >
            {loading ? (
              <>
                <div className="spinner" />
                <span>Signing in...</span>
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        {/* Divider */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            margin: "1.75rem 0 1.25rem",
          }}
        >
          <div style={{ flex: 1, height: "1px", background: "var(--border-primary)" }} />
          <span style={{ color: "var(--text-dim)", fontSize: "0.8rem", fontWeight: 500 }}>
            OR
          </span>
          <div style={{ flex: 1, height: "1px", background: "var(--border-primary)" }} />
        </div>

        {/* Sign Up Link */}
        <div style={{ textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Don't have an account?{" "}
            <Link
              to="/signup"
              style={{
                color: "var(--accent-cyan)",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
