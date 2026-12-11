const REF = "hytxbgyaevlglgrzduen";
const names = [
  `db.${REF}.supabase.co`,
  `${REF}.supabase.co`,
  `db.${REF}.supabase.com`,
];

async function doh(name, type) {
  const u = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  try {
    const r = await fetch(u, { headers: { accept: "application/dns-json" } });
    const j = await r.json();
    return (j.Answer || []).map((a) => `${a.type}:${a.data}`);
  } catch (e) {
    return ["ERR " + e.message];
  }
}

for (const n of names) {
  console.log(n);
  console.log("   A    :", (await doh(n, "A")).join(" | ") || "(none)");
  console.log("   AAAA :", (await doh(n, "AAAA")).join(" | ") || "(none)");
  console.log("   CNAME:", (await doh(n, "CNAME")).join(" | ") || "(none)");
}

// Bölge tahmini: havuz adreslerinin coğrafi IP'leri
console.log("\n--- pooler region IPs ---");
for (const region of ["eu-central-1", "us-east-1", "eu-west-1", "us-west-1", "ap-southeast-1", "ap-northeast-1", "sa-east-1"]) {
  const h = `aws-0-${region}.pooler.supabase.com`;
  const a = await doh(h, "A");
  console.log(`  ${h} -> ${a.join(", ")}`);
}
