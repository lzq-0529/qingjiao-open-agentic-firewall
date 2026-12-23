export const DEFAULT_SIDEBAR_PAGE_SIZE = 10;

export function fileAddressHint(doc, parentNames, storageRoot = "") {
  if (!doc) return "";
  const sf = doc.sourceFile || {};
  const fromParent = doc.parent_id && parentNames?.[doc.parent_id]
    ? ` · 来自 ${parentNames[doc.parent_id]}`
    : "";
  const titleLine = `${doc.name || sf.name || ""}${fromParent}`;
  const local = sf.localSource || {};
  const relative = String(local.relative_path || "").replace(/\\/g, "/");
  const originalName = relative.split("/").pop() || sf.name;
  const explicitPath = local.root_path && relative ? `${String(local.root_path).replace(/[/\\]+$/, "")}/${relative}` : local.directory && originalName ? `${String(local.directory).replace(/[/\\]+$/, "")}/${originalName}` : sf.localPath || "";
  if (explicitPath) {
    return `${titleLine}\n${explicitPath}`;
  }
  if (local.relative_path || sf.relativePath) return `${titleLine}\n${local.relative_path || sf.relativePath}`;
  return titleLine;
}

// Native roots are supplied by the picker broker. Browser imports only have a
// relative path; never present an app storage directory as the source location.
export function sidebarFolder(doc) {
  const sf = doc?.sourceFile || {};
  const local = sf.localSource || {};
  const relative = String(local.relative_path || sf.relativePath || "").replace(/\\/g, "/");
  const subdir = relative.includes("/") ? relative.slice(0, relative.lastIndexOf("/")) : "";
  const root = String(local.root_path || local.directory || "");
  const label = local.root_label || (root ? root.replace(/[/\\]+$/, "").split(/[/\\]/).pop() : "");
  if (root || label) return { key: `local:${root || label}:${subdir}`, label: [label, subdir].filter(Boolean).join(" / "), path: root, local: true };
  if (subdir) return { key: `relative:${subdir}`, label: subdir, path: "", local: false };
  return { key: "other", label: "其他文件", path: "", local: false };
}

export function groupSidebarEntries(entries) {
  const groups = new Map();
  for (const entry of entries || []) {
    const folder = sidebarFolder(entry.doc);
    if (!groups.has(folder.key)) groups.set(folder.key, { ...folder, items: [] });
    groups.get(folder.key).items.push(entry);
  }
  return [...groups.values()];
}

export function filterSidebarDocs(docs, query = "", parentNames = {}) {
  const list = Array.isArray(docs) ? docs : [];
  const entries = list.map((doc, index) => ({ doc, originalIndex: index + 1 }));
  const q = String(query || "").trim().toLowerCase();
  if (!q) return entries;
  return entries.filter(({ doc }) => {
    const sf = doc?.sourceFile || {};
    const parentName = doc?.parent_id && parentNames ? parentNames[doc.parent_id] || "" : "";
    const haystack = [
      doc?.name,
      sf.name,
      sf.redactedName,
      sf.restoredName,
      sf.localSource?.root_label,
      sf.localSource?.relative_path,
      sf.relativePath,
      parentName,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function paginateSidebarDocs(entries, page = 1, pageSize = DEFAULT_SIDEBAR_PAGE_SIZE) {
  const list = Array.isArray(entries) ? entries : [];
  const size = Math.max(1, Number(pageSize) || DEFAULT_SIDEBAR_PAGE_SIZE);
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * size;
  return {
    items: list.slice(start, start + size),
    page: safePage,
    pageSize: size,
    total,
    totalPages,
  };
}
