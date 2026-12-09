// 東京海上のみなさんへの共有ページを鍵で暗号化して GitHub Pages 用に書き出す
// 使い方: node build.mjs   （鍵は .key。URL末尾 #k=鍵 で自動表示）
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
const PW = readFileSync(process.env.KEYFILE ? process.env.KEYFILE : new URL('.key', import.meta.url), 'utf8').trim();
// 別ページは環境変数で: SRC=… OUT=radio/index.html TITLE=… DESC=… P=../ node build.mjs
const SRC = process.env.SRC;
const OUT = process.env.OUT || 'index.html';
const TITLE = process.env.TITLE;
const DESC = process.env.DESC;
const P = process.env.P || '';
const URL_ = 'https://go.fulfull.jp/partner-memo-share/';
const PAGE_URL = URL_ + (OUT === 'index.html' ? '' : OUT.replace(/index\.html$/, ''));
const b64 = u8 => Buffer.from(u8).toString('base64');
const salt = crypto.getRandomValues(new Uint8Array(16));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(PW), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
let html = readFileSync(SRC, 'utf8')
  .replace(/<title>.*?<\/title>/s, '')
  .replace(/<meta name="claude:[^>]*>/, '')
  .replace(/<link [^>]*fonts\.g[^>]*>/g, '');
const iv = crypto.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(html)));
const data = new Uint8Array(12 + ct.length); data.set(iv); data.set(ct, 12);
const shell = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${PAGE_URL}">
<meta property="og:image" content="${URL_}img/${process.env.OG || 'og.png'}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&family=Zen+Kaku+Gothic+New:wght@500;700&family=M+PLUS+Rounded+1c:wght@500;700;800;900&family=Noto+Sans+JP:wght@500;700&display=swap" rel="stylesheet">
<style>
html,body{margin:0}
#gate{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 20px;box-sizing:border-box;background:#EEF6F7;font-family:"Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif}
#gate .in{width:100%;max-width:420px;background:#fff;border:1px solid #D5E4E6;border-radius:22px;padding:28px 24px;text-align:center;box-sizing:border-box}
#gate img{width:120px;height:auto}
#gate h1{font-size:24px;color:#0A5A62;margin:6px 0}
#gate p{margin:0;font-size:17px;color:#4A6468;line-height:1.75}
</style>
</head>
<body>
<div id="gate"><div class="in">
  <img src="${P}img/mascot_invite.webp" alt="" width="120" height="120">
  <h1>${TITLE}</h1>
  <p id="msg">ひらいています…</p>
</div></div>
<div id="page" hidden></div>
<script>
const SALT="${b64(salt)}",DATA="${b64(data)}";
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function open_(pw){try{
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(SALT),iterations:250000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt']);
  const d=b64(DATA);const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12)},key,d.slice(12));
  const page=document.getElementById('page');page.innerHTML=new TextDecoder().decode(buf);
  document.getElementById('gate').remove();page.hidden=false;
  for(const old of page.querySelectorAll('script')){const sc=document.createElement('script');sc.textContent=old.textContent;old.replaceWith(sc)}
  try{sessionStorage.setItem('k',pw)}catch(e){}
}catch(e){document.getElementById('msg').innerHTML='ひらけませんでした。<br>お送りしたリンクを、そのままタップしてください。'}}
(function(){const m=location.hash.match(/[#&]k=([A-Za-z0-9]+)/)||location.search.match(/[?&]k=([A-Za-z0-9]+)/);
  if(m){try{localStorage.setItem('k',m[1])}catch(e){};open_(m[1]);return}
  let k=null;try{k=sessionStorage.getItem('k')||localStorage.getItem('k')}catch(e){}
  if(k)open_(k);else document.getElementById('msg').innerHTML='お送りしたリンクを、<br>そのままタップしてください。';})();
</script>
</body>
</html>
`;
writeFileSync(new URL(OUT, import.meta.url), shell);
console.log('wrote', OUT, shell.length);
