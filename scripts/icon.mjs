// Regenerate the three app icons with "node scripts/icon.mjs".
// Only this artwork tool requires Python's Playwright and its Chromium runtime.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

let seed = 317;
const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
const repeat = (n, render) => Array.from({ length: n }, (_, i) => render(i)).join('');
const stops = colors => colors.map(([at, color, alpha = 1]) =>
  `<stop offset="${at}%" stop-color="${color}" stop-opacity="${alpha}"/>`).join('');
const gradient = (id, colors, x = 0, y = 1) =>
  `<linearGradient id="${id}" x2="${x}" y2="${y}">${stops(colors)}</linearGradient>`;
const glow = (id, color, strength) =>
  `<radialGradient id="${id}">${stops([[0, color, strength], [55, color, strength * .46], [100, color, 0]])}</radialGradient>`;

const stars = repeat(108, () => {
  const x = random()*512, y = random()*270, r = .44+1.33*random();
  return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${.41+.59*random()}"/>`;
});
const glints = [[76,99,7],[222,65,9],[408,161,6],[52,217,5],[448,90,11],[105,41,4],[271,187,6],[209,255,4]].map(([x,y,r]) =>
  `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1.4Q.14-.16 1 0Q.14.16 0 1.4Q-.14.16-1 0Q-.14-.16 0-1.4"/>`).join('');
const ripples = repeat(174, () => {
  const x = random()*540-15, y = 339+random()*174, w = random()*44+12;
  return `<path opacity="${.15+.46*random()}" fill="${random()>.44?'#040d32':'#4287bd'}" d="M${x} ${y}l${w} -1 -${w*.74} 3Z"/>`;
});
function reflection(cx, color, count, spread) {
  return repeat(count, i => {
    const u = i/count, x = cx+(random()-.5)*(spread*(.24+u)), y = 341+u*185;
    const w = 10+random()*31+26*u, h = 1.4+random()*2+u*3.3;
    return `<path fill="${color}" opacity="${.36+.63*random()}" d="M${x-w/2} ${y}l${w} -1 -${w*.38} ${h} -${w*.48} 0Z"/>`;
  });
}

const svg = `<svg width="1536" height="1536" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
  ${gradient('night', [[0,'#0f083b'],[38,'#292d68'],[76,'#328db7'],[100,'#b5e1e0']])}
  ${gradient('ribbon', [[0,'#342792',0],[44,'#682be3',.25],[64,'#415ae6',.36],[88,'#10e6cc',.81],[100,'#7fffe7',.92]],.18,1)}
  ${gradient('veil', [[0,'#bb7fea',0],[62,'#b16eff',.58],[100,'#edbfff',.04]],.06,1)}
  ${gradient('moon', [[0,'#ffffff'],[55,'#f1ffff'],[100,'#9cf5ff']],.3,1)}
  ${gradient('ocean', [[0,'#2699b9'],[29,'#1a568b'],[66,'#122e61'],[100,'#070e32']])}
  ${gradient('beam', [[0,'#fff3c2',0],[70,'#ffe290',.32],[100,'#ffef9b',.9]],1,0)}
  ${gradient('wall', [[0,'#fff8d1'],[42,'#f9e9d2'],[68,'#adc8dc'],[100,'#46608c']],1,0)}
  ${gradient('vermilion', [[0,'#ff965f'],[27,'#ed5241'],[69,'#b32143'],[100,'#601944']],1,0)}
  ${glow('corona','#5eeeff',.91)}
  ${glow('lamp','#ff9b2c',.98)}
  ${glow('gold','#ffd454',.72)}
  <clipPath id="tower"><path d="M301 192H362L391 377H270Z"/></clipPath>
</defs>

<path fill="url(#night)" d="M0 0H512V348H0Z"/>
<path fill="url(#veil)" d="M-8 -59H532V70Q428 13 302 117T-8 70Z"/>
<path fill="url(#ribbon)" d="M-8 -173H532V89C402 -16 315 121 222 132S36 88 -8 232Z"/>
<path fill="url(#ribbon)" opacity=".54" d="M-8 -98H532V21C376 -16 335 61 260 85S77 42 -8 154Z"/>
<path fill="none" stroke="#82fff5" stroke-width="2" opacity=".62" d="M-8 233C36 88 129 143 222 132S402 -16 532 89"/>
<g fill="#e1ffff">${stars}${glints}</g>
<circle cx="151" cy="184" r="159" fill="url(#corona)"/>
<circle cx="151" cy="184" r="83" fill="none" stroke="#c4ffff" stroke-width="1.2" opacity=".53"/>
<circle cx="151" cy="184" r="68" fill="url(#moon)"/>
<path fill="#95d8ef" opacity=".44" d="M104 182Q111 150 138 151L139 160 120 168 120 179Z M166 236Q199 224 205 196L194 198 181 220Z"/>
<path fill="#bdffff" opacity=".66" d="M0 193L142 190 53 199H0ZM166 226L260 220 299 226Z"/>
<path fill="#e8ffff" opacity=".76" d="M39 199L119 199 73 202ZM179 211L287 206 250 211Z"/>
<path fill="#10173c" d="M74 245q15 -1 21 5q6 -11 24 -14q-14 7 -21 20q-8 -6 -24 -11M128 261q13 -3 18 2q7 -9 20 -10q-12 5 -19 15q-10 -6 -19 -7M219 156q13 -1 18 4q5 -10 22 -13q-13 6 -20 19q-8 -7 -20 -10"/>

<path fill="#4a73a2" d="M0 278L57 266 78 290 100 284 163 314 196 305 229 312 280 289 382 291 450 255 512 251V354H0Z"/>
<path fill="#245286" d="M0 271L54 295 71 295 100 321 141 338 187 338 298 300 374 312 460 271 512 290V348H0Z"/>
<path fill="#162d5d" d="M0 291L44 310 61 331 116 345H0ZM411 331L454 304 479 306 512 284V347H411Z"/>
<path fill="url(#ocean)" d="M0 337H512V512H0Z"/>
<path fill="#8affea" d="M49 338H282L112 341Z"/>
${ripples}
<ellipse cx="152" cy="371" rx="99" ry="125" fill="url(#corona)" opacity=".48"/>
${reflection(150,'#6aeafd',36,95)}
${reflection(150,'#c3ffff',23,59)}
<ellipse cx="325" cy="426" rx="73" ry="107" fill="url(#gold)" opacity=".76"/>
${reflection(320,'#ff9859',36,110)}
${reflection(317,'#ffe68b',28,72)}

<path fill="url(#beam)" d="M315 135L12 36 12 142 315 157Z"/>
<circle cx="331" cy="144" r="97" fill="url(#lamp)"/>
<path fill="#080e2c" d="M293 188H370L402 381H260Z"/>
<g clip-path="url(#tower)">
  <path fill="url(#wall)" d="M267 180H395V388H267Z"/>
  <path fill="url(#vermilion)" d="M267 176H398V228Q330 254 267 228ZM267 273Q329 298 397 273V323Q327 346 267 323Z"/>
  <path fill="#081237" opacity=".46" d="M343 191L360 376H408L372 191Z"/>
  <path fill="#0c1230" d="M317 218V203Q324 194 331 203V218ZM312 274V255Q320 245 328 255V274ZM307 327V308Q316 293 325 308V327Z"/>
  <path fill="#ffe281" d="M316 270V257Q320 251 324 257V270ZM312 323V309Q316 301 320 309V323Z"/>
</g>
<path fill="#0b1535" d="M284 169H379L365 193H299Z M293 114H370V169H293Z"/>
<path fill="#ffbb4b" d="M301 120H362V163H301Z"/>
<circle cx="332" cy="143" r="43" fill="url(#gold)"/>
<path stroke="#562231" stroke-width="4" d="M311 118V165M351 118V165"/>
<path fill="#fff9a3" d="M314 120H348V163H314Z"/>
<circle cx="331" cy="141" r="13" fill="#fffef2"/>
<path fill="#0b102d" d="M327 62H335V83L377 112V120H286V112L327 83Z"/>
<circle cx="331" cy="62" r="6" fill="#ffd372"/>
<path fill="#bc3651" d="M298 109L330 86 341 109Z"/>
<path fill="#ff9946" d="M298 109L326 89 315 109Z"/>
<path fill="none" stroke="#101438" stroke-width="4" d="M277 173V150H297M285 153V174M386 173V150H368M377 153V174"/>
<path fill="#121430" d="M273 165H390V176H273Z"/>
<path fill="#ffb546" d="M276 165H375L291 168Z"/>
<path fill="#0c1537" d="M376 314L414 280 457 316V367H371Z"/>
<path fill="#a33549" d="M374 314L411 288 433 310Z"/>
<path fill="#ffe585" d="M397 327H408V347H397ZM417 327H428V347H417Z"/>

<path fill="#060c27" d="M177 396L204 380 226 380 259 351 292 356 319 345 347 356 408 348 454 329 512 337V442L471 427 425 427 389 405 336 394 304 398 266 386 212 404Z"/>
<path fill="#283d72" d="M180 395L204 380 228 381 218 390ZM226 382L259 351 284 355 251 364 255 374ZM289 362L319 345 351 359 322 354ZM347 371L414 345 438 342 397 373Z"/>
<path fill="#0c1130" d="M0 427L59 416 91 441 142 453 154 467 189 481 225 512H0ZM512 434L474 452 452 449 422 475 383 477 369 491 337 512H512Z"/>
<path fill="#265485" d="M16 426L57 416 89 441 48 429ZM84 445L141 453 156 468 117 461ZM367 492L382 476 423 474 410 480ZM431 468L452 449 478 450Z"/>
</svg>`;

// Rasterize at 3x and downsample before encoding for crisp fine lines at launcher sizes.
const render = `
import base64, json, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as session:
    browser = session.chromium.launch(headless=True)
    page = browser.new_page()
    src = "data:image/svg+xml;base64," + base64.b64encode(sys.stdin.buffer.read()).decode()
    result = page.evaluate("""async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return [512, 192, 180].map(size => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = size;
            const ctx = canvas.getContext("2d", {alpha:false});
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(image,0,0,size,size);
            return canvas.toDataURL("image/png").split(",")[1];
        });
    }""", src)
    browser.close()
    print(json.dumps(result))
`;
const files = ['app-512.png', 'app-192.png', 'apple-touch-icon.png'];
const icons = JSON.parse(execFileSync('python3', ['-c', render], { input: svg, maxBuffer: 4 * 1024 * 1024 }));
files.forEach((file, index) => writeFileSync(new URL('../public/' + file, import.meta.url), Buffer.from(icons[index], 'base64')));
