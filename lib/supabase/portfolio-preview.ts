import { createClient, type User } from "@supabase/supabase-js";

type Row = Record<string, string | number | boolean | null>;
type Tables = Record<string, Row[]>;
const user: User = {
  id: "preview-user", aud: "authenticated", app_metadata: {}, user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
};
const partner = "preview-partner";
const couple = "preview-couple";
const storageKey = "portfolio-sample-ledger-v1";
let memory: Tables | undefined;

function sampleTables(): Tables {
  const today = new Date();
  const day = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return {
    couples: [{ id: couple, name: "체험용 가계부" }],
    profiles: [
      { id: user.id, nickname: "체험자", couple_id: couple },
      { id: partner, nickname: "파트너", couple_id: couple },
    ],
    incomes: [{ id: "sample-income", couple_id: couple, user_id: user.id, amount: 120000, income_date: day, created_at: today.toISOString(), title: "데이트 예산" }],
    expenses: [
      { title: "함께 먹은 점심", amount: 24000, category: "식비", payer_id: partner },
      { title: "주말 커피", amount: 9000, category: "카페", payer_id: user.id },
    ].map((item, index) => ({
      ...item, id: "sample-" + index, couple_id: couple, user_id: item.payer_id,
      expense_date: day, created_at: today.toISOString(), use_type: "함께", payment_type: "나눠내기",
      my_share: item.amount / 2, partner_share: item.amount / 2, settlement_status: "정산대기", settled_amount: 0,
    })),
  };
}

function tables() {
  if (!memory) {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) memory = JSON.parse(saved);
    } catch { /* Storage is optional in embedded browsers. */ }
    memory ??= sampleTables();
  }
  return memory;
}

function matches(row: Row, key: string, expression: string): boolean {
  const dot = expression.indexOf(".");
  const op = expression.slice(0, dot);
  const value = expression.slice(dot + 1);
  const actual = String(row[key] ?? "null");
  switch (op) {
    case "eq": case "is": return actual === value;
    case "neq": return actual !== value;
    case "gte": return actual >= value;
    case "lte": return actual <= value;
    case "lt": return actual < value;
    case "gt": return actual > value;
    case "in": return value.slice(1, -1).split(",").includes(actual);
    default: return false;
  }
}

export const previewFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const table = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
  if (!table) return Response.json({ message: "체험 모드에서 제공하지 않는 기능입니다." }, { status: 400 });
  const db = tables();
  const rows = db[table] ??= [];
  const params = url.searchParams;
  const filters = [...params].filter(([key]) => !["select", "limit", "offset", "order", "on_conflict"].includes(key));
  let result = rows.filter(row => filters.every(([key, expr]) =>
    key === "or" ? expr.replace(/^\(|\)$/g, "").split(",").some(part => {
      const i = part.indexOf(".");
      return matches(row, part.slice(0, i), part.slice(i + 1));
    }) : matches(row, key, expr)
  ));
  if (request.method === "POST") {
    const payload = await request.json();
    result = (Array.isArray(payload) ? payload : [payload]).map(row => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row }));
    rows.push(...result);
  } else if (request.method === "PATCH") {
    const patch = await request.json();
    result.forEach(row => Object.assign(row, patch));
  } else if (request.method === "DELETE") {
    db[table] = rows.filter(row => !result.includes(row));
  }
  if (!["GET", "HEAD"].includes(request.method)) {
    try { sessionStorage.setItem(storageKey, JSON.stringify(db)); } catch { /* Keep changes in memory. */ }
  }
  const count = result.length;
  const order = params.get("order")?.split(",")[0]?.split(".");
  if (order) result.sort((a, b) => String(a[order[0]]).localeCompare(String(b[order[0]])) * (order[1] === "desc" ? -1 : 1));
  const offset = Number(params.get("offset") ?? 0);
  result = result.slice(offset, offset + Number(params.get("limit") ?? count));
  const single = request.headers.get("accept")?.includes("vnd.pgrst.object");
  const headers = { "Content-Type": "application/json", "Content-Range": "*/" + count };
  return new Response(request.method === "HEAD" ? null : JSON.stringify(single ? result[0] ?? null : result), { headers });
};

export function createPortfolioClient() {
  const client = createClient("https://preview.invalid", "local-preview", {
    global: { fetch: previewFetch }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  client.auth.getUser = async () => ({ data: { user }, error: null });
  // Sample data changes only in this tab. No realtime connection is needed.
  client.realtime.connect = () => {};
  return client;
}
