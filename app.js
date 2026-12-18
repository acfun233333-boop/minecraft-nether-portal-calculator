(() => {
  const RAW_LANG = (document.documentElement.lang || 'en').toLowerCase();
  const LANG = RAW_LANG.startsWith('zh') ? 'zh' : RAW_LANG.slice(0, 2);
  const I18N = {
    en: {
      ow2n: 'Build Your Matching Nether Portal At',
      n2ow: 'Build Your Matching Overworld Portal At',
      roofWarnBedrock: 'Bedrock Edition blocks building above Y=128 on the Nether roof! Build safely at Y=115–120 (or match your Overworld Y between 1 and 120).',
      roofOkJava: 'Java Edition allows Nether Roof highways at Y=128+. To link cleanly down to an Overworld portal, ensure no lower Nether portal is closer in 3D Euclidean distance.',
      ySafe: 'Safe 3D linking window: ±16 Nether blocks (±128 Overworld blocks). Keep Y-levels matched for multi-story bases.',
      copied: 'Copied exact portal coordinates to clipboard!',
      shared: 'Shareable portal link copied to clipboard!',
      noConflict: 'All portals link cleanly! Zero cross-link hijacks detected across your Nether hub.',
      conflictPrefix: 'Cross-Link Hijack Detected:',
      hijackMsg: (a, b, dActual, dIdeal, fix) => `Entering "${a}" (OW) searches Nether at (${fix.x}, ${fix.y}, ${fix.z}) — but "${b}" is closer (${dActual} vs ${dIdeal} blocks) and will hijack it! Move "${a}" Nether portal to (${fix.x}, ${fix.y}, ${fix.z}).`,
      okRow: (name, d) => `✓ "${name}" links cleanly (3D offset: ${d} blocks).`,
      owDist: (n) => `${n.toLocaleString()} Overworld blocks`,
      nDist: (n) => `${n.toLocaleString()} Nether blocks (8:1)`,
      sec: 'sec', min: 'min', stacks: 'stacks', shulkers: 'Shulkers',
    },
    zh: {
      ow2n: '对应下界传送门最佳坐标',
      n2ow: '对应主世界传送门最佳坐标',
      roofWarnBedrock: '基岩版（Bedrock）下界基岩顶层（Y=128 以上）无法放置方块！请建在安全的 Y=115–120（或主世界对应的 Y=1–120）。',
      roofOkJava: 'Java 版支持在 Y=128+ 下界顶层修建高速枢纽；注意下方若已有较近的传送门，3D 欧氏距离可能导致串链。',
      ySafe: '安全 3D 链接窗口：下界 ±16 格（主世界 ±128 格）。多层/地下基地请尽量保持 Y 高度一致。',
      copied: '已复制精确传送门坐标！',
      shared: '已复制可分享的坐标链接！',
      noConflict: '所有传送门均正常独立链接，未检测到任何串链/劫持冲突！',
      conflictPrefix: '检测到传送门串链（劫持）冲突：',
      hijackMsg: (a, b, dActual, dIdeal, fix) => `从主世界「${a}」进入下界会搜索 (${fix.x}, ${fix.y}, ${fix.z})，但「${b}」更近（距离 ${dActual} vs ${dIdeal} 格）会劫持它！请将「${a}」下界门移至 (${fix.x}, ${fix.y}, ${fix.z})。`,
      okRow: (name, d) => `✓ 「${name}」链接正常（3D 偏差：${d} 格）。`,
      owDist: (n) => `主世界距离 ${n.toLocaleString()} 格`,
      nDist: (n) => `下界隧道 ${n.toLocaleString()} 格（8:1 缩短）`,
      sec: '秒', min: '分', stacks: '组', shulkers: '潜影盒',
    },
    ja: {
      ow2n: '対応するネザーゲートの最適座標',
      n2ow: '対応するオーバーワールド側ゲートの最適座標',
      roofWarnBedrock: '統合版（Bedrock）ではネザー岩盤上（Y=128以上）に建築できません！安全な Y=115〜120（または Y=1〜120）に設置してください。',
      roofOkJava: 'Java版はY=128以上のネザー岩盤上ハイウェイに対応。下の階層に別ゲートがあると3D距離で吸われるためY座標差に注意。',
      ySafe: '安全な3Dリンク範囲：ネザー側 ±16ブロック（通常世界 ±128ブロック）。地下・地上ベースはY座標も合わせましょう。',
      copied: 'ゲート座標をクリップボードにコピーしました！',
      shared: '共有リンクをコピーしました！',
      noConflict: '全ゲートが正常にリンクします！混線（串リンク）は検出されませんでした。',
      conflictPrefix: '混線（別ゲートへの誤リンク）を検出：',
      hijackMsg: (a, b, dActual, dIdeal, fix) => `「${a}」からネザーに入ると (${fix.x}, ${fix.y}, ${fix.z}) 付近を探しますが、「${b}」の方が近く（距離 ${dActual} vs ${dIdeal}）横取りされます！ネザー側を (${fix.x}, ${fix.y}, ${fix.z}) に移動してください。`,
      okRow: (name, d) => `✓ 「${name}」正常リンク（3D誤差 ${d} ブロック）`,
      owDist: (n) => `オーバーワールド ${n.toLocaleString()} ブロック`,
      nDist: (n) => `ネザー ${n.toLocaleString()} ブロック（1/8短縮）`,
      sec: '秒', min: '分', stacks: 'スタック', shulkers: 'シュルカー',
    },
    es: {
      ow2n: 'Construye Tu Portal del Nether Exacto En',
      n2ow: 'Construye Tu Portal del Overworld Exacto En',
      roofWarnBedrock: '¡Minecraft Bedrock bloquea construir sobre Y=128 en el techo del Nether! Construye en Y=115–120 (entre Y=1 y 120).',
      roofOkJava: 'Java Edition permite autopistas en el techo del Nether (Y=128+). Evita portales inferiores más cercanos en distancia 3D.',
      ySafe: 'Ventana de enlace 3D segura: ±16 bloques en el Nether (±128 en el Overworld). Iguala la altura Y para bases cercanas.',
      copied: '¡Coordenadas del portal copiadas!',
      shared: '¡Enlace compartible copiado!',
      noConflict: '¡Todos los portales enlazan sin conflictos ni cruces!',
      conflictPrefix: 'Conflicto de Enlace Detectado:',
      hijackMsg: (a, b, dActual, dIdeal, fix) => `Al entrar en "${a}", el juego busca (${fix.x}, ${fix.y}, ${fix.z}), pero "${b}" está más cerca (${dActual} vs ${dIdeal}) y secuestra el enlace. Mueve "${a}" en el Nether a (${fix.x}, ${fix.y}, ${fix.z}).`,
      okRow: (name, d) => `✓ "${name}" enlaza perfecto (desviación 3D: ${d} bloques).`,
      owDist: (n) => `${n.toLocaleString()} bloques Overworld`,
      nDist: (n) => `${n.toLocaleString()} bloques Nether (8:1)`,
      sec: 'seg', min: 'min', stacks: 'stacks', shulkers: 'Shulkers',
    },
    pt: {
      ow2n: 'Construa Seu Portal do Nether Exato Em',
      n2ow: 'Construa Seu Portal do Overworld Exato Em',
      roofWarnBedrock: 'O Minecraft Bedrock bloqueia construções acima de Y=128 no teto do Nether! Construa em Y=115–120.',
      roofOkJava: 'O Java Edition permite rodovias no teto do Nether (Y=128+). Evite portais inferiores mais próximos em distância 3D.',
      ySafe: 'Janela de link 3D segura: ±16 blocos no Nether (±128 no Overworld). Alinhe a coordenada Y em bases próximas.',
      copied: 'Coordenadas do portal copiadas!',
      shared: 'Link compartilhável copiado!',
      noConflict: 'Todos os portais conectam corretamente! Zero conflitos detectados.',
      conflictPrefix: 'Conflito de Portal Detectado:',
      hijackMsg: (a, b, dActual, dIdeal, fix) => `Entrar em "${a}" busca (${fix.x}, ${fix.y}, ${fix.z}) no Nether, mas "${b}" está mais perto (${dActual} vs ${dIdeal}) e rouba o link! Mova "${a}" no Nether para (${fix.x}, ${fix.y}, ${fix.z}).`,
      okRow: (name, d) => `✓ "${name}" conectado corretamente (erro 3D: ${d} blocos).`,
      owDist: (n) => `${n.toLocaleString()} blocos Overworld`,
      nDist: (n) => `${n.toLocaleString()} blocos Nether (8:1)`,
      sec: 'seg', min: 'min', stacks: 'packs', shulkers: 'Shulkers',
    }
  };
  const T = I18N[LANG] || I18N.en;

  let mode = 'convert';
  let dir = 'ow2n';
  let edition = 'java';
  let icePattern = 'alt'; // 'alt' = every 2nd block (50% ice saver), 'solid' = full lane

  let portals = [
    { name: 'Main Base', ox: 0, oy: 64, oz: 0, nx: 0, ny: 64, nz: 0 },
    { name: 'Villager Hall', ox: 120, oy: 64, oz: -80, nx: 4, ny: 64, nz: -2 },
    { name: 'End Stronghold', ox: 1440, oy: 32, oz: -960, nx: 180, ny: 32, nz: -120 }
  ];

  const $ = (id) => document.getElementById(id);
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

  function fmtTime(seconds) {
    if (seconds < 60) return `${seconds.toFixed(1)} ${T.sec}`;
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m} ${T.min} ${s} ${T.sec}`;
  }

  function updateConverter() {
    const x = Math.trunc(num($('inX')?.value, 0));
    const y = Math.trunc(num($('inY')?.value, 64));
    const z = Math.trunc(num($('inZ')?.value, 0));
    let outX, outY, outZ, searchRadius;
    if (dir === 'ow2n') {
      outX = Math.floor(x / 8);
      outZ = Math.floor(z / 8);
      outY = edition === 'bedrock' ? Math.max(1, Math.min(120, y)) : Math.max(1, Math.min(255, y));
      searchRadius = '±16 Nether blocks';
      if ($('resKicker')) $('resKicker').textContent = T.ow2n;
    } else {
      outX = x * 8;
      outZ = z * 8;
      outY = Math.max(-60, Math.min(319, y));
      searchRadius = '±128 Overworld blocks';
      if ($('resKicker')) $('resKicker').textContent = T.n2ow;
    }
    if ($('resMain')) $('resMain').textContent = `X: ${outX}   Y: ${outY}   Z: ${outZ}`;
    if ($('resSub')) {
      const fromLbl = dir === 'ow2n' ? `Overworld (${x}, ${y}, ${z})` : `Nether (${x}, ${y}, ${z})`;
      const toLbl = dir === 'ow2n' ? `Nether (${outX}, ${outY}, ${outZ})` : `Overworld (${outX}, ${outY}, ${outZ})`;
      $('resSub').textContent = `${fromLbl}  →  ${toLbl}  ·  ${edition === 'java' ? 'Java 1.21+' : 'Bedrock 1.21+'}`;
    }
    if ($('statWindow')) $('statWindow').textContent = searchRadius;
    if ($('statExact')) $('statExact').textContent = dir === 'ow2n' ? `${(x/8).toFixed(2)}, ${(z/8).toFixed(2)}` : `${x*8}, ${z*8}`;
    if ($('statTp')) $('statTp').textContent = `/tp @s ${outX} ${outY} ${outZ}`;
    if ($('statDist')) {
      const d = Math.round(Math.hypot(x, z));
      $('statDist').textContent = dir === 'ow2n' ? `${Math.round(d/8)} Nether (${d} OW)` : `${d*8} OW (${d} Nether)`;
    }
    const alertBox = $('convAlert');
    if (alertBox) {
      if (edition === 'bedrock' && ((dir === 'ow2n' && y >= 124) || (dir === 'n2ow' && y >= 124))) {
        alertBox.className = 'alert-box alert-danger';
        alertBox.textContent = '⚠️ ' + T.roofWarnBedrock;
      } else if (edition === 'java' && y >= 128) {
        alertBox.className = 'alert-box alert-warn';
        alertBox.textContent = 'ℹ️ ' + T.roofOkJava;
      } else {
        alertBox.className = 'alert-box alert-ok';
        alertBox.textContent = '✓ ' + T.ySafe;
      }
    }
  }

  function renderPortals() {
    const list = $('portalList');
    if (!list) return;
    list.innerHTML = '';
    portals.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'portal-row';
      row.innerHTML = `
        <input class="input" data-k="name" data-i="${idx}" value="${p.name.replace(/"/g,'&quot;')}" aria-label="Portal name">
        <input class="input" type="number" data-k="ox" data-i="${idx}" value="${p.ox}" aria-label="Overworld X">
        <input class="input" type="number" data-k="oy" data-i="${idx}" value="${p.oy}" aria-label="Overworld Y">
        <input class="input" type="number" data-k="oz" data-i="${idx}" value="${p.oz}" aria-label="Overworld Z">
        <span style="text-align:center;color:var(--muted)">→</span>
        <input class="input" type="number" data-k="nx" data-i="${idx}" value="${p.nx}" aria-label="Nether X">
        <input class="input" type="number" data-k="ny" data-i="${idx}" value="${p.ny}" aria-label="Nether Y">
        <input class="input" type="number" data-k="nz" data-i="${idx}" value="${p.nz}" aria-label="Nether Z">
        <button type="button" class="btn-secondary btn-sm" data-del="${idx}" title="Remove">✕</button>
      `;
      list.appendChild(row);
    });
    list.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.i);
        const k = inp.dataset.k;
        portals[i][k] = k === 'name' ? inp.value : Math.trunc(num(inp.value, 0));
        runDebugger();
      });
    });
    list.querySelectorAll('button[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (portals.length <= 2) return;
        portals.splice(Number(btn.dataset.del), 1);
        renderPortals();
        runDebugger();
      });
    });
    runDebugger();
  }

  function runDebugger() {
    const out = $('debugResults');
    if (!out) return;
    const issues = [];
    const lines = [];
    portals.forEach((p, idx) => {
      const ideal = { x: Math.floor(p.ox / 8), y: Math.max(1, Math.min(120, p.oy)), z: Math.floor(p.oz / 8) };
      let bestIdx = -1;
      let bestDist = Infinity;
      portals.forEach((cand, j) => {
        // Minecraft searches ±16 blocks horizontally in Nether (128 in OW)
        if (Math.abs(cand.nx - ideal.x) <= 16 && Math.abs(cand.nz - ideal.z) <= 16) {
          const d = Math.hypot(cand.nx - ideal.x, cand.ny - ideal.y, cand.nz - ideal.z);
          if (d < bestDist) { bestDist = d; bestIdx = j; }
        }
      });
      const ownDist = Math.hypot(p.nx - ideal.x, p.ny - ideal.y, p.nz - ideal.z);
      if (bestIdx !== -1 && bestIdx !== idx) {
        issues.push(T.hijackMsg(p.name, portals[bestIdx].name, bestDist.toFixed(1), ownDist.toFixed(1), ideal));
      } else {
        lines.push(T.okRow(p.name, ownDist.toFixed(1)));
      }
    });
    if (issues.length === 0) {
      out.innerHTML = `<div class="alert-box alert-ok"><strong>${T.noConflict}</strong><div style="margin-top:6px">${lines.join('<br>')}</div></div>`;
    } else {
      out.innerHTML = `<div class="alert-box alert-danger"><strong>⚠️ ${T.conflictPrefix}</strong><div style="margin-top:6px">${issues.join('<br><br>')}</div></div>`
        + (lines.length ? `<div class="alert-box alert-ok">${lines.join('<br>')}</div>` : '');
    }
  }

  function updateHighway() {
    const x1 = num($('hwX1')?.value, 0), z1 = num($('hwZ1')?.value, 0);
    const x2 = num($('hwX2')?.value, 8000), z2 = num($('hwZ2')?.value, 0);
    const owEuclid = Math.hypot(x2 - x1, z2 - z1);
    const nx1 = Math.floor(x1 / 8), nz1 = Math.floor(z1 / 8);
    const nx2 = Math.floor(x2 / 8), nz2 = Math.floor(z2 / 8);
    // Ice highways usually run Manhattan (L-shaped along X then Z)
    const nManhattan = Math.abs(nx2 - nx1) + Math.abs(nz2 - nz1);
    const nEuclid = Math.hypot(nx2 - nx1, nz2 - nz1);
    const iceBlocks = icePattern === 'alt' ? Math.ceil(nManhattan / 2) : nManhattan;
    const stacks = Math.ceil(iceBlocks / 64);
    const shulkers = (stacks / 27).toFixed(2);
    const blueSec = nManhattan / 72.73;
    const packedSec = nManhattan / 40.0;
    const elytraSec = nEuclid / 33.5;

    if ($('hwMain')) $('hwMain').textContent = `${nManhattan.toLocaleString()} blocks (${nx1},${nz1} → ${nx2},${nz2})`;
    if ($('hwSub')) $('hwSub').textContent = `${T.owDist(Math.round(owEuclid))}  →  ${T.nDist(nManhattan)}`;
    if ($('hwBlueTime')) $('hwBlueTime').textContent = fmtTime(blueSec);
    if ($('hwPackedTime')) $('hwPackedTime').textContent = fmtTime(packedSec);
    if ($('hwIceCount')) $('hwIceCount').textContent = `${iceBlocks.toLocaleString()} (${stacks} ${T.stacks} / ${shulkers} ${T.shulkers})`;
    if ($('hwElytraTime')) $('hwElytraTime').textContent = fmtTime(elytraSec);
  }

  function setMode(m) {
    mode = m;
    document.querySelectorAll('.mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    ['panelConvert', 'panelDebug', 'panelHighway'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle('hidden',
        (id === 'panelConvert' && m !== 'convert') ||
        (id === 'panelDebug' && m !== 'debug') ||
        (id === 'panelHighway' && m !== 'highway')
      );
    });
    if (m === 'convert') updateConverter();
    if (m === 'debug') renderPortals();
    if (m === 'highway') updateHighway();
  }

  document.querySelectorAll('.mode-tab').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
    dir = b.dataset.dir;
    document.querySelectorAll('[data-dir]').forEach((x) => x.classList.toggle('active', x.dataset.dir === dir));
    updateConverter();
  }));
  document.querySelectorAll('[data-ed]').forEach((b) => b.addEventListener('click', () => {
    edition = b.dataset.ed;
    document.querySelectorAll('[data-ed]').forEach((x) => x.classList.toggle('active', x.dataset.ed === edition));
    updateConverter();
  }));
  document.querySelectorAll('[data-ice]').forEach((b) => b.addEventListener('click', () => {
    icePattern = b.dataset.ice;
    document.querySelectorAll('[data-ice]').forEach((x) => x.classList.toggle('active', x.dataset.ice === icePattern));
    updateHighway();
  }));
  ['inX', 'inY', 'inZ'].forEach((id) => $(id)?.addEventListener('input', updateConverter));
  ['hwX1', 'hwZ1', 'hwX2', 'hwZ2'].forEach((id) => $(id)?.addEventListener('input', updateHighway));

  document.querySelectorAll('.preset-btn[data-ow]').forEach((btn) => btn.addEventListener('click', () => {
    const [x, y, z] = btn.dataset.ow.split(',').map(Number);
    dir = 'ow2n';
    document.querySelectorAll('[data-dir]').forEach((xBtn) => xBtn.classList.toggle('active', xBtn.dataset.dir === 'ow2n'));
    if ($('inX')) $('inX').value = x;
    if ($('inY')) $('inY').value = y;
    if ($('inZ')) $('inZ').value = z;
    setMode('convert');
  }));

  $('addPortalBtn')?.addEventListener('click', () => {
    if (portals.length >= 8) return;
    const n = portals.length + 1;
    const ox = n * 400, oz = n * -200;
    portals.push({ name: `Portal #${n}`, ox, oy: 64, oz, nx: Math.floor(ox / 8), ny: 64, nz: Math.floor(oz / 8) });
    renderPortals();
  });

  $('autoFixBtn')?.addEventListener('click', () => {
    portals.forEach((p) => {
      p.nx = Math.floor(p.ox / 8);
      p.ny = Math.max(1, Math.min(120, p.oy));
      p.nz = Math.floor(p.oz / 8);
    });
    renderPortals();
  });

  const toast = (msg) => {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    setTimeout(() => { if (t.textContent === msg) t.textContent = ''; }, 3000);
  };

  $('copyBtn')?.addEventListener('click', () => {
    const txt = `${$('resMain')?.textContent || ''} (${$('resSub')?.textContent || ''})`;
    navigator.clipboard?.writeText(txt);
    toast(T.copied);
  });

  $('shareBtn')?.addEventListener('click', () => {
    const u = new URL(location.href);
    u.searchParams.set('x', $('inX')?.value || '0');
    u.searchParams.set('y', $('inY')?.value || '64');
    u.searchParams.set('z', $('inZ')?.value || '0');
    u.searchParams.set('dir', dir);
    u.searchParams.set('ed', edition);
    navigator.clipboard?.writeText(u.toString());
    toast(T.shared);
  });

  // Load query params
  const qs = new URLSearchParams(location.search);
  if (qs.has('x') && $('inX')) $('inX').value = qs.get('x');
  if (qs.has('y') && $('inY')) $('inY').value = qs.get('y');
  if (qs.has('z') && $('inZ')) $('inZ').value = qs.get('z');
  if (qs.get('dir') === 'n2ow') dir = 'n2ow';
  if (qs.get('ed') === 'bedrock') edition = 'bedrock';
  if (qs.get('mode')) mode = qs.get('mode');
  document.querySelectorAll('[data-dir]').forEach((x) => x.classList.toggle('active', x.dataset.dir === dir));
  document.querySelectorAll('[data-ed]').forEach((x) => x.classList.toggle('active', x.dataset.ed === edition));
  setMode(mode);
})();
