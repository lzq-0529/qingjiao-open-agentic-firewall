import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftRight, Ban, EyeOff, ListMinus, ListPlus, ScanSearch, ShieldAlert, Type } from "lucide-react";
import { TypeMenu } from "./type-menu";
import { REGION_TYPE_OPTIONS } from "../workbench/workbench-config";

export { REGION_TYPE_OPTIONS };

// Floats under a text selection, a drawn region box, or a clicked highlight/region in the preview:
// pick a type and either mark the selection/region (all occurrences vs only here),
// or cancel an existing field/region (only here vs all occurrences).
export function SelectionToolbar({
  tool,
  typeOptions,
  onType,
  onMark,
  onMarkTableRanges,
  onRemoveTableRanges,
  onBlacklist,
  onWhitelist,
  onRemoveFromBlacklist,
  onRemoveFromWhitelist,
  onRemoveWhitelistAndMark,
  onCreateCustomType,
  onRemoveOne,
  onRemoveAll,
  onRegionLabel,
  onMarkRegion,
  onRecognizeRegionText,
  onClose,
}) {
  const ref = useRef(null);

  useEffect(() => {
    function targetEl(event) {
      const t = event?.target;
      if (!t) return null;
      return t instanceof Element ? t : t.parentElement || null;
    }
    function onPointerDown(event) {
      const el = targetEl(event);
      if (el && ref.current?.contains(el)) return;
      if (el?.closest?.("[data-entity-id], [data-region-id], .type-menu-list, .xlsx-col-head, .xlsx-row-head, .xlsx-cell-pickable")) return;
      onClose();
    }
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    function onScroll(event) {
      const el = targetEl(event);
      if (el && ref.current?.contains(el)) return;
      if (el?.closest?.(".result-panel, .sidebar, .type-menu-list")) return;
      onClose();
    }
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [onClose]);

  const left = Math.min(Math.max(tool.x, 260), window.innerWidth - 260);
  const top = Math.min(tool.y + 8, window.innerHeight - 56);
  const existing = tool.mode === "existing";
  const regionDraft = tool.mode === "region-draft";
  const regionExisting = tool.mode === "region-existing";
  const tableVectorMode = tool.mode === "table-vector";

  if (tableVectorMode) {
    const cellCount = tool.ranges?.length || 0;
    const allColCount = tool.allColumnRanges?.length || 0;
    const vLabel = tool.vectorLabel || "整列";
    return createPortal(
      <div
        ref={ref}
        className="selection-toolbar"
        style={{ left, top }}
        role="toolbar"
        aria-label="表格行列批量脱敏"
      >
        <TypeMenu
          value={tool.type}
          options={typeOptions}
          recommendedTypes={tool.recommendedTypes}
          onCreateCustomType={onCreateCustomType}
          onChange={onType}
        />
        {cellCount > 0 && (
          <button
            type="button"
            className="primary"
            onClick={() => onMarkTableRanges?.(tool.ranges, tool.type, vLabel)}
            title={`将${vLabel}的 ${cellCount} 个数据单元格批量脱敏`}
          >
            <EyeOff size={14} />
            {`脱敏${vLabel} (${cellCount} 格)`}
          </button>
        )}
        {allColCount > cellCount && (
          <button
            type="button"
            className="secondary"
            onClick={() => onMarkTableRanges?.(tool.allColumnRanges, tool.type, `${vLabel}（含表头）`)}
            title="连同首行表头一起脱敏"
          >
            {`含表头 (${allColCount} 格)`}
          </button>
        )}
        {tool.existingInVectorCount > 0 && onRemoveTableRanges && (
          <button
            type="button"
            className="danger"
            onClick={() => onRemoveTableRanges(tool.allColumnRanges || tool.ranges, vLabel)}
            title={`取消${vLabel}内已有的 ${tool.existingInVectorCount} 处脱敏`}
          >
            <Ban size={14} />
            {`取消${vLabel} (${tool.existingInVectorCount} 处)`}
          </button>
        )}
      </div>,
      document.body
    );
  }

  if (regionDraft || regionExisting) {
    const similarAddCount = Array.isArray(tool.similarAdditions) ? tool.similarAdditions.length : 0;
    const totalWithSimilar = (tool.count || 1) + similarAddCount;
    return createPortal(
      <div
        ref={ref}
        className="selection-toolbar"
        style={{ left, top }}
        role="toolbar"
        aria-label={regionExisting ? "管理已框选区域" : "标记框选区域"}
      >
        <TypeMenu
          value={tool.regionLabel || "Logo/图形"}
          options={REGION_TYPE_OPTIONS}
          recommendedTypes={[tool.regionLabel || "Logo/图形"]}
          onChange={(val) => onRegionLabel?.(val)}
          label="区域类型"
        />
        {regionDraft ? (
          <>
            <button
              type="button"
              className="primary"
              disabled={tool.ocrBusy}
              onClick={() => onMarkRegion?.(true)}
              title={
                tool.matchingBusy
                  ? "正在全篇匹配相似区域，点击将在匹配完成后自动脱敏全部相似区域（N）"
                  : tool.count > 1
                    ? `已自动识别本文件全部 ${tool.count} 处相似区域，点击全部脱敏（N）`
                    : "标记（N）"
              }
            >
              <EyeOff size={14} />
              {tool.matchingBusy
                ? "正在匹配相似区域…"
                : tool.count > 1
                  ? `脱敏全部 ${tool.count} 处`
                  : "脱敏"}
            </button>
            {tool.count > 1 && (
              <button
                type="button"
                className="secondary"
                disabled={tool.ocrBusy}
                onClick={() => onMarkRegion?.(false)}
                title="只脱敏当前框选的这一处"
              >
                仅脱敏此处
              </button>
            )}
            {onRecognizeRegionText && (
              <button
                type="button"
                disabled={tool.ocrBusy}
                onClick={onRecognizeRegionText}
                title="识别框内的文字并按文本字段替换脱敏"
              >
                <Type size={14} />
                {tool.ocrBusy ? "识别中…" : "识别框内文字"}
              </button>
            )}
          </>
        ) : (
          <>
            {(tool.confirmed === false || similarAddCount > 0) && (
              <button
                type="button"
                className="primary"
                onClick={() => onMarkRegion?.(true)}
                title={
                  similarAddCount > 0
                    ? `已自动识别其余 ${similarAddCount} 处未脱敏的相似区域，点击一键补全脱敏`
                    : "脱敏当前区域"
                }
              >
                <EyeOff size={14} />
                {tool.confirmed !== false && similarAddCount > 0
                  ? `脱敏其余 ${similarAddCount} 处`
                  : similarAddCount > 0 || tool.count > 1
                    ? `脱敏全部 ${totalWithSimilar} 处`
                    : "脱敏"}
              </button>
            )}
            {tool.confirmed === false && tool.count > 1 && (
              <button
                type="button"
                className="secondary"
                onClick={() => onMarkRegion?.(false)}
                title="只脱敏当前选中的这一处"
              >
                仅脱敏此处
              </button>
            )}
            {tool.count > 1 ? (
              <>
                <button
                  type="button"
                  className="danger-soft"
                  onClick={onRemoveOne}
                  title="仅取消当前这 1 处（Shift + X）"
                >
                  <Ban size={14} />
                  仅取消此处
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={onRemoveAll}
                  title="取消本文件里全部出现处的脱敏（X）"
                >
                  <Ban size={14} />
                  {`取消全部 ${tool.count} 处`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="danger"
                onClick={onRemoveAll}
                title="取消此处脱敏（X）"
              >
                <Ban size={14} />
                取消此处
              </button>
            )}
          </>
        )}
      </div>,
      document.body
    );
  }

  const inBlacklist = Boolean(tool.inBlacklist);
  const inWhitelist = Boolean(tool.inWhitelist);

  return createPortal(
    <div
      ref={ref}
      className="selection-toolbar"
      style={{ left, top }}
      role="toolbar"
      aria-label={existing ? "管理已脱敏字段" : "标记选中的文字"}
    >
      {inBlacklist && (
        <span className="toolbar-dict-status is-bl" title="该词当前在全局黑名单中，默认所有文件强制脱敏">
          已在黑名单
        </span>
      )}
      {!inBlacklist && inWhitelist && (
        <span className="toolbar-dict-status is-wl" title="该词当前在全局白名单中，默认自动跳过不脱敏">
          已在白名单
        </span>
      )}
      <TypeMenu
        value={tool.type}
        options={typeOptions}
        recommendedTypes={tool.recommendedTypes}
        onCreateCustomType={onCreateCustomType}
        onChange={onType}
      />
      {existing ? (
        inBlacklist ? (
          <>
            {tool.count > 1 ? (
              <>
                <button
                  type="button"
                  className="danger-soft"
                  onClick={onRemoveOne}
                  title="仅取消当前这 1 处（Shift + X）"
                >
                  <Ban size={14} />
                  仅取消此处
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={onRemoveAll}
                  title="仅在本文件内取消该词脱敏，全局黑名单对其他文件仍生效（X）"
                >
                  <Ban size={14} />
                  {`仅本文件取消 ${tool.count} 处`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="danger"
                onClick={onRemoveAll}
                title="仅在本文件内取消此处脱敏，全局黑名单对其他文件仍生效（X）"
              >
                <Ban size={14} />
                仅本文件取消
              </button>
            )}
            {onRemoveFromBlacklist && (
              <button
                type="button"
                className="blacklist-action"
                onClick={onRemoveFromBlacklist}
                title="从全局黑名单移除，并取消本文件脱敏"
              >
                <ListMinus size={14} />
                移出黑名单
              </button>
            )}
          </>
        ) : inWhitelist ? (
          <>
            {tool.count > 1 ? (
              <>
                <button
                  type="button"
                  className="danger-soft"
                  onClick={onRemoveOne}
                  title="仅取消当前这 1 处（Shift + X）"
                >
                  <Ban size={14} />
                  仅取消此处
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={onRemoveAll}
                  title="取消本文件内的临时脱敏，恢复白名单跳过状态（X）"
                >
                  <Ban size={14} />
                  {`恢复白名单跳过 ${tool.count} 处`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="danger"
                onClick={onRemoveAll}
                title="取消本文件内的临时脱敏，恢复白名单跳过状态（X）"
              >
                <Ban size={14} />
                恢复白名单跳过
              </button>
            )}
            {onRemoveFromWhitelist && (
              <button
                type="button"
                className="whitelist-action"
                onClick={onRemoveFromWhitelist}
                title="从全局白名单移除，保持本文件及后续文件脱敏"
              >
                <ListMinus size={14} />
                移出白名单
              </button>
            )}
          </>
        ) : (
          <>
            {tool.count > 1 ? (
              <>
                <button
                  type="button"
                  className="danger-soft"
                  onClick={onRemoveOne}
                  title="仅取消当前这 1 处（Shift + X）"
                >
                  <Ban size={14} />
                  仅取消此处
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={onRemoveAll}
                  title="取消本文件里全部出现处的脱敏（X）"
                >
                  <Ban size={14} />
                  {`取消全部 ${tool.count} 处`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="danger"
                onClick={onRemoveAll}
                title="取消此处脱敏（X）"
              >
                <Ban size={14} />
                取消此处
              </button>
            )}
            {onWhitelist && (
              <button
                type="button"
                className="whitelist-action"
                onClick={onWhitelist}
                title="取消本文件脱敏并加入白名单，后续所有文件遇到该词自动免脱敏"
              >
                <ListPlus size={14} />
                + 加入白名单
              </button>
            )}
            {onBlacklist && (
              <button
                type="button"
                className="blacklist-action"
                onClick={onBlacklist}
                title="将该词加入全局黑名单，后续所有文件遇到该词均强制脱敏"
              >
                <ShieldAlert size={14} />
                + 加入黑名单
              </button>
            )}
          </>
        )
      ) : inBlacklist ? (
        <>
          <button
            type="button"
            className="primary"
            onClick={() => onMark(true)}
            title="恢复当前文件内该黑名单条目的强制脱敏（N）"
          >
            <EyeOff size={14} />
            {tool.count > 1 ? `恢复本文件脱敏 ${tool.count} 处` : "恢复本文件脱敏"}
          </button>
          {tool.count > 1 && tool.range && (
            <button
              type="button"
              className="secondary"
              onClick={() => onMark(false)}
              title="只脱敏当前选中的这一处"
            >
              仅脱敏此处
            </button>
          )}
          {onRemoveFromBlacklist && (
            <button
              type="button"
              className="blacklist-action"
              onClick={onRemoveFromBlacklist}
              title="从全局黑名单移除，后续文件不再强制脱敏"
            >
              <ListMinus size={14} />
              移出黑名单
            </button>
          )}
        </>
      ) : inWhitelist ? (
        <>
          <button
            type="button"
            className="primary"
            onClick={() => onMark(true)}
            title="保留全局白名单不变，仅在当前这一份文件内脱敏该词（N）"
          >
            <EyeOff size={14} />
            {tool.count > 1 ? `仅本文件脱敏 ${tool.count} 处` : "仅本文件脱敏"}
          </button>
          {tool.count > 1 && tool.range && (
            <button
              type="button"
              className="secondary"
              onClick={() => onMark(false)}
              title="只脱敏当前选中的这一处"
            >
              仅脱敏此处
            </button>
          )}
          {onRemoveWhitelistAndMark && (
            <button
              type="button"
              className="whitelist-action"
              onClick={onRemoveWhitelistAndMark}
              title="从全局白名单移除，并在本文件内脱敏该词"
            >
              <ListMinus size={14} />
              移出白名单并脱敏
            </button>
          )}
        </>
      ) : (
        <>
          <button type="button" className="primary" onClick={() => onMark(true)} title="标记（N）">
            <EyeOff size={14} />
            {tool.count > 1 ? `脱敏全部 ${tool.count} 处` : "脱敏"}
          </button>
          {tool.count > 1 && tool.range && (
            <button
              type="button"
              className="secondary"
              onClick={() => onMark(false)}
              title="只脱敏当前选中的这一处"
            >
              仅脱敏此处
            </button>
          )}
          {onMarkTableRanges && tool.tableVector?.columnRanges?.length > 1 && (
            <button
              type="button"
              className="secondary"
              onClick={() => onMarkTableRanges(tool.tableVector.columnRanges, tool.type, "整列")}
              title="将该单元格所在列的全部数据格批量脱敏（默认跳过首行表头）"
            >
              {`整列脱敏 (${tool.tableVector.columnRanges.length} 格)`}
            </button>
          )}
          {onMarkTableRanges && tool.tableVector?.rowRanges?.length > 1 && (
            <button
              type="button"
              className="secondary"
              onClick={() => onMarkTableRanges(tool.tableVector.rowRanges, tool.type, "整行")}
              title="将该单元格所在行的全部非空单元格批量脱敏"
            >
              {`整行脱敏 (${tool.tableVector.rowRanges.length} 格)`}
            </button>
          )}
          {onWhitelist && !inWhitelist && (
            <button
              type="button"
              className="whitelist-action"
              onClick={onWhitelist}
              title="将该词加入全局白名单，后续所有文件遇到该词自动免脱敏"
            >
              <ListPlus size={14} />
              + 加入白名单
            </button>
          )}
          {onBlacklist && !inBlacklist && (
            <button
              type="button"
              className="blacklist-action"
              onClick={onBlacklist}
              title="脱敏该词并加入黑名单，后续所有文件遇到该词均全局强制脱敏"
            >
              <ShieldAlert size={14} />
              + 加入黑名单
            </button>
          )}
        </>
      )}
    </div>,
    document.body
  );
}
