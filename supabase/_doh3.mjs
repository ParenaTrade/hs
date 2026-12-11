const REF = "hytxbgyaevlglgrzduen";
async function st(resolver, name, type) {
  const url =
    resolver === "cf"
      ? `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`
      : `https://dns.quad9.net:5053/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  try {
    const r = await fetch(url, { headers: { accept: "application/dns-json" } });
    const j = await r.json();
    return `status=${j.Status} ans=${JSON.stringify((j.Answer || []).map((a) => a.data))}`;
  } catch (e) { return "ERR " + e.message; }
}
for (const n of [`db.${REF}.supabase.co`, `db.${REF}.supabase.com`]) {
  console.log("CF  A   ", n, await st("cf", n, "A"));
  console.log("CF  AAAA", n, await st("cf", n, "AAAA"));
  console.log("Q9  A   ", n, await st("q9", n, "A"));
  console.log("CF  CNAME", n, await st("cf", n, "CNAME"));
}
