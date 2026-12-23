import React, { useEffect, useState } from "react";
import { Navigate, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LoginPage } from "../pages/login";
import { Globe, LogIn, LogOut, MessageCircle, UserPlus } from "lucide-react";
import { AccountGateProvider, useAccountGate } from "./account-gate";
import { SITE_LABEL, SITE_URL } from "./site";
import { BrandMark } from "../shared/brand-mark";
import { useAuth } from "./auth";
import { trialNotice } from "./guest-trial.js";
import { AdminPage, isSuperAdmin } from "../pages/admin";
import { ChatWorkspace } from "../pages/chat-workspace";
import { OpsAnalyticsPage } from "../pages/ops-analytics";
import { SettingsPage } from "../pages/personal-settings";
import { RedactWorkbench } from "../pages/redact-workbench";
import { OpenAgenticTab } from "../features/agentic/open-agentic-tab";
import { WorkbenchActivityProvider, useWorkbenchActivity } from "../features/workbench/workbench-activity";
import { QueueNavHint } from "../features/documents/file-queue";

export function AppShell() {
  return (
    <AccountGateProvider>
      <ShellFrame />
    </AccountGateProvider>
  );
}

function ShellFrame() {
  const { user, logout, isGuest, trial } = useAuth();
  const { openAccountDialog } = useAccountGate();
  const location = useLocation();
  const navigate = useNavigate();
  const isChat = location.pathname.startsWith("/chat");
  const isAdmin = location.pathname.startsWith("/admin");
  const isOps = location.pathname.startsWith("/ops");
  const isPersonalSettings = location.pathname.startsWith("/settings");
  const isAgentic = location.pathname.startsWith("/agentic");
  const isRedact = !isChat && !isAdmin && !isOps && !isPersonalSettings && !isAgentic;

  useEffect(() => {
    document.documentElement.dataset.theme = "work";
    const section = isAdmin
      ? "系统管理"
      : isOps
        ? "运营分析"
        : isPersonalSettings
          ? "设置"
          : isAgentic
            ? "Open Agentic"
            : isChat
              ? "智能问答"
              : "数据脱敏";
    document.title = `${section} · 青椒智能脱敏`;
  }, [isChat, isAdmin, isOps, isPersonalSettings, isAgentic]);

  if (location.pathname === "/") {
    return <Navigate to="/redact" replace />;
  }

  if ((isAdmin || isOps) && !isSuperAdmin(user)) {
    return <Navigate to="/redact" replace />;
  }

  return (
    <WorkbenchActivityProvider>
      <div className={`app-frame ${isChat ? "is-chat" : isAdmin || isOps ? "is-admin" : isPersonalSettings ? "is-settings" : "is-work"}${isGuest ? " has-guest-banner" : ""}`}>
        <header className="app-topbar">
          <div className="brand">
            <BrandMark size={32} />
            <div className="brand-copy">
              <strong>青椒智能脱敏</strong>
              <span>{isGuest ? "访客试用" : user?.display_name || user?.username}</span>
            </div>
          </div>
          <WorkspaceNav showAdmin={isSuperAdmin(user)} />
          <div className="app-user">
            <a className="logout-btn site-link" href={SITE_URL} target="_blank" rel="noopener" title={SITE_URL}>
              <Globe size={16} />
              <span>{SITE_LABEL}</span>
            </a>
            {isGuest ? (
              <>
                <button type="button" className="logout-btn" onClick={() => openAccountDialog("login")}>
                  <LogIn size={16} />
                  <span>登录</span>
                </button>
                <button type="button" className="logout-btn guest-register-btn" onClick={() => openAccountDialog("register")}>
                  <UserPlus size={16} />
                  <span>注册</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="logout-btn"
                onClick={async () => {
                  await logout();
                  navigate("/login", { replace: true });
                }}
              >
                <LogOut size={16} />
                <span>退出</span>
              </button>
            )}
          </div>
        </header>
        {isGuest && (
          <div className="guest-banner" role="status">
            <span>{trialNotice(trial)}</span>
            <button type="button" onClick={() => openAccountDialog("register")}>注册保存</button>
          </div>
        )}
        {/* A different account (guest signed in to an existing one) reloads its own files. */}
        <div className="workspace-stack" key={user?.id || "anonymous"}>
          <div className={`workspace-keep ${isRedact ? "is-active" : "is-idle"}`} aria-hidden={!isRedact}>
            <RedactWorkbench />
          </div>
          <div className={`workspace-keep ${isChat ? "is-active" : "is-idle"}`} aria-hidden={!isChat}>
            {isGuest ? <GuestChatGate onRegister={() => openAccountDialog("register")} /> : <ChatWorkspace />}
          </div>
          <div className={`workspace-keep ${isPersonalSettings ? "is-active" : "is-idle"}`} aria-hidden={!isPersonalSettings}>
            <SettingsPage />
          </div>
          <div className={`workspace-keep ${isAgentic ? "is-active" : "is-idle"}`} aria-hidden={!isAgentic}>
            <OpenAgenticTab />
          </div>
          {isAdmin && isSuperAdmin(user) ? (
            <div className="workspace-keep">
              <AdminPage />
            </div>
          ) : null}
          {isOps && isSuperAdmin(user) ? (
            <div className="workspace-keep">
              <OpsAnalyticsPage />
            </div>
          ) : null}
        </div>
      </div>
    </WorkbenchActivityProvider>
  );
}

function WorkspaceNav({ showAdmin }) {
  const { activity } = useWorkbenchActivity();
  return (
    <nav className="workspace-switch" aria-label="工作区">
      <NavLink to="/redact" className={({ isActive }) => (isActive ? "active" : "")}>
        数据脱敏
        <QueueNavHint {...activity} />
      </NavLink>
      <NavLink to="/chat" className={({ isActive }) => (isActive ? "active" : "")}>
        智能问答
      </NavLink>
      <NavLink to="/settings" className={({ isActive }) => (isActive ? "active" : "")}>
        设置
      </NavLink>
      <NavLink to="/agentic" className={({ isActive }) => (isActive ? "active" : "")}>
        Open Agentic
      </NavLink>
      {showAdmin && (
        <NavLink to="/ops" className={({ isActive }) => (isActive ? "active" : "")}>
          运营分析
        </NavLink>
      )}
      {showAdmin && (
        <NavLink to="/admin" className={({ isActive }) => (isActive ? "active" : "")}>
          系统管理
        </NavLink>
      )}
    </nav>
  );
}

function GuestChatGate({ onRegister }) {
  return (
    <div className="guest-chat-gate">
      <MessageCircle size={28} />
      <strong>注册后即可使用智能问答</strong>
      <p>问答会引用你的脱敏稿做摘要、改写和生成。试用期间处理的文件会一并保留到新账号。</p>
      <button type="button" className="primary-action" onClick={onRegister}>注册并继续</button>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { user, ready, trial, signedOut } = useAuth();
  if (!ready) return <div className="boot-screen">正在进入工作台…</div>;
  if (!user) return trial?.enabled && !signedOut ? <TrialStarter /> : <LoginPage />;
  return children;
}

// Reached when a visitor opens the workbench after signing out: start a fresh trial.
function TrialStarter() {
  const { startGuest } = useAuth();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    startGuest().catch(() => setFailed(true));
  }, [startGuest]);
  return failed ? <LoginPage /> : <div className="boot-screen">正在进入工作台…</div>;
}

export function HomeRedirect() {
  const { user, ready, trial } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!ready) return;
    navigate(user || trial?.enabled ? "/redact" : "/login", { replace: true });
  }, [ready, user, trial, navigate]);
  return <div className="boot-screen">正在进入工作台…</div>;
}
