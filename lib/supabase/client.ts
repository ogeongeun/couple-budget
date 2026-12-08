import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";

let previewClient: ReturnType<typeof createPreviewClient> | undefined;

function createPreviewClient(url: string, key: string, storage?: Storage) {
  return createSupabaseClient(url, key, {
    auth: { storage, persistSession: Boolean(storage), storageKey: "couple-budget-preview" },
  });
}

export function createClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Supabase 환경변수가 설정되지 않았습니다.",
    );
  }

  if (typeof window !== "undefined" && window.self !== window.top) {
    if (!previewClient) {
      let storage: Storage | undefined;
      try {
        storage = window.sessionStorage;
        storage.setItem("budget-storage-check", "1");
        storage.removeItem("budget-storage-check");
      } catch {
        storage = undefined;
      }
      previewClient = createPreviewClient(supabaseUrl, supabasePublishableKey, storage);
    }
    return previewClient;
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
