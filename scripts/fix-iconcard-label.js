// Bir kezlik: site_content.iconCards ic3 etiketini "Herakles.io" yap.
const fs = require("fs");
const env = fs.readFileSync("C:/Users/user/Desktop/pr/backoffice/.env.local", "utf8");
const key = env
  .split(/\r?\n/)
  .find((l) => l.startsWith("SUPABASE_SERVICE_ROLE_KEY="))
  .split("=")
  .slice(1)
  .join("=")
  .trim()
  .replace(/^["']|["']$/g, "");
const H = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
const BASE = "https://hytxbgyaevlglgrzduen.supabase.co";

(async () => {
  const rows = await (await fetch(BASE + "/rest/v1/settings?key=eq.site_content&select=value", { headers: H })).json();
  const sc = rows[0].value;
  const ic = sc.iconCards.find((x) => x.id === "ic3");
  if (!ic) { console.log("ic3 bulunamadi"); return; }
  console.log("onceki: " + ic.label);
  if (ic.label === "Herakles.io") { console.log("zaten dogru"); return; }
  ic.label = "Herakles.io";
  const r = await fetch(BASE + "/rest/v1/settings?key=eq.site_content", {
    method: "PATCH", headers: H, body: JSON.stringify({ value: sc }),
  });
  console.log("PATCH -> " + r.status);
  const v = await (await fetch(BASE + "/rest/v1/settings?key=eq.site_content&select=value", { headers: H })).json();
  console.log("sonraki: " + v[0].value.iconCards.map((x) => x.label).join(" | "));
})();
