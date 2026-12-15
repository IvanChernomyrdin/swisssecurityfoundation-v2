import { brand } from "../lib/site.ts";

const recipient = "chernomyrdinjj@gmail.com";
const testSender = "Arven Ridge Digital <onboarding@resend.dev>";

export type InquiryEnvironment = {
  RESEND_API_KEY?: string;
  INQUIRY_FROM?: string;
  CONTACT_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>;
  };
};

function reply(status: string, code: number) {
  return Response.json(
    { status },
    { status: code, headers: { "Cache-Control": "no-store" } },
  );
}

const maxSize = 16000;
async function readJson(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let text = "";
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxSize) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const result = JSON.parse(text + decoder.decode());
    return result && typeof result === "object" && !Array.isArray(result)
      ? result
      : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function handleContact(
  request: Request,
  env: InquiryEnvironment,
  send = fetch,
) {
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  )
    return reply("invalid", 403);
  const data = await readJson(request);
  if (!data) return reply("invalid", 400);

  const text = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";
  const name = text(data.name);
  const email = text(data.email);
  const message = text(data.message);
  const id = text(data.id);
  if (
    name.length < 2 ||
    name.length > 100 ||
    /[\r\n]/.test(name) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    message.length < 10 ||
    message.length > 3000 ||
    data.website !== "" ||
    data.consent !== "yes" ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
  )
    return reply("invalid", 400);

  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey || !env.CONTACT_LIMIT) return reply("unavailable", 503);
  const sender = env.INQUIRY_FROM?.trim() || testSender;

  try {
    const key = request.headers.get("CF-Connecting-IP") || "local";
    const limit = await env.CONTACT_LIMIT.limit({ key });
    if (!limit.success) return reply("rate", 429);
    const result = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
        "Idempotency-Key": "contact/" + id,
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: email,
        subject: "New inquiry — " + brand,
        text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      }),
      signal: AbortSignal.timeout(10500),
    });
    if (!result.ok) {
      console.warn(
        "Inquiry email provider rejected the request",
        result.status,
      );
      return reply("failed", 502);
    }
    const response = (await result.json()) as { id?: string };
    return typeof response.id === "string" && response.id
      ? reply("success", 200)
      : reply("failed", 502);
  } catch {
    return reply("failed", 502);
  }
}
