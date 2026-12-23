// Heavy redact / export / reproject work is a short POST plus a polled job.
// A slow worker must not surface as a thrown recognition failure.

const GATEWAY_STATUSES = new Set([502, 503, 504, 524]);

export function isGatewayFailure(error) {
  const status = Number(error?.status);
  if (GATEWAY_STATUSES.has(status)) return true;
  const message = String(error?.message || "");
  if (/网关错误|网关超时|服务暂时不可用|服务端处理超时|处理时间过长/.test(message)) return true;
  if (!error?.status && /failed to fetch|networkerror|network error|load failed|timeout/i.test(message)) return true;
  return false;
}

export function isTokenConflict(error) {
  const code = String(error?.code || error?.error?.code || "");
  if (code === "conflict") return true;
  const message = String(error?.message || error?.error?.message || "");
  return /已对应其他原文|不能保存冲突映射|reused for a different original|token reused/i.test(message);
}

export function isActiveJobConflict(error) {
  if (Number(error?.status) !== 409) return false;
  const message = String(error?.message || error?.error?.message || "");
  return /已有进行中的任务|already has an active job|job.+already.+running/i.test(message);
}

// A document that already has a redaction map keeps it. Only a real token
// conflict rolls a type change back. A missing map may record the failure.
export function recognitionFailureDecision({ hasMap = false, error } = {}) {
  const cancelled = error?.code === "cancelled" || error?.jobStatus === "cancelled";
  if (cancelled) return { stampError: false, revertType: false, toast: true, cancelled: true };
  if (isActiveJobConflict(error)) {
    return { stampError: false, revertType: false, toast: false, cancelled: false, ongoing: true };
  }
  if (isTokenConflict(error)) return { stampError: false, revertType: true, toast: true, cancelled: false };
  if (hasMap) return { stampError: false, revertType: false, toast: true, cancelled: false };
  return { stampError: true, revertType: false, toast: false, cancelled: false };
}

export function jobProgressView(progress) {
  const current = Number(progress?.current);
  const total = Number(progress?.total);
  const message = String(progress?.message || "");
  if (Number.isFinite(current) && Number.isFinite(total) && total > 0) {
    return {
      percent: Math.max(0, Math.min(100, Math.round((current / total) * 100))),
      detail: message || `${current}/${total}`,
    };
  }
  return { percent: null, detail: message };
}

export function errorFromJob(snapshot) {
  const cancelled = snapshot?.status === "cancelled";
  const message = snapshot?.error?.message || (cancelled ? "这次任务已取消" : "任务失败");
  const error = new Error(message);
  error.code = cancelled ? "cancelled" : (snapshot?.error?.code || snapshot?.status || "");
  error.jobStatus = snapshot?.status || "";
  const numeric = Number(snapshot?.error?.status ?? snapshot?.error?.code);
  if (Number.isFinite(numeric) && numeric >= 400) error.status = numeric;
  else if (isTokenConflict(error)) error.status = 400;
  else if (isGatewayFailure(error)) error.status = 502;
  error.job = snapshot || null;
  return error;
}

export function startJob({ postJson, kind, documentId, payload }) {
  return postJson("/api/jobs", {
    kind,
    document_id: documentId,
    payload,
  });
}

export function cancelJob(postJson, jobId) {
  return postJson(`/api/jobs/${encodeURIComponent(jobId)}/cancel`, {});
}

function sleep(ms, signal) {
  if (!ms) return Promise.resolve();
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// Poll until the job settles. When shouldContinue() becomes false, finish the
// request already in flight and do not start another.
export async function followJob({
  getJson,
  jobId,
  shouldContinue = () => true,
  onUpdate,
  intervalMs = 1000,
  signal,
} = {}) {
  let started = false;
  while (true) {
    if (signal?.aborted || !shouldContinue()) {
      return { job_id: jobId, status: "detached" };
    }
    let snapshot;
    try {
      snapshot = await getJson(`/api/jobs/${encodeURIComponent(jobId)}`);
    } catch (error) {
      if (!isGatewayFailure(error) || signal?.aborted || !shouldContinue()) throw error;
      onUpdate?.({
        job_id: jobId,
        status: "running",
        progress: { message: error.message || "" },
        error: null,
      });
      await sleep(intervalMs, signal);
      continue;
    }
    onUpdate?.(snapshot);
    if (snapshot?.status === "done" || snapshot?.status === "failed" || snapshot?.status === "cancelled") {
      return snapshot;
    }
    if (signal?.aborted || !shouldContinue()) {
      return { ...snapshot, job_id: snapshot?.job_id || jobId, status: "detached" };
    }
    started = true;
    if (started) await sleep(intervalMs, signal);
  }
}
