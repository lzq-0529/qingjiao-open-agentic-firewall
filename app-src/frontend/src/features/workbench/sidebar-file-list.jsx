import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, FileText, FolderOpen, Plus, Search, X } from "lucide-react";
import { FileStatusBadge, fileQueueStatus } from "../documents/file-queue";
import { FileTypeIcon } from "../../shared/file-type-icon";
import "./sidebar-file-list.css";
import {
  DEFAULT_SIDEBAR_PAGE_SIZE,
  fileAddressHint,
  filterSidebarDocs,
  paginateSidebarDocs,
  groupSidebarEntries,
  sidebarFolder,
} from "./sidebar-file-list-model";

export { DEFAULT_SIDEBAR_PAGE_SIZE, fileAddressHint, filterSidebarDocs, paginateSidebarDocs };

export function PreviewSummary({ summary }) {
  return (
    <span className="preview-summary" title={summary.fullText}>
      {summary.compact}
    </span>
  );
}

export function SidebarFileList({
  title,
  emptyText,
  docs,
  activeId,
  onSelect,
  onRemove,
  recognizingIds,
  summary,
  parentNames,
  onAdd,
  addLabel,
  storageRoot = "",
  pageSize = DEFAULT_SIDEBAR_PAGE_SIZE,
  defaultCollapsed = false,
}) {
  const [collapsed, setCollapsed] = useState(Boolean(defaultCollapsed));
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [closedFolders, setClosedFolders] = useState({});
  const prevCountRef = useRef(docs.length);
  const prevActiveIdRef = useRef(activeId);

  const filteredEntries = useMemo(
    () => filterSidebarDocs(docs, searchQuery, parentNames),
    [docs, searchQuery, parentNames],
  );

  const { items: pagedEntries, page: safePage, totalPages } = useMemo(
    () => paginateSidebarDocs(filteredEntries, page, pageSize),
    [filteredEntries, page, pageSize],
  );
  const folderGroups = useMemo(() => groupSidebarEntries(pagedEntries), [pagedEntries]);

  useEffect(() => {
    const selected = docs.find((doc) => doc.id === activeId);
    if (selected) setClosedFolders((current) => ({ ...current, [sidebarFolder(selected).key]: false }));
  }, [activeId]);

  useEffect(() => {
    const activeChanged = prevActiveIdRef.current !== activeId;
    const countIncreased = docs.length > prevCountRef.current;
    prevActiveIdRef.current = activeId;
    prevCountRef.current = docs.length;

    if ((activeChanged || countIncreased) && !searchQuery.trim() && activeId) {
      const idx = docs.findIndex((item) => item?.id === activeId);
      if (idx >= 0) {
        const targetPage = Math.floor(idx / Math.max(1, pageSize)) + 1;
        setPage(targetPage);
      }
    }
  }, [activeId, docs, pageSize, searchQuery]);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const hasDocs = docs.length > 0;
  const isFiltering = Boolean(searchQuery.trim());

  return (
    <section className={`side-section file-summary${collapsed ? " is-collapsed" : ""}`}>
      <div className="section-kicker">
        <span className="section-kicker-title">
          <button
            type="button"
            className="section-collapse-toggle"
            aria-expanded={!collapsed}
            title={collapsed ? "展开文件列表" : "收起文件列表"}
            onClick={() => setCollapsed((prev) => !prev)}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            <span>{title}</span>
          </button>
          {onAdd && (
            <button type="button" className="section-add" title={addLabel || "添加文字"} onClick={onAdd}>
              <Plus size={13} />
            </button>
          )}
        </span>
        {summary ? (
          <small className="section-queue" onClick={() => setCollapsed((prev) => !prev)} style={{ cursor: "pointer" }}>
            {summary.uploading > 0 && <span>上传 {summary.uploading}</span>}
            {summary.recognizing > 0 && <span>{`脱敏 ${summary.recognizing}`}</span>}
            {summary.review > 0 && <span>有建议 {summary.review}</span>}
            {summary.done > 0 && <span>完成 {summary.done}</span>}
            {summary.pending > 0 && <span>待处理 {summary.pending}</span>}
            {!summary.uploading && !summary.recognizing && !summary.review && !summary.done && !summary.pending && <span>0</span>}
          </small>
        ) : (
          <small onClick={() => setCollapsed((prev) => !prev)} style={{ cursor: "pointer" }}>
            {docs.length}
          </small>
        )}
      </div>

      {!collapsed && (
        <>
          {hasDocs && (
            <div className="file-list-search">
              <Search size={13} className="file-list-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="file-list-search-input"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="搜索文件名…"
                aria-label="搜索文件名"
                spellCheck={false}
                autoComplete="off"
              />
              {isFiltering && (
                <button
                  type="button"
                  className="file-list-search-clear"
                  aria-label="清空搜索"
                  title="清空搜索"
                  onClick={() => {
                    setSearchQuery("");
                    setPage(1);
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {!hasDocs ? (
            <div className="file-chip muted">
              <FileText size={17} />
              <span>{emptyText}</span>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="file-chip muted file-search-empty">
              <span>未找到匹配的文件</span>
              <button
                type="button"
                className="file-search-reset"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
              >
                清空搜索
              </button>
            </div>
          ) : (
            <>
              <div className="file-list">
                {folderGroups.map((folder) => <div className="source-folder-group" key={folder.key}>
                  {(folder.key !== "other" || folderGroups.length > 1) && <button type="button" className="source-folder-toggle" title={folder.path || folder.label} aria-expanded={!closedFolders[folder.key]} onClick={() => setClosedFolders((current) => ({ ...current, [folder.key]: !current[folder.key] }))}>
                    {closedFolders[folder.key] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}<FolderOpen size={14} /><span>{folder.label}</span>
                  </button>}
                {!closedFolders[folder.key] && folder.items.map(({ doc, originalIndex }) => {
                  const status = fileQueueStatus(doc, recognizingIds);
                  const hint = fileAddressHint(doc, parentNames, storageRoot);
                  return (
                    <div
                      key={doc.id}
                      className={`${doc.id === activeId ? "file-item active" : "file-item"}${doc.uploading ? " is-busy" : ""}`}
                    >
                      <button
                        type="button"
                        className="file-item-main"
                        title={hint}
                        onClick={() => onSelect(doc.id)}
                        disabled={doc.uploading}
                      >
                        <em className="file-index">{originalIndex}</em>
                        <FileTypeIcon name={doc.name} type={doc.sourceFile?.type} size={16} />
                        <span className="file-item-name">{doc.name}</span>
                        <FileStatusBadge status={status} compact />
                      </button>
                      <button
                        type="button"
                        className="file-item-remove"
                        aria-label={`移出工作台 ${doc.name}`}
                        title="移出工作台，保留原文件"
                        onClick={(event) => onRemove(event, doc)}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  );
                })}</div>)}
              </div>

              <div className="file-pagination" role="navigation" aria-label="文件列表分页">
                <span className="file-pagination-info">
                  {isFiltering
                    ? `匹配 ${filteredEntries.length} / ${docs.length}`
                    : `共 ${docs.length} 份 · 第 ${safePage}/${totalPages} 页`}
                </span>
                <div className="file-pagination-controls">
                  <button
                    type="button"
                    className="file-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="上一页"
                    title="上一页"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <span className="file-page-num">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="file-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="下一页"
                    title="下一页"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
