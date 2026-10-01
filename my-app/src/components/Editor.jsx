import React, { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const socket = io(BACKEND_URL, { transports: ["websocket"] });

const CodeEditor = ({ roomId = "default-room", workspaceName = "Workspace" }) => {
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [output, setOutput] = useState("Run your code to see output here...");
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [runStatus, setRunStatus] = useState("idle"); // 'idle' | 'running' | 'success' | 'error'

  const { user } = useAuth();

  const usernameRef = useRef("");
  const editorRef = useRef(null);
  const decorationsRef = useRef({});
  const monacoRef = useRef(null);
  const isRemoteChange = useRef(false);
  const cursorTimers = useRef({});

  const templates = {
    python: `# Python 3
def greet(name):
    return f"Hello, {name}! Welcome to Code Studio."

print(greet("Developer"))
`,

    javascript: `// JavaScript (Node.js)
function solve() {
    const message = "Hello from Collaborative IDE!";
    console.log(message);
}

solve();
`,

    java: `// Java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World from Java!");
    }
}
`,

    c: `// C Language
#include <stdio.h>

int main() {
    printf("Hello from C!\\n");
    return 0;
}
`,

    cpp: `// C++ Language
#include <iostream>
using namespace std;

int main() {
    cout << "Hello from C++!" << endl;
    return 0;
}
`,
  };

  const languageLabels = {
    python: "🐍 Python 3.8",
    javascript: "⚡ JavaScript",
    java: "☕ Java",
    c: "🔷 C (GCC)",
    cpp: "🚀 C++ (GCC)",
  };

  useEffect(() => {
    if (user?.name) {
      usernameRef.current = user.name;
      socket.emit("join_user", user.name);
    }
  }, [user?.name]);

  useEffect(() => {
    if (!user?.id || !user?.name) return;

    socket.emit("join_user", user.name);
    socket.emit("join_room", roomId, user.id);

    socket.on("join_error", ({ error }) => {
      console.error("Join room error:", error);
    });

    socket.on("code_sync", (updatedCode) => {
      isRemoteChange.current = true;
      setCode(updatedCode);
    });

    socket.on("users_in_room", (usersObj) => {
      setUsers(Object.keys(usersObj));

      Object.entries(usersObj).forEach(([uname, data]) => {
        addCursorCSS(uname, data.color);
        if (!decorationsRef.current[uname]) {
          decorationsRef.current[uname] = { color: data.color, ids: [] };
        } else {
          decorationsRef.current[uname].color = data.color;
        }
      });
    });

    socket.on("user_joined", ({ user: uname, color: joinColor }) => {
      const color =
        joinColor ||
        decorationsRef.current[uname]?.color ||
        "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");

      setUsers((prev) => (prev.includes(uname) ? prev : [...prev, uname]));
      addCursorCSS(uname, color);
      if (!decorationsRef.current[uname]) {
        decorationsRef.current[uname] = { color, ids: [] };
      }
    });

    socket.on("user_left", ({ user: uname }) => {
      setUsers((prev) => prev.filter((u) => u !== uname));

      if (editorRef.current && decorationsRef.current[uname]?.ids) {
        editorRef.current.deltaDecorations(decorationsRef.current[uname].ids, []);
      }
      delete decorationsRef.current[uname];
    });

    socket.on("cursor_update", ({ user: uname, cursor }) => {
      if (!editorRef.current || !monacoRef.current) return;
      if (uname === usernameRef.current) return;

      const color =
        decorationsRef.current[uname]?.color ||
        "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");

      if (!decorationsRef.current[uname]) {
        decorationsRef.current[uname] = { color, ids: [] };
        addCursorCSS(uname, color);
      }

      clearTimeout(cursorTimers.current[uname]);
      cursorTimers.current[uname] = setTimeout(() => {
        applyDecoration(uname, cursor);
      }, 30);
    });

    return () => {
      socket.off("code_sync");
      socket.off("cursor_update");
      socket.off("user_joined");
      socket.off("user_left");
      socket.off("users_in_room");
      socket.off("join_error");
    };
  }, [roomId, user?.id]);

  useEffect(() => {
    setCode(templates[language]);
  }, [language]);

  const sanitizeForClass = (name) =>
    name.replace(/[^a-zA-Z0-9_-]/g, "_");

  const addCursorCSS = (username, color) => {
    const safeClass = sanitizeForClass(username);
    const styleId = `cursor-style-${safeClass}`;
    const existing = document.getElementById(styleId);
    if (existing) existing.remove();

    const style = document.createElement("style");
    style.id = styleId;
    style.innerHTML = `
      .cursor-${safeClass} {
        border-left: 2px solid ${color} !important;
        margin-left: -1px;
      }
      .cursor-line-${safeClass} {
        background: ${color}22 !important;
      }
      .label-${safeClass}::before {
        content: "${username.replace(/"/g, "'")}";
        display: inline-block;
        background: ${color};
        color: #fff;
        font-size: 9px;
        font-weight: 700;
        padding: 0px 4px;
        border-radius: 3px;
        white-space: nowrap;
        vertical-align: super;
        line-height: 1.4;
        margin-right: 2px;
        opacity: 0.95;
      }
    `;
    document.head.appendChild(style);
  };

  const applyDecoration = (username, cursor) => {
    if (!editorRef.current || !monacoRef.current) return;
    const safeClass = sanitizeForClass(username);
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor.getModel();
    if (!model) return;

    const maxLines = model.getLineCount();
    const line = Math.max(1, Math.min(cursor.position.lineNumber, maxLines));
    const column = Math.max(
      1,
      Math.min(cursor.position.column, model.getLineMaxColumn(line))
    );

    const range =
      cursor.selection &&
      (cursor.selection.startLineNumber !== cursor.selection.endLineNumber ||
        cursor.selection.startColumn !== cursor.selection.endColumn)
        ? new monaco.Range(
            Math.max(1, Math.min(cursor.selection.startLineNumber, maxLines)),
            Math.max(1, cursor.selection.startColumn),
            Math.max(1, Math.min(cursor.selection.endLineNumber, maxLines)),
            Math.max(1, cursor.selection.endColumn)
          )
        : new monaco.Range(line, column, line, column + 1);

    if (!decorationsRef.current[username]) {
      decorationsRef.current[username] = { ids: [] };
    }

    decorationsRef.current[username].ids = editor.deltaDecorations(
      decorationsRef.current[username].ids || [],
      [
        {
          range,
          options: {
            className: `cursor-${safeClass}`,
            inlineClassName: `cursor-line-${safeClass}`,
            beforeContentClassName: `label-${safeClass}`,
            hoverMessage: { value: `**${username}**` },
            zIndex: 100,
          },
        },
      ]
    );
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runCode();
    });

    editor.onDidChangeCursorPosition(() => {
      const position = editor.getPosition();
      const selection = editor.getSelection();

      socket.emit("cursor_change", {
        roomId,
        cursor: { position, selection },
      });
    });
  };

  const handleCodeChange = (value) => {
    if (!isRemoteChange.current) {
      setCode(value || "");
      socket.emit("code_change", { roomId, code: value || "" });
    } else {
      isRemoteChange.current = false;
    }
  };

  const judge0LangIds = {
    python: 71,     // Python 3.8
    javascript: 63, // Node.js 12
    java: 62,       // OpenJDK 13
    c: 50,          // GCC 9.2 C
    cpp: 54,        // GCC 9.2 C++
  };

  const runCode = async () => {
    if (loading) return;
    setLoading(true);
    setRunStatus("running");
    setOutput("⏳ Compiling and executing program in sandbox...");

    const languageId = judge0LangIds[language];
    if (!languageId) {
      setOutput(`⚠️ Unsupported language: ${language}`);
      setLoading(false);
      setRunStatus("error");
      return;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_code: code, language_id: languageId }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Server error ${response.status}: ${errText}`);
      }

      const data = await response.json();

      const result =
        data.stdout ||
        (data.stderr ? `[Runtime Error]:\n${data.stderr}` : null) ||
        (data.compile_output ? `[Compilation Error]:\n${data.compile_output}` : null) ||
        (data.status?.description ? `[Status]: ${data.status.description}` : null) ||
        "Program finished with no output.";

      setOutput(result);
      setRunStatus(data.stderr || data.compile_output ? "error" : "success");
    } catch (err) {
      console.error(err);
      setOutput(`[Execution Error]: ${err.message}`);
      setRunStatus("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-base)",
        overflow: "hidden",
      }}
    >
      {/* Editor Top Control Bar with Generous Spacing */}
      <div
        style={{
          padding: "0.85rem 1.5rem",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-primary)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          flexShrink: 0,
        }}
      >
        {/* Left: Language Selector & Live Collaborators */}
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            style={{
              padding: "0.5rem 0.95rem",
              background: "var(--bg-secondary)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-primary)",
              borderRadius: "var(--radius-md)",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: "pointer",
              minWidth: "160px",
            }}
          >
            {Object.keys(templates).map((lang) => (
              <option key={lang} value={lang}>
                {languageLabels[lang]}
              </option>
            ))}
          </select>

          {/* Collaborator Dots */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.35rem 0.75rem",
              background: "var(--bg-secondary)",
              borderRadius: "var(--radius-full)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <span style={{ fontSize: "0.775rem", color: "var(--text-muted)", fontWeight: 500 }}>
              Live:
            </span>
            <div style={{ display: "flex", gap: "0.35rem", alignItems: "center" }}>
              {users.map((uname, i) => (
                <span
                  key={i}
                  className="badge badge-cyan"
                  style={{
                    fontSize: "0.725rem",
                    padding: "0.15rem 0.5rem",
                  }}
                  title={uname}
                >
                  ● {uname}
                </span>
              ))}
              {users.length === 0 && (
                <span style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>Just you</span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Shortcut Hint & Run Code Button */}
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <span
            style={{
              fontSize: "0.775rem",
              color: "var(--text-dim)",
              display: "flex",
              alignItems: "center",
              gap: "0.3rem",
            }}
          >
            <kbd
              style={{
                background: "var(--bg-elevated)",
                padding: "0.2rem 0.45rem",
                borderRadius: "4px",
                border: "1px solid var(--border-subtle)",
                fontSize: "0.725rem",
                color: "var(--text-secondary)",
              }}
            >
              Ctrl + Enter
            </kbd>
            to run
          </span>

          <button
            onClick={runCode}
            disabled={loading}
            style={{
              background: loading ? "var(--bg-elevated)" : "var(--gradient-primary)",
              color: "#ffffff",
              padding: "0.55rem 1.35rem",
              borderRadius: "var(--radius-md)",
              fontSize: "0.9rem",
              fontWeight: 700,
              boxShadow: loading ? "none" : "0 4px 14px rgba(99, 102, 241, 0.35)",
              minWidth: "135px",
            }}
            className={loading ? "" : "hover-lift"}
          >
            {loading ? (
              <>
                <div className="spinner" />
                <span>Running...</span>
              </>
            ) : (
              <>
                <span>▶</span>
                <span>Run Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Monaco Code Editor Canvas (Spacious full area) */}
      <div
        style={{
          flex: 1,
          position: "relative",
          minHeight: "220px",
          overflow: "hidden",
        }}
      >
        <Editor
          height="100%"
          language={language === "c" || language === "cpp" ? "cpp" : language}
          theme="vs-dark"
          value={code}
          onMount={handleEditorMount}
          onChange={handleCodeChange}
          options={{
            fontSize: 14.5,
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            padding: { top: 16, bottom: 16 },
            lineNumbers: "on",
            renderLineHighlight: "all",
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            smoothScrolling: true,
            fontLigatures: true,
            automaticLayout: true,
            tabSize: 4,
            bracketPairColorization: { enabled: true },
          }}
        />
      </div>

      {/* Output / Console Panel */}
      <div
        style={{
          height: "175px",
          minHeight: "130px",
          maxHeight: "280px",
          borderTop: "1px solid var(--border-primary)",
          background: "var(--bg-primary)",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
        }}
      >
        {/* Output Header */}
        <div
          style={{
            padding: "0.45rem 1.25rem",
            background: "var(--bg-secondary)",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <span style={{ fontSize: "0.825rem", fontWeight: 700, color: "var(--text-secondary)", letterSpacing: "0.05em" }}>
              OUTPUT CONSOLE
            </span>
            {runStatus === "running" && (
              <span className="badge badge-amber" style={{ fontSize: "0.675rem", padding: "0.1rem 0.45rem" }}>
                Running...
              </span>
            )}
            {runStatus === "success" && (
              <span className="badge badge-emerald" style={{ fontSize: "0.675rem", padding: "0.1rem 0.45rem" }}>
                ✓ Success
              </span>
            )}
            {runStatus === "error" && (
              <span className="badge badge-amber" style={{ fontSize: "0.675rem", padding: "0.1rem 0.45rem", color: "#fb7185" }}>
                ⚠️ Error
              </span>
            )}
          </div>

          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              onClick={() => {
                navigator.clipboard.writeText(output);
              }}
              style={{
                padding: "0.25rem 0.55rem",
                background: "transparent",
                color: "var(--text-dim)",
                fontSize: "0.775rem",
                borderRadius: "var(--radius-xs)",
              }}
              title="Copy output to clipboard"
            >
              Copy
            </button>
            <button
              onClick={() => {
                setOutput("Console cleared.");
                setRunStatus("idle");
              }}
              style={{
                padding: "0.25rem 0.55rem",
                background: "transparent",
                color: "var(--text-dim)",
                fontSize: "0.775rem",
                borderRadius: "var(--radius-xs)",
              }}
              title="Clear console output"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Output Content */}
        <pre
          className="code-font"
          style={{
            flex: 1,
            padding: "0.85rem 1.25rem",
            color: runStatus === "error" ? "#fb7185" : "var(--text-primary)",
            background: "var(--bg-base)",
            overflowY: "auto",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            fontSize: "0.875rem",
            lineHeight: 1.55,
            margin: 0,
          }}
        >
          {output}
        </pre>
      </div>
    </div>
  );
};

export default CodeEditor;
