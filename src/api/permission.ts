import { request } from "@/api/request";
import { createPermission, deletePermission, getPermission, getPermissions, updatePermission } from "@/api/goadmin";

type Usage = { used: string[]; unused: string[] };
type PermissionMenu = { id: string; title: string; full_path?: string };

export async function getPermissionUsage(days: number, signal: AbortSignal): Promise<Usage> {
  const res = await request("/api/rbac/permission-usage", "GET", { days }, { signal, skipErrorMessage: true });
  const data = res.data?.data;
  if (!Array.isArray(data?.used) || !Array.isArray(data?.unused)) throw new Error("缺少权限使用数据");
  return data;
}

export async function listPermissionMenus(code: string, signal: AbortSignal): Promise<PermissionMenu[]> {
  const res = await request("/api/permissions/" + encodeURIComponent(code) + "/menus", "GET", {}, { signal, skipErrorMessage: true });
  const menus = res.data?.data?.menus;
  if (menus === null) return [];
  if (!Array.isArray(menus)) throw new Error("缺少关联菜单数据");
  return menus;
}

export async function findPermissions() {
  const res = await getPermissions();
  const list = (res.data?.data?.list || []).map((item: any) => ({
    ...item,
    code: String(item.code),
    name: item.name || item.code
  }));
  return { ...res, data: { ...res.data, data: list } };
}

export const findPermission = (code: string) => getPermission(String(code));

export const createPermissionItem = (payload: { code: string; name: string }) =>
  createPermission({
    code: payload.code,
    name: payload.name || payload.code
  });

export const updatePermissionItem = (code: string, payload: { name: string }) => updatePermission(String(code), { name: payload.name });

export const removePermissionItem = (code: string) => deletePermission(String(code));
