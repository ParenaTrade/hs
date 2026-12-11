import { NextResponse } from "next/server";
import { authenticate, setSession } from "@/lib/auth";

export async function POST(req: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const { username, password } = body;
  if (!username || !password) {
    return NextResponse.json(
      { error: "Kullanıcı adı ve şifre zorunludur." },
      { status: 400 },
    );
  }

  const operator = await authenticate(username, password);
  if (!operator) {
    return NextResponse.json(
      { error: "Kullanıcı adı veya şifre hatalı." },
      { status: 401 },
    );
  }

  const twoFactor = operator.twoFactor;
  if (!twoFactor) {
    await setSession({
      ...operator,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
  }

  // 2FA açık hesapta henüz oturum açılmaz; istemci /login/2fa'ya yönlenir.
  return NextResponse.json({ ok: true, twoFactor });
}
