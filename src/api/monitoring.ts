import { request } from "@/api/request";

export type SlowRequest = { path: string; count: number };
export type LoginFailureStat = { reason: string; code?: string; count: number };
export type TopPathItem = {
  method: string;
  path: string;
  total_count: number;
  success_count: number;
  fail_count: number;
};
export type LoginFailureReport = {
  days: number;
  list: LoginFailureStat[];
  data_scope?: string;
};

export async function getSlowRequests(days: number, signal: AbortSignal): Promise<SlowRequest[]> {
  const res = await request("/api/stats/http/slow-top", "GET", { days, limit: 20 }, { signal, skipErrorMessage: true });
  const list = res.data?.data?.list;
  if (!Array.isArray(list)) throw new Error("缺少慢请求统计");
  return list;
}

export async function getLoginFailures(days: number, signal: AbortSignal): Promise<LoginFailureReport> {
  const res = await request("/api/stats/login/failures", "GET", { days }, { signal, skipErrorMessage: true });
  const data = res.data?.data;
  if (!Array.isArray(data?.list)) throw new Error("缺少登录失败归因统计");
  return { days: Number(data.days || days), list: data.list, data_scope: data.data_scope };
}

export async function getTopPaths(days: number, limit: number, signal: AbortSignal): Promise<TopPathItem[]> {
  const res = await request("/api/stats/access/top-paths", "GET", { days, limit }, { signal, skipErrorMessage: true });
  const list = res.data?.data?.list;
  if (!Array.isArray(list)) throw new Error("缺少高频路径统计");
  return list;
}

export async function getRateLimitHits(signal: AbortSignal): Promise<number> {
  const res = await request("/api/stats/rate-limits", "GET", {}, { signal, skipErrorMessage: true });
  const hits = res.data?.data?.rate_limit_hits;
  if (typeof hits !== "number") throw new Error("缺少限流命中统计");
  return hits;
}

type ServiceStatus = {
  database_ok: boolean;
  database_latency_ms?: number;
  draining?: boolean;
  job_failures_24h: number;
};
type MailCheck = { name: string; ok: boolean; mail_pending?: number; open_until?: string };

async function getServiceStatus(signal: AbortSignal): Promise<ServiceStatus> {
  const res = await request("/status", "GET", {}, { signal, skipErrorMessage: true });
  const status = res.data?.data;
  if (typeof status?.database_ok !== "boolean") throw new Error("缺少服务状态");
  return status;
}

async function getMailCheck(signal: AbortSignal): Promise<MailCheck> {
  // 严格模式下，邮件熔断会返回 503，响应中仍含检查结果。
  const data = await request("/readyz", "GET", { check: "mail" }, { signal, skipErrorMessage: true })
    .then(res => res.data?.data)
    .catch(error => {
      if (error.httpStatus === 503) return error.data;
      throw error;
    });
  const mail = data?.checks?.find((check: MailCheck) => check.name === "mail_circuit");
  if (typeof mail?.ok !== "boolean") throw new Error("缺少邮件状态");
  return mail;
}

export async function getHealthReport(signal: AbortSignal) {
  const [status, mail] = await Promise.allSettled([getServiceStatus(signal), getMailCheck(signal)]);
  return {
    status: status.status === "fulfilled" ? status.value : undefined,
    mail: mail.status === "fulfilled" ? mail.value : undefined
  };
}
