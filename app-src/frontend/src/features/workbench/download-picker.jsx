import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { Modal } from "../../shared/ui";
import { FileTypeIcon } from "../../shared/file-type-icon";
import { downloadPlan } from "./download-picker.js";

/**
 * List of redacted or restored documents with checkboxes. The open document starts checked;
 * one pick downloads that file, several are zipped.
 */
export function DownloadPickerDialog({ title, hint, rows, initialSelection, activeId, emptyText, onDownload, onClose, allowFileNameChoice = false, initialRedactNames = false, onPreviewNames = null }) {
  const [selected, setSelected] = useState(() => new Set(initialSelection));
  const [redactNames, setRedactNames] = useState(initialRedactNames);
  const [exportNames, setExportNames] = useState(null);
  const [resolvedNamesKey, setResolvedNamesKey] = useState("");
  const [namesBusy, setNamesBusy] = useState(false);
  const [namesError, setNamesError] = useState("");
  const [namesAttempt, setNamesAttempt] = useState(0);
  const [error, setError] = useState("");
  const confirmRef = useRef(null);
  const enabled = useMemo(() => rows.filter((row) => !row.disabled), [rows]);
  const allPicked = enabled.length > 0 && enabled.every((row) => selected.has(row.id));
  const count = enabled.filter((row) => selected.has(row.id)).length;
  const previewKey = enabled.filter((row) => selected.has(row.id)).map((row) => row.id).join(",");
  const namesRequestKey = `${previewKey}|${redactNames ? "1" : "0"}`;
  function invalidateNames() {
    if (!allowFileNameChoice) return;
    setExportNames(null); setResolvedNamesKey(""); setNamesBusy(true);
  }
  useEffect(() => {
    if (!allowFileNameChoice || !onPreviewNames || !previewKey) { setExportNames(null); setResolvedNamesKey(""); setNamesBusy(false); return undefined; }
    let stale = false;
    setNamesBusy(true); setNamesError(""); setExportNames(null); setResolvedNamesKey("");
    Promise.resolve().then(() => onPreviewNames(previewKey.split(","), redactNames)).then((names) => {
      if (!stale) { setExportNames(names); setResolvedNamesKey(namesRequestKey); }
    }).catch((err) => { if (!stale) setNamesError(err.message || "无法确认导出文件名，请重试"); })
      .finally(() => { if (!stale) setNamesBusy(false); });
    return () => { stale = true; };
  }, [allowFileNameChoice, onPreviewNames, previewKey, redactNames, namesAttempt]);

  function toggle(id) {
    setError("");
    invalidateNames();
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setError("");
    invalidateNames();
    setSelected(allPicked ? new Set() : new Set(enabled.map((row) => row.id)));
  }

  function confirm() {
    const plan = downloadPlan(rows, [...selected], activeId);
    if (plan.type === "error") {
      setError(plan.message);
      return;
    }
    if (allowFileNameChoice && (namesBusy || namesError || !exportNames || resolvedNamesKey !== namesRequestKey)) return;
    onDownload(allowFileNameChoice ? { ...plan, redactNames, exportNames } : plan);
  }

  return (
    <Modal label={title} width={520} onClose={onClose} initialFocus={confirmRef}>
      <div className="ui-dialog-body download-picker">
        <div className="ui-dialog-head">
          <span className="ui-dialog-icon" aria-hidden="true">
            <Download size={18} />
          </span>
          <div>
            <strong>{title}</strong>
            <p className="ui-dialog-message">{hint}</p>
          </div>
          <button type="button" className="ui-dialog-close" aria-label="关闭" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="download-picker-empty">{emptyText}</div>
        ) : (
          <>
            <label className="download-picker-all">
              <input type="checkbox" checked={allPicked} disabled={!enabled.length} onChange={toggleAll} />
              <span>全选可下载的稿件</span>
              <small>
                {`${enabled.length} / ${rows.length} 份可下载`}
              </small>
            </label>
            <ul className="download-picker-list">
              {rows.map((row) => (
                <li key={row.id} className={row.disabled ? "is-disabled" : selected.has(row.id) ? "is-picked" : ""}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!row.disabled && selected.has(row.id)}
                      disabled={row.disabled}
                      onChange={() => toggle(row.id)}
                    />
                    <FileTypeIcon name={row.name} type={row.type} size={16} />
                    <span className="download-picker-name" title={row.name}>
                      {row.name}
                      {row.from && <small>来自「{row.from}」</small>}
                    </span>
                    {row.id === activeId && <em className="download-picker-tag">当前</em>}
                    {row.disabled ? (
                      <em className="download-picker-reason">{row.reason}</em>
                    ) : row.reviewing ? (
                      <em className="download-picker-review">有建议</em>
                    ) : null}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}

        {allowFileNameChoice && rows.length > 0 && <section className="export-filename-options" aria-label="导出文件名">
          <label><input type="checkbox" checked={redactNames} onChange={(event) => { invalidateNames(); setRedactNames(event.target.checked); }} />同时脱敏文件名</label>
          <p>原文件名可能包含姓名、客户名等敏感信息。开启后使用匿名文件名；文档内容和还原能力不受影响。</p>
          {namesBusy && <p role="status">正在确认导出文件名…</p>}
          <div className="export-filename-preview-list">{exportNames?.items?.map((item) => <div className="export-filename-preview" key={item.document_id}><span>{rows.find((row) => row.id === item.document_id)?.name}</span><strong>{count > 1 ? item.redacted_member || item.redacted : item.redacted}</strong></div>)}</div>
          {enabled.some((row) => selected.has(row.id) && row.pendingSettings) && <p className="processing-warning">部分文件的设置尚未重新脱敏，将导出当前预览的结果。</p>}
          {namesError && <p className="download-picker-error" role="alert">{namesError} <button type="button" onClick={() => { invalidateNames(); setNamesAttempt((value) => value + 1); }}>重试</button></p>}
        </section>}

        {error && <p className="download-picker-error" role="alert">{error}</p>}

        <div className="ui-dialog-actions">
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button type="button" ref={confirmRef} className="ui-btn-primary" disabled={!count || (allowFileNameChoice && (namesBusy || Boolean(namesError) || !exportNames || resolvedNamesKey !== namesRequestKey))} onClick={confirm}>
            {count > 1 ? `打包下载 ${count} 份` : "下载"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
