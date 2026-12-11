const REF = "hytxbgyaevlglgrzduen";
async function q(resolver, name, type) {
  const url =
    resolver === "google"
      ? `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`
      : `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  try {
    const r = await fetch(url, { headers: { accept: "application/dns-json" } });
    const j = await r.json();
    return `status=${j.Status} ${JSON.stringify(j.Answer || [])}`;
  } catch (e) {
    return "ERR " + e.message;
  }
}
for (const n of [`db.${REF}.supabase.co`, `db.${REF}.supabase.com`, `${REF}.supabase.co`]) {
  console.log("GOOGLE A", n, "=>", await q("google", n, "A"));
  console.log("GOOGLE CNAME", n, "=>", await q("google", n, "CNAME"));
}
