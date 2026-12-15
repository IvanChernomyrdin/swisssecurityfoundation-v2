declare module "cloudflare:workers" {
  export const env: import("./server/contact.server").InquiryEnvironment & {
    MARKET_API_URL?: string;
    PORTAL_API_URL?: string;
    PORTAL_LIMIT?: {
      limit: (input: { key: string }) => Promise<{ success: boolean }>;
    };
  };
}
