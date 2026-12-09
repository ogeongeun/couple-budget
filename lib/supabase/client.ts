import { createPortfolioClient } from "./portfolio-preview";
import { createBrowserClient } from "@supabase/ssr";

let previewClient: ReturnType<typeof createPortfolioClient> | undefined;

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

  if (typeof window !== "undefined" && (window.location.pathname === "/portfolio" || window.self !== window.top || previewClient)) {
    return previewClient ??= createPortfolioClient();
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
