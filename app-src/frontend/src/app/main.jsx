import React, { Component, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell, HomeRedirect, RequireAuth } from "./app-shell";
import { AuthProvider } from "./auth";
import { getJson } from "./api";
import { LoginPage } from "../pages/login";
import { RegisterPage } from "../pages/register";
import { installVisibility, trackPage } from "./visibility";
import { UiProvider } from "../shared/ui";
import "../styles.css";
import "../skin.css";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: "" };
  }

  static getDerivedStateFromError(error) {
    return { error: error?.message || String(error) };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="auth-page">
          <div className="auth-card" style={{ width: "min(420px, calc(100vw - 32px))", margin: "auto", padding: 28, borderRadius: 18, border: "1px solid var(--line)", background: "#fff" }}>
            <div className="auth-card-kicker">青椒智能脱敏</div>
            <h1>页面出错</h1>
            <p className="auth-error">{this.state.error}</p>
            <button type="button" className="primary-action auth-submit" onClick={() => window.location.assign("/login")}>
              回到登录
        </button>
      </div>
    </div>
  );
}
    return this.props.children;
  }
}

function App() {
  return (
    <ErrorBoundary>
      <UiProvider>
      <AuthProvider>
        <BrowserRouter>
          <VisibilityTracker />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/redact" replace />} />
              <Route path="redact" element={null} />
              <Route path="chat" element={null} />
              <Route path="settings" element={null} />
              <Route path="agentic" element={null} />
              <Route path="admin" element={null} />
              <Route path="ops" element={null} />
            </Route>
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </UiProvider>
    </ErrorBoundary>
  );
}

function VisibilityTracker() {
  const location = useLocation();
  useEffect(() => {
    getJson("/api/auth/config")
      .then((data) => installVisibility(data?.visibility))
      .catch(() => {});
  }, []);
  useEffect(() => {
    trackPage(location.pathname, location.search);
  }, [location.pathname, location.search]);
  return null;
}

createRoot(document.getElementById("root")).render(<App />);
