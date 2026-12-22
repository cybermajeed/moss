
import type { MossScript } from "@/shared/types";

// ==========================================
// MOSS STORAGE BRIDGE
// MAIN World <-> Isolated Content Script
// ==========================================

window.addEventListener("message", async (event) => {
  if (
    event.source !== window ||
    event.origin !== window.location.origin
  ) {
    return;
  }

  const message = event.data;

  if (
    !message ||
    message.source !== "MOSS_STORAGE_REQUEST" ||
    typeof message.requestId !== "string" ||
    typeof message.key !== "string" ||
    !message.key.startsWith("moss_")
  ) {
    return;
  }

  try {
    let value: unknown;

    if (message.action === "GET") {
      const result = await chrome.storage.local.get(message.key);
      value = result[message.key] ?? null;
    } else if (message.action === "SET") {
      await chrome.storage.local.set({
        [message.key]: message.value,
      });
      value = true;
    } else {
      throw new Error("Unknown storage action");
    }

    window.postMessage(
      {
        source: "MOSS_STORAGE_RESPONSE",
        requestId: message.requestId,
        ok: true,
        value,
      },
      window.location.origin
    );
  } catch (error) {
    window.postMessage(
      {
        source: "MOSS_STORAGE_RESPONSE",
        requestId: message.requestId,
        ok: false,
        error: String(error),
      },
      window.location.origin
    );
  }
});

// ==========================================
// MOSS AUTO-RUN
// ==========================================

(async () => {
  const data = await chrome.storage.local.get("savedScripts");

  const scripts =
    (data as { savedScripts?: MossScript[] }).savedScripts || [];

  const host =
    window.location.hostname + window.location.pathname;

  const toRun = scripts.filter(
    (s) => s.enabled && host.startsWith(s.host)
  );

  for (const script of toRun) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "RUN_SCRIPT",
        payload: { code: script.code },
      });

      if (!response?.ok) {
        console.error(
          `[MOSS] failed to auto-run ${script.name}:`,
          response?.error || "Unknown error"
        );
        continue;
      }

      console.log(`[MOSS] auto-ran: ${script.name}`);
    } catch (e) {
      console.error(
        `[MOSS] failed to auto-run ${script.name}:`,
        e
      );
    }
  }
})();
