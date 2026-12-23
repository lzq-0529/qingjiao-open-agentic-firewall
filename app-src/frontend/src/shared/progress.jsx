import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

function redactStages(kind) {
  if (kind === "xlsx") {
    return [
      [8, "正在读取表格…"],
      [26, "正在识别敏感字段…"],
      [48, "正在按映射表编号替换…"],
      [68, "正在生成脱敏稿…"],
      [84, "正在生成表格预览…"],
    ];
  }
  if (kind === "pdf") {
    return [
      [8, "正在读取 PDF…"],
      [28, "正在识别敏感字段…"],
      [54, "正在按映射表编号替换…"],
      [78, "正在生成脱敏预览…"],
    ];
  }
  if (kind === "docx") {
    return [
      [8, "正在读取 Word…"],
      [28, "正在识别敏感字段…"],
      [54, "正在按映射表编号替换…"],
      [78, "正在生成脱敏预览…"],
    ];
  }
  return [
    [10, "正在识别敏感字段…"],
    [42, "正在按映射表编号替换…"],
    [74, "正在生成脱敏预览…"],
  ];
}

function stageLabel(kind, percent) {
  const stages = redactStages(kind);
  let label = stages[0][1];
  for (const [at, text] of stages) {
    if (percent >= at) label = text;
  }
  return label;
}

export function RedactProgress({ kind, title = "正在脱敏中", detail, percent: percentProp, live = false }) {
  const [fake, setFake] = useState(4);

  useEffect(() => {
    if (live || percentProp != null) return undefined;
    let current = 4;
    const timer = window.setInterval(() => {
      current += Math.max(0.4, (92 - current) * 0.045);
      if (current > 92) current = 92;
      setFake(Math.floor(current));
    }, 240);
    return () => window.clearInterval(timer);
  }, [percentProp, live]);

  const percent = live
    ? (percentProp == null ? null : Math.max(0, Math.min(100, Math.floor(percentProp))))
    : percentProp != null
      ? Math.max(1, Math.min(99, Math.floor(percentProp)))
      : fake;
  const subtitle = detail
    ? detail
    : live
      ? (title || "正在处理…")
      : title === "正在脱敏中"
        ? stageLabel(kind, percent ?? 0)
        : "正在生成原件预览…";

  return (
    <div className="redact-progress" role="status" aria-live="polite">
      <Loader2 className="redact-progress-spin" size={28} />
      <strong>{title}</strong>
      <span>{subtitle}</span>
      <div className="redact-progress-track" aria-hidden="true">
        <i className={percent == null ? "is-idle" : ""} style={percent == null ? undefined : { width: `${percent}%` }} />
      </div>
      {percent != null && <small>{percent}%</small>}
    </div>
  );
}
