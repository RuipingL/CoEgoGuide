/* CoEgoGuide project page: interactions and charts. Every number is from the paper's tables. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const COL = { dog: 'var(--dog)', dog2: 'var(--dog-2)', hum: 'var(--hum)', hum2: 'var(--hum-2)', base: 'var(--base)', acc: 'var(--acc)' };

  /* ------------------------------------------------------------ pills helper */
  function pills(group, onPick) {
    const btns = $$('button', group);
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      onPick(b);
    }));
    return btns;
  }
  const pressed = group => $$('button', group).find(b => b.getAttribute('aria-pressed') === 'true');

  /* ------------------------------------------------------------ muted loops: play only while visible */
  const autoVids = $$('video[data-auto]');
  if (reduce) autoVids.forEach(v => { v.controls = true; });
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) { v.preload = 'auto'; const p = v.play(); if (p) p.catch(() => {}); }
      else v.pause();
    }), { threshold: 0.3 });
    autoVids.forEach(v => io.observe(v));
  }

  /* ------------------------------------------------------------ overview video chapters */
  const ov = $('ovVideo'), chap = $$('#chapters button');
  const chapT = chap.map(b => +b.dataset.t);
  chap.forEach(b => b.addEventListener('click', () => {
    ov.currentTime = +b.dataset.t;
    const p = ov.play(); if (p) p.catch(() => {});
  }));
  let curChap = -1;
  function markChap() {
    let i = 0;
    while (i + 1 < chapT.length && ov.currentTime >= chapT[i + 1] - 0.05) i++;
    if (i === curChap) return;
    curChap = i;
    chap.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  }
  ov.addEventListener('timeupdate', markChap); ov.addEventListener('seeked', markChap);
  markChap();

  /* ------------------------------------------------------------ recording platform */
  const PARTS = {
    phone: { side: 'hum', tag: 'Human view', name: 'iPhone 12 Pro', text: 'Chest-mounted for a stable, body-aligned view of what the handler sees. A phone, because users may already own one.',
      specs: ['RGB video 1920 × 1440, 30 Hz (median 28.9 Hz)', 'LiDAR depth 320 × 240, 30 Hz (median 26.3 Hz)', 'IMU at 50 Hz, plus GPS', 'Keeps its original full-resolution video'] },
    mount: { side: 'hum', tag: 'Human view', name: 'Chest mount', text: 'A chest harness holds the phone on the walker’s body, so the Human view turns with the torso, not the head, and looks over what the robot cannot see.',
      specs: ['Body-aligned viewpoint', 'No rigid transform to the robot is assumed: the two views move independently'] },
    d435i: { side: 'dog', tag: 'Dog view', name: 'Intel RealSense D435i', img: 'parts/d435i.webp', text: 'Forward-facing on the robot’s centreline. This is the Dog view.',
      specs: ['Aligned RGB-D, 640 × 480', '15 Hz (median 15.0 Hz)', '0.20 m ahead of and 0.01 m below the LiDAR'] },
    lidar: { side: 'dog', tag: 'Dog · geometry', name: 'Livox Mid-360', img: 'parts/lidar.webp', text: '360° LiDAR with a built-in IMU. FAST-LIVO2 LiDAR-inertial odometry gives the metric Dog-camera trajectory.',
      specs: ['10 Hz scans', 'IMU at 200 Hz', 'Mounted with a +13° pitch'] },
    joystick: { side: 'dog', tag: 'Control', name: 'Handle joystick', img: 'parts/joystick.webp', text: 'An ESP32-based joystick on the guide handle lets the walker steer the robot from their own view.',
      specs: ['Velocity and posture commands at 20 Hz over USB serial', 'Joystick states, commands and button events are logged'] },
    wlan: { side: 'dog', tag: 'Sync', name: 'Wi-Fi link', img: 'parts/wlan.webp', text: 'The robot’s onboard computer and the host laptop join the phone’s Wi-Fi hotspot, and the phone streams its sensors over it.',
      specs: ['Robot clock synchronized with chrony (median offset 0.2 ms)', '1 Hz robot-to-phone heartbeat for the phone clock', 'Median capture-time difference 34 ms'] },
    rtk: { side: 'dog', tag: 'Dog · position', name: 'u-blox ZED-F9P GNSS', img: 'parts/rtk.webp', text: 'RTK GNSS receiver with correction data delivered over NTRIP.',
      specs: ['1 Hz', 'Accurate GPS positions are not released; poses are given in session-local metric frames'] },
    go2: { side: 'dog', tag: 'Dog', name: 'Unitree Go2', text: 'The quadruped wears a Ruffwear UniFly guide-dog harness and handle that connect it to the walker.',
      specs: ['Robot state at 20 Hz', 'Sensor streams recorded onboard as ROS 2 bags'] }
  };
  const ORDER = ['phone', 'mount', 'd435i', 'lidar', 'joystick', 'wlan', 'rtk', 'go2'];
  const hots = $$('.hot');
  const list = $('partList');
  list.innerHTML = ORDER.map(k => `<button type="button" data-part="${k}" aria-pressed="false">${esc(PARTS[k].name)}</button>`).join('');
  function showPart(k) {
    const p = PARTS[k];
    $('partTag').textContent = p.tag;
    $('partTag').style.color = p.side === 'hum' ? 'var(--hum)' : 'var(--dog)';
    $('partName').textContent = p.name;
    $('partText').textContent = p.text;
    $('partSpecs').innerHTML = p.specs.map(s => `<li>${esc(s)}</li>`).join('');
    const box = $('partImg'), img = $('partPic');
    if (p.img) { img.src = 'static/img/' + p.img; img.alt = p.name; box.classList.remove('none'); }
    else { box.classList.add('none'); img.removeAttribute('src'); }
    hots.forEach(h => h.setAttribute('aria-pressed', String(h.dataset.part === k)));
    $$('button', list).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.part === k)));
  }
  hots.concat($$('button', list)).forEach(b => b.addEventListener('click', () => showPart(b.dataset.part)));
  showPart('phone');

  /* dataset scenarios (bars, synchronized video, 3-D view): static/js/scenes.js */

  const ACT = [['Walking forward', 78.5, 'var(--acc)'], ['Standing', 16.2, 'var(--base)'], ['Turning', 4.8, '#a6b3c4'], ['Rotating in place', 0.5, '#f0f4f8']];
  $('actStack').innerHTML = ACT.map(a => `<i style="width:${a[1]}%;background:${a[2]}" title="${a[0]} ${a[1]}%"></i>`).join('');
  $('actLegend').innerHTML = ACT.map(a => `<span><i style="background:${a[2]}"></i>${a[0]} <b class="num" style="color:var(--ink);font-weight:600">${a[1]}%</b></span>`).join('');

  /* ------------------------------------------------------------ chart primitives (SVG at real pixel width) */
  const charts = [];
  function chart(el, draw) {
    const c = { el, draw, w: 0 };
    c.render = () => { c.w = Math.max(280, el.clientWidth); el.innerHTML = draw(c.w); };
    charts.push(c); c.render();
    return c;
  }
  let rT = 0;
  new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => charts.forEach(c => { if (Math.abs(c.el.clientWidth - c.w) > 4) c.render(); }), 80); })
    .observe(document.body);
  const fmt = (v, d) => v.toFixed(d);
  const pct = (a, b) => ((b - a) / a * 100);

  // horizontal bars with sd whiskers; rows: {label, sub, v, sd, c, note, noteGood, bold}
  function barSVG(W, rows, o) {
    const lw = W < 420 ? 118 : (o.lw || 170), vw = o.vw || 118, rh = o.rh || 36, top = 6, gap = o.gap || [];
    let y = top;
    const ys = rows.map((r, i) => { const yy = y; y += rh + (gap.includes(i) ? 12 : 0); return yy; });
    const H = y + 22, x0 = lw, x1 = W - vw, max = o.max;
    const X = v => x0 + (x1 - x0) * v / max;
    let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}">`;
    const ticks = o.ticks || [0, max / 2, max];
    ticks.forEach(t => { s += `<line class="ch-grid" x1="${X(t)}" x2="${X(t)}" y1="${top - 4}" y2="${H - 18}"/><text class="ch-dim ch-num" x="${X(t)}" y="${H - 4}" font-size="11.5" text-anchor="middle">${o.tick ? o.tick(t) : t}</text>`; });
    rows.forEach((r, i) => {
      const yy = ys[i], bh = 14, by = yy + (rh - bh) / 2;
      s += `<text class="ch-txt" x="0" y="${by + (r.sub ? 4 : 11)}" font-size="13.5" font-weight="${r.bold ? 600 : 500}">${esc(r.label)}</text>`;
      if (r.sub) s += `<text class="ch-dim" x="0" y="${by + 19}" font-size="11.5">${esc(r.sub)}</text>`;
      const w = Math.max(1, X(r.v) - x0);
      s += `<rect x="${x0}" y="${by}" width="${w}" height="${bh}" rx="3" fill="${r.c}"><title>${esc(r.label)}${r.sub ? ' · ' + esc(r.sub) : ''}: ${fmt(r.v, o.dec)}${r.sd ? ' ± ' + fmt(r.sd, o.dec) : ''}${o.unit}</title></rect>`;
      let xe = X(r.v);
      if (r.sd) {
        const a = X(Math.max(0, r.v - r.sd)), b = X(r.v + r.sd); xe = b;
        s += `<line x1="${a}" x2="${b}" y1="${by + bh / 2}" y2="${by + bh / 2}" stroke="var(--ink)" stroke-opacity=".7" stroke-width="1.3"/><line x1="${b}" x2="${b}" y1="${by + 3}" y2="${by + bh - 3}" stroke="var(--ink)" stroke-opacity=".7" stroke-width="1.3"/>`;
      }
      s += `<text class="ch-txt ch-num" x="${xe + 7}" y="${by + 11}" font-size="13" font-weight="600">${fmt(r.v, o.dec)}${o.unitShort || ''}</text>`;
      if (r.note) {
        const tw = (fmt(r.v, o.dec) + (o.unitShort || '')).length * 7.6;
        s += `<text class="ch-num" x="${xe + 13 + tw}" y="${by + 11}" font-size="12" font-weight="600" fill="${r.noteGood ? 'var(--ok)' : r.noteGood === false ? 'var(--neg)' : 'var(--dim)'}">${esc(r.note)}</text>`;
      }
    });
    return s + '</svg>';
  }

  /* ------------------------------------------------------------ CoEgoNav, Table 1 */
  const MET = {
    ade: { name: 'ADE', unit: ' m', short: '', dec: 3, lower: true }, fde: { name: 'FDE', unit: ' m', short: '', dec: 3, lower: true },
    maoe: { name: 'MAOE', unit: '°', short: '°', dec: 2, lower: true }, aoe: { name: 'AOE(5)', unit: '°', short: '°', dec: 2, lower: true },
    arr: { name: 'Arrival', unit: '%', short: '%', dec: 1, lower: false }
  };
  const ROWS = [['Dog only', 'zero-shot', COL.base], ['Dog only', 'post-trained', COL.dog], ['Human + Dog', 'concat + linear', COL.hum], ['Human + Dog', 'gated fusion', COL.hum2]];
  const NAV = {
    nomad: { ade: [[1.039, .001], [.441, .058], [.389, .012], [.384, .022]], fde: [[1.886, .002], [.764, .096], [.676, .020], [.667, .040]],
      maoe: [[22.83, .05], [9.32, .69], [8.57, .12], [8.55, .44]], aoe: [[21.65, .05], [7.15, .69], [6.57, .13], [6.58, .48]], arr: [[67.1, 0], [71.0, .9], [70.6, 1.0], [71.2, 1.0]] },
    cw: { ade: [[.246, 0], [.215, .008], [.202, .005], [.203, .004]], fde: [[.406, 0], [.345, .012], [.325, .008], [.329, .008]],
      maoe: [[6.81, 0], [6.45, .05], [6.31, .03], [6.31, .03]], aoe: [[4.09, 0], [3.81, .04], [3.65, .05], [3.68, .05]], arr: [[92.7, 0], [93.3, .1], [93.2, .2], [93.2, .2]] }
  };
  function niceMax(v) { const e = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * e >= v) return m * e; return v; }
  function navDraw(model) {
    return W => {
      const mk = pressed($('navMetric')).dataset.m, M = MET[mk], d = NAV[model][mk];
      const max = mk === 'arr' ? 100 : niceMax(Math.max(...d.map(x => x[0] + x[1])) * 1.02);
      const rows = d.map((x, i) => {
        const r = { label: ROWS[i][0], sub: ROWS[i][1], v: x[0], sd: x[1], c: ROWS[i][2], bold: i >= 2 };
        if (i >= 2) {
          const base = d[1][0];
          if (mk === 'arr') { const dd = x[0] - base; r.note = (dd >= 0 ? '+' : '−') + Math.abs(dd).toFixed(1) + ' pts'; r.noteGood = Math.abs(dd) < 0.05 ? null : dd > 0; }
          else { const p = pct(base, x[0]); r.note = (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(1) + '%'; r.noteGood = p < 0; }
        }
        return r;
      });
      return barSVG(W, rows, { max, dec: M.dec, unit: M.unit, unitShort: M.short, ticks: [0, max / 2, max], tick: t => +t.toFixed(3) + M.short, gap: [0],
        aria: `${M.name} for ${model === 'nomad' ? 'NoMaD' : 'CityWalker'}; ${M.lower ? 'lower' : 'higher'} is better` })
        + `<p class="small dim" style="margin-top:4px">${M.name} ${M.lower ? '↓ lower is better' : '↑ higher is better'} · change vs Dog-only post-training</p>`;
    };
  }
  const navCharts = [chart($('navNomad'), navDraw('nomad')), chart($('navCw'), navDraw('cw'))];
  pills($('navMetric'), () => navCharts.forEach(c => c.render()));

  /* ------------------------------------------------------------ CoEgoQA explorer */
  const TASKS = {
    M1: { fam: 'past', name: 'Scene memory', n: 123, tiles: ['h', 'd', 'h', 'd'], times: ['−39 s', '−39 s', 'now', 'now'], info: 'Given: both views 39 s ago and now',
      q: 'In the earliest supplied scene, what was immediately behind the red-and-white temporary barrier on the right side of the walkway?',
      opts: ['A stack of paving stones', 'A planted hedge', 'A row of bicycles', 'A row of refuse bins'], ok: 2 },
    M2: { fam: 'past', name: 'Route and action memory', n: 284, tiles: ['h', 'd', 'h', 'd'], times: ['−6 s', '−6 s', 'now', 'now'], info: 'Given: both views 6 s ago and now',
      q: 'When the robot reached the paved junction beside the red upright fixture and the short wooden posts, what did it do?',
      opts: ['Turned right', 'Stopped', 'Turned left', 'Walked straight on'], ok: 0 },
    M3: { fam: 'past', name: 'Landmark memory', n: 118, tiles: ['h', 'd', 'h', 'd'], times: ['−40 s', '−40 s', 'now', 'now'], info: 'Given: both views 40 s ago and now',
      q: 'Which landmark was immediately beside the right edge of the path in the earliest supplied scene?',
      opts: ['A bicycle rack', 'A seating bench', 'A large planter', 'A freestanding noticeboard'], ok: 1 },
    M4: { fam: 'past', name: 'Action-anchored scene memory', n: 248, tiles: ['h', 'd', 'h', 'd'], times: ['−15 s', '−15 s', 'now', 'now'], info: 'Given: both views 15 s ago and now',
      q: 'Right after the robot turned right, which of these was beside the path?',
      opts: ['A grey bollard with a reflective band', 'A white construction barrier with red panels', 'A wire-mesh fence with metal posts', 'A wooden bench with a metal frame'], ok: 1 },
    S1: { fam: 'present', name: 'Scene and object understanding', n: 136, tiles: ['h', 'd'], times: ['now', 'now'], info: 'Given: the current pair',
      q: 'What is the large freestanding object beside the curb in the foreground?',
      opts: ['A notice board in a metal frame', 'A utility cabinet', 'A bicycle parking rack', 'A wheeled rubbish bin'], ok: 0 },
    S2: { fam: 'present', name: 'Spatial relations and approximate measures', n: 318, tiles: ['h', 'd'], times: ['now', 'now'], info: 'Given: the current pair',
      q: 'Approximately how far horizontally is the base of the dark pole beside the bicycles from the current observation area?',
      opts: ['Under 3 m', '5–8 m', 'Over 8 m', '3–5 m'], ok: 0 },
    C1: { fam: 'present', name: 'Cross-view correspondence', n: 200, tiles: ['d', 'h', 'h', 'h', 'h'], times: ['query', '1', '2', '3', '4'], pick: 4, info: 'Given: one Dog frame and four Human candidates',
      q: 'Which Phone candidate matches the scene shown in the Go2 query frame?',
      opts: ['Phone candidate 1', 'Phone candidate 3', 'Phone candidate 2', 'Phone candidate 4'], ok: 3 },
    F1: { fam: 'future', name: 'Landmark order along a given route', n: 280, tiles: ['h', 'd', 'h', 'd'], times: ['now', 'now', '+22 s', '+22 s'], withheld: [2, 3], info: 'Given: the current pair only; dashed frames are withheld',
      q: 'If the robot continues straight along this footpath, in which order will it pass (1) the rectangular metal access cover in the pavement, (2) the thick concrete pole beside the kerb ahead, and (3) the flat entrance canopy projecting from the building on the left?',
      opts: ['2 → 3 → 1', '3 → 1 → 2', '1 → 3 → 2', '2 → 1 → 3'], ok: 2 },
    F2: { fam: 'future', name: 'Goal-directed local route planning', n: 153, tiles: ['h', 'd', 'h', 'd'], times: ['now', 'now', '+3 s', '+3 s'], withheld: [2, 3], info: 'Given: the current pair only; dashed frames are withheld',
      q: 'I want to go into the building ahead. Relative to the robot’s current heading, how do I get to the nearest entrance?',
      opts: ['Walk about 15 m ahead; it is on the left', 'Walk about 6 m ahead; it is on the left', 'Walk about 6 m ahead; it is on the right', 'Walk about 15 m ahead; it is on the right'], ok: 2 },
    F3: { fam: 'future', name: 'Next action and its cause', n: 181, tiles: ['h', 'd', 'h', 'd'], times: ['now', 'now', '+4 s', '+4 s'], withheld: [2, 3], info: 'Given: the current pair only; dashed frames are withheld',
      q: 'The robot is guiding the walker to a bus stop. What will the robot do in the next few seconds, and why?',
      opts: ['Keep waiting: the pedestrian light is still red', 'Start walking: the pedestrian light has turned green', 'Start walking: no traffic is coming at the crossing', 'Stay stopped: it has reached where the walker wanted to go'], ok: 1 }
  };
  const CODES = Object.keys(TASKS);
  const FAM = { past: 'Past', present: 'Present', future: 'Future' };
  const qaBtns = $$('#qaTime button');
  function showQA(code) {
    const T = TASKS[code];
    qaBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.q === code)));
    $$('#qaTime .fam').forEach(f => f.classList.toggle('on', f.dataset.fam === T.fam));
    const tiles = $('qaTiles');
    tiles.className = 'qa-tiles' + (T.tiles.length === 5 ? ' five' : T.tiles.length === 2 ? ' two' : '');
    tiles.innerHTML = T.tiles.map((k, i) => {
      const w = T.withheld && T.withheld.includes(i), pick = T.pick === i;
      const who = k === 'h' ? 'Human' : 'Dog', when = T.times[i];
      const alt = code === 'C1' ? (i ? `Human candidate ${when}` : 'Dog query frame') : `${who} view, ${when === 'now' ? 'current frame' : when}`;
      const cap = w ? 'Withheld' : pick ? 'Correct match' : '';
      return `<figure class="${k}${w ? ' w' : ''}${pick ? ' pick' : ''}"><img src="static/img/qa/${code}_${i}.webp" alt="${esc(alt)}" loading="lazy" width="332" height="250">${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
    }).join('');
    $('qaName').textContent = `${code} · ${FAM[T.fam]} · ${T.name}`;
    $('qaInfo').textContent = `${T.info} · ${T.n} questions`;
    $('qaText').textContent = T.q;
    $('qaOpts').innerHTML = T.opts.map((o, i) => `<li class="${i === T.ok ? 'ok' : ''}"><b>${'ABCD'[i]}</b>${esc(o)}</li>`).join('');
  }
  qaBtns.forEach(b => b.addEventListener('click', () => showQA(b.dataset.q)));
  showQA('M1');

  /* ------------------------------------------------------------ CoEgoQA accuracy, Table 2 (dumbbells) */
  const QA = [ // [name, text, dog, human+dog], each: M1 M2 M3 M4 S1 S2 C1 F1 F2 F3 Mean
    ['Gemini-3.1-Flash-Lite', [22.8, 32.0, 26.3, 29.8, 22.8, 36.8, 24.5, 36.1, 28.8, 32.0, 29.2], [54.5, 43.0, 41.5, 68.1, 63.2, 40.6, 23.5, 47.1, 52.3, 55.8, 49.0], [76.4, 40.5, 74.6, 73.0, 80.9, 49.7, 60.5, 47.1, 58.8, 54.7, 61.6]],
    ['Qwen3.5-9B', [16.3, 25.7, 14.4, 30.2, 21.3, 36.2, 20.0, 32.1, 23.5, 26.0, 24.6], [44.7, 46.8, 44.1, 68.5, 56.6, 42.1, 19.0, 38.6, 44.4, 40.3, 44.5], [69.1, 41.9, 71.2, 77.8, 75.7, 43.4, 29.0, 51.4, 50.3, 44.2, 55.4]],
    ['Gemma-4-12B', [22.0, 26.1, 16.9, 23.4, 26.5, 33.6, 20.5, 34.6, 29.4, 30.4, 26.3], [32.5, 34.5, 34.7, 60.5, 52.9, 39.9, 21.0, 41.8, 35.9, 37.6, 39.1], [53.7, 31.3, 60.2, 66.5, 75.0, 40.3, 49.0, 50.0, 38.6, 52.5, 51.7]],
    ['Qwen3-VL-8B', [12.2, 26.4, 16.9, 31.0, 21.3, 25.8, 21.5, 31.8, 24.2, 35.9, 24.7], [25.2, 33.8, 29.7, 68.1, 49.3, 39.3, 20.5, 38.6, 32.7, 41.4, 37.9], [52.8, 35.2, 60.2, 79.0, 66.2, 46.2, 39.0, 45.7, 38.6, 51.9, 51.5]],
    ['InternVL3.5-8B', [11.4, 22.2, 13.6, 30.6, 16.9, 32.1, 21.5, 30.4, 31.4, 29.3, 23.9], [26.0, 35.6, 31.4, 67.3, 46.3, 30.8, 22.5, 34.3, 32.7, 33.1, 36.0], [38.2, 32.7, 53.4, 75.0, 58.1, 35.2, 37.0, 38.6, 41.8, 37.0, 44.7]],
    ['MiniCPM-V-4.5', [21.1, 16.5, 21.2, 37.5, 30.9, 26.7, 23.5, 29.3, 26.1, 23.2, 25.6], [26.0, 32.4, 28.8, 59.7, 49.3, 31.1, 19.5, 31.8, 41.2, 45.3, 36.5], [40.7, 34.9, 43.2, 62.1, 66.9, 36.5, 27.0, 37.5, 43.1, 45.9, 43.8]],
    ['Molmo2-8B', [13.8, 23.6, 16.1, 35.9, 22.1, 24.2, 18.5, 23.2, 26.1, 28.7, 23.2], [26.0, 30.3, 32.2, 69.8, 52.9, 31.8, 23.0, 25.0, 33.3, 34.3, 35.9], [35.0, 27.8, 42.4, 75.0, 64.0, 34.3, 34.0, 31.8, 40.5, 47.0, 43.2]]
  ];
  const HUMAN = [95.0, 90.0, 100.0, 88.3, 88.3, 71.7, 91.7, 90.0, 96.7, 91.7, 90.3];
  const KEYS = CODES.concat(['Mean']);
  const qaPills = $('qaMetric');
  qaPills.innerHTML = `<button type="button" aria-pressed="true" data-i="10">Mean</button><span class="sep"></span>`
    + CODES.map((c, i) => `<button type="button" aria-pressed="false" data-i="${i}" title="${esc(TASKS[c].name)}">${c}</button>${i === 3 || i === 6 ? '<span class="sep"></span>' : ''}`).join('');
  const qa = chart($('qaChart'), W => {
    const i = +pressed(qaPills).dataset.i, narrow = W < 560;
    const lw = narrow ? 112 : 190, rw = narrow ? 48 : 120, rh = 40, top = 30, H = top + QA.length * rh + 26;
    const x0 = lw, x1 = W - rw, X = v => x0 + (x1 - x0) * v / 100;
    let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="CoEgoQA accuracy for ${KEYS[i]}: text only, Dog only and Human + Dog for seven models">`;
    (narrow ? [0, 50, 100] : [0, 25, 50, 75, 100]).forEach(t => { s += `<line class="ch-grid" x1="${X(t)}" x2="${X(t)}" y1="${top - 6}" y2="${H - 20}"/><text class="ch-dim ch-num" x="${X(t)}" y="${H - 5}" font-size="11.5" text-anchor="middle">${t}%</text>`; });
    if (!narrow) s += `<text class="ch-dim" x="${X(25) + 4}" y="${top - 12}" font-size="11">chance</text>`;
    const hu = HUMAN[i];
    s += `<line x1="${X(hu)}" x2="${X(hu)}" y1="${top - 6}" y2="${H - 20}" stroke="var(--muted)" stroke-dasharray="4 4" stroke-width="1.3"/><text class="ch-mut ch-num" x="${X(hu) - 4}" y="${top - 12}" font-size="11.5" text-anchor="end" font-weight="600">Human ${hu.toFixed(1)}</text>`;
    s += `<text class="ch-dim" x="${W}" y="${top - 12}" font-size="11.5" text-anchor="end">${narrow ? 'gain' : 'Dog → Human + Dog'}</text>`;
    QA.forEach((m, r) => {
      const y = top + r * rh + rh / 2, t = m[1][i], d = m[2][i], h = m[3][i], g = h - d, good = g >= 0;
      s += `<text class="ch-txt" x="0" y="${y + 4.5}" font-size="${narrow ? 11.5 : 13.5}" font-weight="500">${esc(narrow ? m[0].replace('-Flash-Lite', ' Flash-Lite') : m[0])}</text>`;
      s += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/>`;
      s += `<line x1="${X(d)}" x2="${X(h)}" y1="${y}" y2="${y}" stroke="${good ? 'var(--hum)' : 'var(--neg)'}" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>`;
      s += `<circle cx="${X(t)}" cy="${y}" r="5" fill="var(--panel)" stroke="var(--dim)" stroke-width="2.2"><title>${esc(m[0])} · Text only: ${t.toFixed(1)}%</title></circle>`;
      s += `<circle cx="${X(d)}" cy="${y}" r="6.5" fill="var(--dog)" stroke="var(--panel)" stroke-width="1.5"><title>${esc(m[0])} · Dog only: ${d.toFixed(1)}%</title></circle>`;
      s += `<circle cx="${X(h)}" cy="${y}" r="6.5" fill="var(--hum)" stroke="var(--panel)" stroke-width="1.5"><title>${esc(m[0])} · Human + Dog: ${h.toFixed(1)}%</title></circle>`;
      s += `<text class="ch-num" x="${W}" y="${y + (narrow ? 4.5 : 0)}" font-size="13.5" font-weight="600" text-anchor="end" fill="${good ? 'var(--ok)' : 'var(--neg)'}">${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}</text>`;
      if (!narrow) s += `<text class="ch-dim ch-num" x="${W}" y="${y + 14}" font-size="11.5" text-anchor="end">${d.toFixed(1)} → ${h.toFixed(1)}</text>`;
    });
    return s + '</svg>';
  });
  pills(qaPills, () => qa.render());

  /* ------------------------------------------------------------ BibTeX */
  const cb = $('copyBib');
  cb.addEventListener('click', async () => {
    const txt = $('bibtex').textContent, lab = cb.querySelector('span');
    try { await navigator.clipboard.writeText(txt); lab.textContent = 'Copied'; }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('bibtex')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); lab.textContent = 'Press Ctrl+C to copy'; }
    setTimeout(() => { lab.textContent = 'Copy BibTeX'; }, 2200);
  });
})();
