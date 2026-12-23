import { NextResponse } from "next/server";

const enc = new TextEncoder();
function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(value)));
}
async function valid(token, secret) {
  if (!token || !secret) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Math.floor(Date.now()/1000)) return false;
  return (await sign(exp, secret)) === sig;
}
const login = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PatAJonia · Acceso privado</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(145deg,#182a22,#354d40);color:#f6f2e9;font-family:Georgia,serif}.box{width:min(440px,100%);padding:38px 30px;border:1px solid #d8ad6866;border-radius:20px;background:#1d3028ef;text-align:center}.eyebrow{font:700 11px system-ui;letter-spacing:.2em;text-transform:uppercase;color:#d8ad68}.brand{font-size:64px;margin:18px 0 8px}.login-gif{display:block;width:min(100%,260px);max-height:190px;object-fit:cover;margin:0 auto 18px;border-radius:14px;border:1px solid #d8ad6866}.brand span{color:#d8ad68;font-style:italic}.sub{font-size:18px;color:#e1dccf;margin:0 0 28px}input{width:100%;padding:14px;border:1px solid #c5bba8;border-radius:10px;background:#f8f5ed;font:16px system-ui;margin-bottom:12px}button{width:100%;border:0;border-radius:99px;background:#d8ad68;color:#202a23;padding:14px;font-weight:700;font-size:15px}.foot{font:12px system-ui;color:#c8c7ba;margin-top:22px}</style></head><body><main class="box"><img class="login-gif" src="/images/Animada%20secuencia%20de%20cari%C3%B1o%20en%20el%20festival.gif" alt="Joaquín y Agustina en el festival"><div class="eyebrow">Diario de expedición · Patagonia · Enero 2027</div><h1 class="brand">Pat<span>AJ</span>onia</h1><p class="sub">Un viaje, dos personas y un proyecto por construir.</p><form method="post" action="/__login"><input name="password" type="password" placeholder="Contraseña de acceso" autocomplete="current-password" required autofocus><button>Abrir nuestro viaje</button></form><div class="foot">Joaquín + Agustina · 03—15 enero 2027</div></main></body></html>`;
export async function middleware(req) {
  const secret = process.env.SITE_SECRET;
  const password = process.env.SITE_PASSWORD;
  if (!secret || !password) return new NextResponse("La protección del sitio todavía no está configurada.", {status:503});
  const url = req.nextUrl;
  if (url.pathname === "/__login" && req.method === "POST") {
    const form = await req.formData();
    if (form.get("password") !== password) return new NextResponse(login.replace("</form>", '<p style="color:#f3b5a9;font:13px system-ui">La contraseña no es correcta. Intentá de nuevo.</p></form>'), {status:401,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
    const exp = String(Math.floor(Date.now()/1000)+60*60*24*30);
    const token = exp+"."+await sign(exp,secret);
    const res = NextResponse.redirect(new URL("/",url),303);
    res.cookies.set("patajonia_access",token,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:60*60*24*30});
    return res;
  }
  const token = req.cookies.get("patajonia_access")?.value;
  if (!(await valid(token,secret))) return new NextResponse(login,{status:200,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
  if (url.pathname === "/") return NextResponse.rewrite(new URL("/index.html",url));
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image|images/|favicon.ico).*)"] };
