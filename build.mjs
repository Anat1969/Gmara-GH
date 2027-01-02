// בונה את dist: התוכן מ-src כמו שהוא, ומעליו השכבה של הריפו מ-web (ענן, הקלטה, כפתור הלוגו, התקנה).
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

let v = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
if (!v) try { v = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { v = 'dev'; }

rmSync('dist', { recursive: true, force: true });
cpSync('src', 'dist', { recursive: true });
cpSync('web', 'dist', { recursive: true });

let h = readFileSync('dist/index.html', 'utf8');
const swap = (a, b) => { if (h.split(a).length != 2) throw new Error(`הבנייה נעצרה: "${a}" צריך להופיע פעם אחת ב-src/index.html`); h = h.replace(a, () => b); };
swap('</head>', `<link rel="stylesheet" href="extra.css">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-192.png">
<meta name="theme-color" content="#ffffff">
<meta name="description" content="עמוד אחד מהדף היומי בכל יום: גמרא, ביאור, מי מדבר ושאלה שלך.">
<script src="cloud.js"></script>
<script src="voice.js"></script>
<script>addEventListener('load',()=>navigator.serviceWorker?.register('sw.js').catch(()=>{}))</script>
</head>`);
swap('<div class="tools">', '<div class="tools"><ai-menu></ai-menu>');
// דקדוק הממשק: רק היום הנוכחי נושא aria-current, ולא "false" על כל השאר
swap('aria-current="${on&&!gap&&a+j==cur}"', '${on&&!gap&&a+j==cur?\'aria-current="true"\':\'\'}');
swap('aria-current="${on&&g==gap}"', '${on&&g==gap?\'aria-current="true"\':\'\'}');
swap('<footer id="ft">', `<footer id="ft" data-v="${v}">`);
swap('</body>', '<script async src="https://appofapp-gh.vercel.app/ai-menu.js"></script>\n</body>');
writeFileSync('dist/index.html', h);
console.log('dist מוכן, גרסה', v);
