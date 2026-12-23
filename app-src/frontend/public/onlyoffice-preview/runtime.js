const PARENT = "szzz-office-preview-parent";
const CHILD = "szzz-office-preview-child";
const DOC_TYPES = {
  docx: "word",
  doc: "word",
  odt: "word",
  rtf: "word",
  txt: "word",
  wps: "word",
  xlsx: "cell",
  xls: "cell",
  ods: "cell",
  csv: "cell",
  et: "cell",
  pptx: "slide",
  ppt: "slide",
  odp: "slide",
  dps: "slide",
};
const X2T_JS = "./wasm/x2t/x2t.js";
const X2T_WASM = "./wasm/x2t/x2t.wasm";
const DOCS_API = "./web-apps/apps/api/documents/api.js";
const HOST_ID = "editor-host";
const WORK_DIRS = ["/working", "/working/media", "/working/fonts", "/working/themes"];
const ROLE = new URLSearchParams(window.location.search).get("role") || "editor";

// This embedded viewer does not ship language hyphenation dictionaries.
// Some upstream SDK builds still call the optional WASM bridge after loading
// a dictionary. Keep read-only layout working without throwing; a complete
// DocumentServer runtime can replace these methods with the real engine.
window.AscFonts = window.AscFonts || {};
window.AscFonts.Hyphen_LoadDictionary ||= () => false;
window.AscFonts.Hyphen_CheckDictionary ||= () => false;
window.AscFonts.Hyphen_Word ||= () => [];
window.AscFonts.Hyphen_Destroy ||= () => {};
window.AscFonts.qmf ||= () => false;
window.AscFonts.pmf ||= () => false;
window.AscFonts.rmf ||= () => [];

let docsApiLoading = null;
let x2tLoading = null;
let x2tModule = null;
let editor = null;
let documentType = null;
let convertChain = Promise.resolve();
let openGeneration = 0;
let currentBinUrl = null;
let currentMediaUrls = [];

function post(payload) {
  window.parent?.postMessage({ source: CHILD, ...payload }, window.location.origin);
}

function setLoading(text) {
  const node = document.getElementById("loading");
  if (!node) return;
  node.textContent = text;
  node.classList.remove("hidden");
}

function setError(text) {
  const node = document.getElementById("error");
  const loading = document.getElementById("loading");
  if (loading) loading.classList.add("hidden");
  if (!node) return;
  node.textContent = text;
  node.classList.remove("hidden");
}

function hideCover() {
  document.getElementById("loading")?.classList.add("hidden");
  document.getElementById("error")?.classList.add("hidden");
}

function extOf(name) {
  return String(name || "").split(".").pop()?.toLowerCase() || "";
}

function typeOf(name) {
  const type = DOC_TYPES[extOf(name)];
  if (!type) throw new Error(`暂不支持预览：${name || "未知文件"}`);
  return type;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`无法加载 ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureDocsApi(requestId) {
  if (window.DocsAPI) return;
  if (!docsApiLoading) {
    post({ type: "progress", requestId, progress: 18, title: "加载 Office 界面" });
    docsApiLoading = loadScript(DOCS_API);
  }
  await docsApiLoading;
  if (!window.DocsAPI) throw new Error("OnlyOffice 界面未就绪，请先运行 scripts/fetch_office_preview.py");
}

function ensureWorkDirs(mod) {
  WORK_DIRS.forEach((dir) => {
    try {
      mod.FS.mkdir(dir);
    } catch {
      /* exists */
    }
  });
}

function clearWorking(mod) {
  const walk = (dir) => {
    let names = [];
    try {
      names = mod.FS.readdir(dir);
    } catch {
      return;
    }
    names
      .filter((name) => name !== "." && name !== "..")
      .forEach((name) => {
        const path = `${dir}/${name}`;
        try {
          walk(path);
          mod.FS.rmdir(path);
        } catch {
          try {
            mod.FS.unlink(path);
          } catch {
            /* ignore */
          }
        }
      });
  };
  walk("/working");
}

async function ensureX2t(requestId) {
  if (x2tModule) return x2tModule;
  if (!x2tLoading) {
    x2tLoading = (async () => {
      post({ type: "progress", requestId, progress: 28, title: "首次加载转换引擎（约 34MB，之后会复用）" });
      window.Module = window.Module || {};
      window.Module.locateFile = (path) => (String(path).endsWith(".wasm") ? X2T_WASM : path);
      await loadScript(X2T_JS);
      const mod = window.Module;
      if (!mod) throw new Error("x2t 转换引擎未就绪，请先运行 scripts/fetch_office_preview.py");
      if (mod.calledRun) {
        ensureWorkDirs(mod);
        x2tModule = mod;
        return mod;
      }
      await new Promise((resolve, reject) => {
        const prev = mod.onRuntimeInitialized;
        const timer = window.setTimeout(() => reject(new Error("Office 转换引擎启动超时")), 180000);
        mod.onRuntimeInitialized = () => {
          prev?.();
          window.clearTimeout(timer);
          ensureWorkDirs(mod);
          x2tModule = mod;
          resolve(mod);
        };
      });
      return x2tModule;
    })().catch((error) => {
      x2tLoading = null;
      throw error;
    });
  }
  return x2tLoading;
}

function safeName(name) {
  const parts = String(name || "file.bin").split(".");
  const ext = parts.pop() || "bin";
  const stem = parts.join(".").replace(/[^\w\u4e00-\u9fff.-]+/g, "_") || "file";
  return `${stem.slice(0, 80)}.${ext}`;
}

function convertParams(fromPath, toPath) {
  return `<?xml version="1.0" encoding="utf-8"?>
<TaskQueueDataConvert xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <m_sFileFrom>${fromPath}</m_sFileFrom>
  <m_sThemeDir>/working/themes</m_sThemeDir>
  <m_sFileTo>${toPath}</m_sFileTo>
  <m_bIsNoBase64>false</m_bIsNoBase64>
</TaskQueueDataConvert>`;
}

function collectMedia(mod) {
  const media = {};
  try {
    mod.FS.readdir("/working/media/")
      .filter((name) => name !== "." && name !== "..")
      .forEach((name) => {
        try {
          const bytes = mod.FS.readFile(`/working/media/${name}`, { encoding: "binary" });
          media[`media/${name}`] = new Uint8Array(bytes);
        } catch {
          /* ignore */
        }
      });
  } catch {
    /* no media */
  }
  return media;
}

async function convertDocument(file, requestId) {
  const run = convertChain.then(async () => {
    const mod = await ensureX2t(requestId);
    post({ type: "progress", requestId, progress: 56, title: "正在转换文档版式" });
    clearWorking(mod);
    ensureWorkDirs(mod);
    const name = safeName(file.name);
    const fromPath = `/working/${name}`;
    const toPath = `${fromPath}.bin`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    mod.FS.writeFile(fromPath, bytes);
    mod.FS.writeFile("/working/params.xml", convertParams(fromPath, toPath));
    const code = mod.ccall("main1", "number", ["string"], ["/working/params.xml"]);
    if (code !== 0) throw new Error(`Office 转换失败（${code}）`);
    return {
      fileName: name,
      bin: mod.FS.readFile(toPath),
      media: collectMedia(mod),
    };
  });
  convertChain = run.then(
    () => {},
    () => {}
  );
  return run;
}

function asUint8(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return new Uint8Array(value || []);
}

function destroyEditor() {
  if (editor && typeof editor.destroyEditor === "function") editor.destroyEditor();
  editor = null;
  if (currentBinUrl) URL.revokeObjectURL(currentBinUrl);
  currentBinUrl = null;
  currentMediaUrls.forEach(url => URL.revokeObjectURL(url));
  currentMediaUrls = [];
  const host = document.getElementById(HOST_ID);
  if (host) host.innerHTML = "";
}

async function handleConvert(payload, requestId) {
  try {
    if (!payload?.buffer) throw new Error("没有收到文件内容");
    const fileName = payload.fileName || "document.xlsx";
    const mimeType = payload.mimeType || "application/octet-stream";
    const file = new File([payload.buffer], fileName, { type: mimeType });
    post({ type: "progress", requestId, progress: 12, title: "正在启动浏览器 Office 引擎（与文档复杂度无关）" });
    const converted = await convertDocument(file, requestId);
    post({
      type: "converted",
      requestId,
      payload: {
        fileName: converted.fileName,
        bin: converted.bin,
        media: converted.media,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    post({ type: "error", requestId, message });
  }
}

async function openDocument(payload, requestId) {
  const generation = ++openGeneration;
  try {
    const fileName = payload?.fileName || "document.xlsx";
    setLoading("正在准备 Office 原件预览…");
    post({ type: "progress", requestId, progress: 12, title: "正在打开阅读界面" });
    await ensureDocsApi(requestId);
    documentType = typeOf(fileName);
    let converted = payload?.bin
      ? { fileName, bin: asUint8(payload.bin), media: payload.media || {} }
      : null;
    if (!converted) {
      if (!payload?.buffer) throw new Error("没有收到文件内容");
      const file = new File([payload.buffer], fileName, { type: payload.mimeType || "application/octet-stream" });
      converted = await convertDocument(file, requestId);
    }
    const binUrl = URL.createObjectURL(new Blob(["office-preview"], { type: "text/plain" }));
    if (generation !== openGeneration) { URL.revokeObjectURL(binUrl); return; }
    destroyEditor();
    currentBinUrl = binUrl;
    post({ type: "progress", requestId, progress: 84, title: "正在打开阅读界面" });
    let openedPosted = false;
    let commandsSent = false;
    const markOpened = () => {
      if (openedPosted || generation !== openGeneration) return;
      openedPosted = true;
      hideCover();
      post({ type: "opened", requestId });
    };
    const sendOpenCommands = () => {
      if (commandsSent || !editor || generation !== openGeneration) return;
      commandsSent = true;
      if (converted.media && Object.keys(converted.media).length) {
        const urls = Object.fromEntries(Object.entries(converted.media).map(([name, bytes]) => {
          const url = URL.createObjectURL(new Blob([asUint8(bytes)]));currentMediaUrls.push(url);return [name,url];
        }));
        editor.sendCommand({ command: "asc_setImageUrls", data: { urls } });
      }
      editor.sendCommand({ command: "asc_openDocument", data: { buf: converted.bin } });

    };
    editor = new window.DocsAPI.DocEditor(HOST_ID, {
      documentType,
      document: {
        title: fileName,
        url: binUrl,
        fileType: extOf(fileName),
        permissions: {
          edit: false,
          download: false,
          print: false,
          review: false,
          comment: false,
          chat: false,
          protect: false,
        },
      },
      editorConfig: {
        mode: "view",
        lang: "zh",
        user: { id: "viewer", name: "Guest" },
        customization: {
          help: false,
          about: false,
          hideRightMenu: true,
          compactHeader: true,
          feedback: false,
          integrationMode: "embed",
          toolbar: false,
          leftMenu: false,
          statusBar: true,
          zoom: documentType === "word" ? -2 : documentType === "slide" ? -1 : 100,
        },
      },
      events: {
        onAppReady: sendOpenCommands,
        onDocumentReady: markOpened,
        onError(event) {
          const message = event?.data?.errorDescription || "Office 原件预览失败";
          setError(message);
          post({ type: "error", requestId, message });
        },
      },
    });
    // Word 阅读器脚本很大；若 onAppReady 来得慢，仍把二进制推进去，避免父页一直停在 84%。
    window.setTimeout(sendOpenCommands, 12000);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setError(message);
    post({ type: "error", requestId, message });
  }
}

window.addEventListener("message", (event) => {
  const data = event.data;
  if (event.source !== window.parent || event.origin !== window.location.origin || !data || data.source !== PARENT) return;
  if (data.type === "ping") {
    post({ type: "ready" });
    return;
  }
  if (data.type === "warmup") {
    if (ROLE === "convert") ensureX2t("").catch(() => {});
    else ensureDocsApi("").catch(() => {});
    return;
  }
  if (data.type === "convert") {
    handleConvert(data.payload, data.requestId);
    return;
  }
  if (data.type !== "open") return;
  openDocument(data.payload, data.requestId);
});

if (ROLE === "convert") {
  document.getElementById("loading")?.classList.add("hidden");
  ensureX2t("").catch(() => {});
}

post({ type: "ready" });
