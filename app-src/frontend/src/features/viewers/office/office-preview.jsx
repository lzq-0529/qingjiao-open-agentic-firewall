import React, { useEffect, useRef, useState } from "react";
import { officeCacheKey, syncOfficeCacheKey, boundedCache, withTimeout } from "./office-runtime.js";
import { RedactProgress } from "../../../shared/progress";
import { postJson } from "../../../app/api";
import { PdfPreviewFrame } from "../pdf/pdf-preview";
import { isPdfLink } from "../pdf/pdf-source";

const PARENT = "szzz-office-preview-parent";
const CHILD = "szzz-office-preview-child";
const OFFICE_BASE = `${import.meta.env.BASE_URL}onlyoffice-preview`;

const MIME = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  csv: "text/csv",
};

const WARMUP_ASSETS = [
  ["wasm/x2t/x2t.wasm", "fetch"],
  ["wasm/x2t/x2t.js", "script"],
];

const editorLock = { busy: false, waiters: [] };

function acquireEditor() {
  return new Promise((resolve) => {
    const take = () => {
      if (!editorLock.busy) {
        editorLock.busy = true;
        resolve();
        return;
      }
      editorLock.waiters.push(take);
    };
    take();
  });
}

function releaseEditor() {
  editorLock.busy = false;
  const next = editorLock.waiters.shift();
  if (next) next();
}

const convertCache = boundedCache(6);
const convertPending = new Map();
let convertFrame = null;
let convertReady = false;
let convertReadyWaiters = [];
let officeWarmupStarted = false;
// Set once the server answers 501: no LibreOffice there (desktop installs without it). Not 503,
// which gateways also send for transient failures.
let serverPdfUnavailable = false;
const serverPdfCache = boundedCache(12);
const resolvedPdfCache = boundedCache(12);

function getResolvedOfficePdf(fileName, bytes) {
  if (!bytes) return "";
  const syncKey = syncOfficeCacheKey(fileName, bytes);
  if (syncKey) {
    const byName = resolvedPdfCache.get(syncKey);
    if (byName) return byName;
  }
  const contentKey = syncOfficeCacheKey(mimeOf(fileName), bytes);
  return contentKey ? resolvedPdfCache.get(contentKey) || "" : "";
}

function serverPreviewPdf({ fileName, bytes }) {
  const syncKey = syncOfficeCacheKey(fileName, bytes);
  const contentKey = syncOfficeCacheKey(mimeOf(fileName), bytes);
  const resolved = getResolvedOfficePdf(fileName, bytes);
  if (resolved) return Promise.resolve(resolved);
  return Promise.all([
    officeCacheKey(fileName, bytes),
    officeCacheKey(mimeOf(fileName), bytes),
  ]).then(([key, mimeKey]) => {
    const cached = serverPdfCache.get(key) || serverPdfCache.get(mimeKey);
    if (cached) return cached;
    const job = withTimeout(
      postJson("/api/office-preview-pdf", { file_base64: bytes, file_name: fileName || "document.docx" }),
      100000,
      "Office 预览转换超时。",
    ).then((result) => {
      if (result?.pdf_base64) {
        if (syncKey) resolvedPdfCache.set(syncKey, result.pdf_base64);
        if (contentKey) resolvedPdfCache.set(contentKey, result.pdf_base64);
      }
      return result.pdf_base64;
    });
    serverPdfCache.set(key, job);
    serverPdfCache.set(mimeKey, job);
    job.catch((error) => {
      serverPdfCache.delete(key);
      serverPdfCache.delete(mimeKey);
      if (error?.status === 501) serverPdfUnavailable = true;
    });
    return job;
  });
}

// Converts files the user is likely to open next, so 原件预览 finds them ready.
export function prefetchOfficePreview(files) {
  for (const [fileName, bytes] of files) {
    if (!bytes) continue;
    if (isPdfLink(bytes)) {
      fetch(bytes, { credentials: "include" }).catch(() => {});
      continue;
    }
    if (serverPdfUnavailable) {
      convertOfficeFile({ fileName, mimeType: mimeOf(fileName), bytes }).catch(() => {});
    } else {
      serverPreviewPdf({ fileName, bytes }).catch(() => {});
    }
  }
}

function notifyConvertReady() {
  convertReady = true;
  convertReadyWaiters.splice(0).forEach((resolve) => resolve());
}

function waitConvertReady() {
  if (convertReady) return Promise.resolve();
  return new Promise((resolve) => convertReadyWaiters.push(resolve));
}

function onConvertMessage(event) {
  if (event.source !== convertFrame?.contentWindow) return;
  const data = event.data;
  if (!data || data.source !== CHILD || event.origin !== window.location.origin) return;
  if (data.type === "ready") {
    notifyConvertReady();
    convertFrame.contentWindow.postMessage({ source: PARENT, type: "warmup" }, window.location.origin);
    return;
  }
  const waiter = convertPending.get(data.requestId);
  if (!waiter) return;
  if (data.type === "progress") {
    waiter.onProgress?.(data);
    return;
  }
  convertPending.delete(data.requestId);
  if (data.type === "converted") waiter.resolve(data.payload);
  else waiter.reject(new Error(data.message || "Office 转换失败"));
}

function ensureConvertHost() {
  if (typeof document === "undefined" || convertFrame) return convertFrame;
  convertFrame = document.createElement("iframe");
  convertFrame.title = "office-convert";
  convertFrame.src = `${OFFICE_BASE}/index.html?role=convert`;
  convertFrame.setAttribute("aria-hidden", "true");
  convertFrame.style.cssText = "position:absolute;width:0;height:0;border:0;opacity:0;pointer-events:none";
  window.addEventListener("message", onConvertMessage);
  document.body.appendChild(convertFrame);
  return convertFrame;
}


async function convertOfficeFile({ fileName, mimeType, bytes, onProgress }) {
  const resolvedMime = mimeType || mimeOf(fileName);
  const [key, mimeKey] = await Promise.all([
    officeCacheKey(fileName, bytes),
    officeCacheKey(resolvedMime, bytes),
  ]);
  const cached = convertCache.get(key) || convertCache.get(mimeKey);
  if (cached) return cached;
  const job = (async () => {
    if (/\.xlsx$/i.test(fileName || "")) {
      const result = await withTimeout(postJson("/api/office-preview-xlsx", {file_base64:bytes}), 30000, "Excel 预览预处理超时。");
      bytes = result.file_base64;
    }
    ensureConvertHost();
    await withTimeout(waitConvertReady(), 15000, "Office 转换服务未响应，请重试或查看正文。");
    const requestId = `cvt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return withTimeout(new Promise((resolve, reject) => {
      convertPending.set(requestId, { resolve, reject, onProgress });
      convertFrame.contentWindow.postMessage(
        {
          source: PARENT,
          type: "convert",
          requestId,
          payload: {
            fileName: fileName || "document.docx",
            mimeType: resolvedMime,
            buffer: base64ToBuffer(bytes),
          },
        },
        window.location.origin
      );
    }), 90000, "Office 转换超时，请重试或查看正文。").finally(() => convertPending.delete(requestId));
  })();
  convertCache.set(key, job);
  convertCache.set(mimeKey, job);
  job.catch(() => {
    convertCache.delete(key);
    convertCache.delete(mimeKey);
  });
  return job;
}

export function warmupOfficePreview() {
  if (!serverPdfUnavailable || officeWarmupStarted || typeof document === "undefined") return;
  officeWarmupStarted = true;
  WARMUP_ASSETS.forEach(([path, as]) => {
    const href = `${OFFICE_BASE}/${path}`;
    if (document.querySelector(`link[data-office-warmup="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.as = as;
    link.href = href;
    link.setAttribute("data-office-warmup", href);
    document.head.appendChild(link);
  });
  ensureConvertHost();
}

export function OfficePreviewFrame({
  fileBase64,
  fileName,
  emptyText,
  fallback,
  items = [],
  itemLayout = {},
  selectedId,
  onSelect,
  mode = "source",
  peerText = "",
  excelView = null,
  onExcelZoom,
  onExcelFit,
  onPickText,
  pendingFieldPicks = [],
  pageCount = 0,
  lead = false,
  regions = [],
  regionEditing = false,
  selectedRegionId = "",
  onAddRegion,
  onSelectRegion,
  onUpdateRegion,
  onUpdateItemLayout,
  liveRedactionMode = "",
}) {
  const [state, setState] = useState(() => {
    if (!fileBase64) return { phase: "loading", pdf: "", fileName: fileName || "" };
    if (isPdfLink(fileBase64)) return { phase: "pdf", pdf: fileBase64, fileName: fileName || "" };
    if (serverPdfUnavailable) return { phase: "onlyoffice", pdf: "", fileName: fileName || "" };
    const cachedPdf = getResolvedOfficePdf(fileName, fileBase64);
    return cachedPdf ? { phase: "pdf", pdf: cachedPdf, fileName: fileName || "" } : { phase: "loading", pdf: "", fileName: fileName || "" };
  });
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!fileBase64) {
      setState({ phase: "loading", pdf: "", fileName: fileName || "" });
      return undefined;
    }
    if (isPdfLink(fileBase64)) {
      setState({ phase: "pdf", pdf: fileBase64, fileName: fileName || "" });
      return undefined;
    }
    if (serverPdfUnavailable) { setState({ phase: "onlyoffice", pdf: "", fileName: fileName || "" }); return undefined; }
    const cachedPdf = getResolvedOfficePdf(fileName, fileBase64);
    if (cachedPdf) {
      setState({ phase: "pdf", pdf: cachedPdf, fileName: fileName || "" });
      return undefined;
    }
    let cancelled = false;
    setState((current) =>
      current.phase === "pdf" && current.pdf && current.fileName === (fileName || "")
        ? current
        : { phase: "loading", pdf: "", fileName: fileName || "" }
    );
    serverPreviewPdf({ fileName, bytes: fileBase64 })
      .then((pdf) => { if (!cancelled) setState({ phase: "pdf", pdf, fileName: fileName || "" }); })
      .catch(() => { if (!cancelled) setState({ phase: "onlyoffice", pdf: "", fileName: fileName || "" }); });
    return () => { cancelled = true; };
  }, [fileBase64, fileName]);

  if (!fileBase64 || state.phase === "onlyoffice") {
    return <OnlyOfficeFrame fileBase64={fileBase64} fileName={fileName} emptyText={emptyText} fallback={fallback} />;
  }
  return <div className="office-preview-shell">
    {state.phase === "loading"
      ? <div className="xlsx-office-cover"><RedactProgress title="正在生成版式预览…" detail={fileName} percent={30} /></div>
      : (
        <PdfPreviewFrame
          source={state.pdf}
          items={items}
          itemLayout={itemLayout}
          selectedId={selectedId}
          onSelect={onSelect}
          mode={mode}
          peerText={peerText}
          zoom={excelView?.zoom ?? zoom}
          onZoomChange={onExcelZoom || setZoom}
          onFitZoom={onExcelFit || setZoom}
          scrollMetrics={excelView}
          onPickText={onPickText}
          pendingFieldPicks={pendingFieldPicks}
          pageCount={pageCount}
          lead={lead}
          regions={regions}
          regionEditing={regionEditing}
          selectedRegionId={selectedRegionId}
          onAddRegion={onAddRegion}
          onSelectRegion={onSelectRegion}
          onUpdateRegion={onUpdateRegion}
          onUpdateItemLayout={onUpdateItemLayout}
          regionMaskMode={mode === "redacted" ? (liveRedactionMode || "placeholder") : ""}
        />
      )}
  </div>;
}

function OnlyOfficeFrame({ fileBase64, fileName, emptyText, fallback }) {
  const frameRef = useRef(null);
  const [status, setStatus] = useState(fileBase64 ? "loading" : "empty");
  const [message, setMessage] = useState("");
  const [percent, setPercent] = useState(8);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!fileBase64) { setStatus("empty"); return; }
    let cancelled = false, started = false, held = false, readyTimer;
    const requestId = `office-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const drop = () => { if (held) { held = false; releaseEditor(); } };
    const fail = error => {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(readyTimer); drop();
      setStatus("error"); setMessage(error.message || String(error));
    };
    setStatus("loading"); setPercent(8); setMessage("正在加载 Office 版式…");
    const deadline = setTimeout(() => fail(new Error("Office 预览超时，可重试或查看正文。")), 120000);
    async function open() {
      if (started || cancelled) return;
      started = true;
      try {
        const converted = await convertOfficeFile({ fileName, bytes: fileBase64, mimeType: mimeOf(fileName),
          onProgress: data => { if (!cancelled) { setPercent(data.progress || 20); setMessage(data.title || "正在转换…"); } },
        });
        if (cancelled) return;
        await acquireEditor(); held = true;
        if (cancelled) { drop(); return; }
        setPercent(72); setMessage("正在打开阅读界面…");
        frameRef.current?.contentWindow?.postMessage({ source: PARENT, type: "open", requestId,
          payload: { fileName: converted.fileName || fileName, bin: converted.bin, media: converted.media },
        }, window.location.origin);
      } catch (error) { fail(error); }
    }
    function onMessage(event) {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== window.location.origin) return;
      const data = event.data;
      if (data?.source !== CHILD || cancelled) return;
      if (data.type === "ready") { clearTimeout(readyTimer); open(); return; }
      if (data.requestId !== requestId) return;
      if (data.type === "opened") { clearTimeout(deadline); drop(); setStatus("ready"); }
      if (data.type === "error") fail(new Error(data.message || "Office 预览失败"));
      if (data.type === "progress") { setPercent(data.progress || 72); setMessage(data.title || "正在打开…"); }
    }
    window.addEventListener("message", onMessage);
    frameRef.current?.contentWindow?.postMessage({source: PARENT, type: "ping"}, window.location.origin);
    readyTimer = setTimeout(() => fail(new Error("Office 界面未就绪，可重试或查看正文。")), 15000);
    return () => { cancelled = true; clearTimeout(deadline); clearTimeout(readyTimer); drop(); window.removeEventListener("message", onMessage); };
  }, [fileBase64, fileName, attempt]);

  return <div className="office-preview-shell">
    {status === "empty" && <div className="xlsx-office-cover">{emptyText || "暂无文件"}</div>}
    {status === "loading" && <div className="xlsx-office-cover"><RedactProgress title={message} detail={fileName} percent={percent} /></div>}
    {status === "error" && <div className="office-preview-fallback">
      <div className="office-preview-fallback-note">{message} <button onClick={() => setAttempt(n => n + 1)}>重试版式预览</button></div>
      {fallback || <div className="xlsx-office-error">暂时无法显示此文件。</div>}
    </div>}
    <iframe key={attempt} ref={frameRef} className={`office-preview-frame${status === "ready" ? "" : " is-booting"}`}
      style={status === "error" ? {display: "none"} : undefined}
      title="Office 文档预览" src={`${OFFICE_BASE}/index.html`} allow="cross-origin-isolated" />
  </div>;
}

export function ImagePreviewFrame({ fileBase64, fileName, emptyText }) {
  if (!fileBase64) return <div className="xlsx-office-cover">{emptyText || "暂无图片"}</div>;
  return (
    <div className="image-preview-shell">
      <img className="image-preview-page" src={`data:${mimeOf(fileName)};base64,${fileBase64}`} alt={fileName || "图片原件"} draggable={false} />
    </div>
  );
}

function mimeOf(name) {
  const ext = String(name || "").split(".").pop()?.toLowerCase() || "";
  if (MIME[ext]) return MIME[ext];
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].includes(ext)) {
    return ext === "jpg" ? "image/jpeg" : `image/${ext}`;
  }
  return "application/octet-stream";
}

function base64ToBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}
