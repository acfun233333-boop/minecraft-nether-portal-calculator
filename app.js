((root) => {
  'use strict';

  const MAX_COORD = 30000000;
  const NETHER_RADIUS = 16;
  const OW_RADIUS = 128;
  const CELL_OFFSET = 33554432; // 2^25: covers [-MAX_COORD, MAX_COORD] even at radius=1
  const CELL_SPAN = 67108864;   // 2^26: packed cell keys stay strictly < 2^52 < 2^53
  const SPEEDS = { blueIce: 72.73, packedIce: 40, elytra: 33.5 };
  const MODES = new Set(['convert', 'debug', 'highway']);

  // Pure-JS integer grouping (avoids C++ ICU crossing on every call; ~9x faster than toLocaleString)
  function fmtInt(n) {
    const v0 = Math.trunc(Number(n));
    if (!Number.isFinite(v0) || v0 === 0) return '0';
    const neg = v0 < 0;
    let v = neg ? -v0 : v0;
    if (v < 1000) return String(v0);
    let out = '';
    while (v >= 1000) {
      const rem = v % 1000;
      v = (v - rem) / 1000;
      out = `,${rem < 10 ? '00' : rem < 100 ? '0' : ''}${rem}${out}`;
    }
    return (neg ? '-' : '') + v + out;
  }

  const I18N = {
    en: {
      ow2n: 'Build Your Matching Nether Portal At', n2ow: 'Build Your Matching Overworld Portal At',
      roofWarnBedrock: 'Bedrock Edition blocks building above Y=128 on the Nether roof! Build safely at Y=115–120 (or match your Overworld Y between 1 and 120).',
      roofOkJava: 'Java Edition allows Nether Roof highways at Y=128+. To link cleanly down to an Overworld portal, ensure no lower Nether portal is closer in 3D Euclidean distance.',
      ySafe: 'Safe 3D linking window: ±16 Nether blocks (±128 Overworld blocks). Keep Y-levels matched for multi-story bases.',
      copied: 'Copied exact portal coordinates to clipboard!', shared: 'Shareable portal link copied to clipboard!',
      noConflict: 'All portals link cleanly! Zero cross-link hijacks detected across your Nether hub.',
      conflictPrefix: 'Cross-Link Hijack Detected:',
      hijackMsg: (a, b, dA, dI, f) => `Entering "${a}" (OW) searches Nether at (${f.x}, ${f.y}, ${f.z}) — but "${b}" is closer (${dA} vs ${dI} blocks) and will hijack it! Move "${a}" Nether portal to (${f.x}, ${f.y}, ${f.z}).`,
      returnHijackMsg: (a, b, dA, dI, f) => `Returning from "${a}" (Nether) searches Overworld at (${f.x}, ${f.y}, ${f.z}) — but "${b}" is closer (${dA} vs ${dI} blocks) and will hijack the return trip! Move "${a}" Nether portal to its exact OW÷8 coords.`,
      unlinkedMsg: (a, dirLbl, dOwn, f) => `"${a}" (${dirLbl}) is outside the search radius (offset ${dOwn} blocks) and will spawn a new unlinked portal near (${f.x}, ${f.y}, ${f.z})!`,
      okRow: (name, d) => `✓ "${name}" links cleanly both ways (3D offset: ${d} blocks).`,
      owDist: (n) => `${fmtInt(n)} Overworld blocks`, nDist: (n) => `${fmtInt(n)} Nether blocks (8:1)`,
      sec: 'sec', min: 'min', stacks: 'stacks', shulkers: 'Shulkers',
    },
    zh: {
      ow2n: '对应下界传送门最佳坐标', n2ow: '对应主世界传送门最佳坐标',
      roofWarnBedrock: '基岩版（Bedrock）下界基岩顶层（Y=128 以上）无法放置方块！请建在安全的 Y=115–120（或主世界对应的 Y=1–120）。',
      roofOkJava: 'Java 版支持在 Y=128+ 下界顶层修建高速枢纽；注意下方若已有较近的传送门，3D 欧氏距离可能导致串链。',
      ySafe: '安全 3D 链接窗口：下界 ±16 格（主世界 ±128 格）。多层/地下基地请尽量保持 Y 高度一致。',
      copied: '已复制精确传送门坐标！', shared: '已复制可分享的坐标链接！',
      noConflict: '所有传送门均正常独立链接，未检测到任何串链/劫持冲突！',
      conflictPrefix: '检测到传送门串链（劫持）冲突：',
      hijackMsg: (a, b, dA, dI, f) => `从主世界「${a}」进入下界会搜索 (${f.x}, ${f.y}, ${f.z})，但「${b}」更近（距离 ${dA} vs ${dI} 格）会劫持它！请将「${a}」下界门移至 (${f.x}, ${f.y}, ${f.z})。`,
      returnHijackMsg: (a, b, dA, dI, f) => `从下界「${a}」返回主世界会搜索 (${f.x}, ${f.y}, ${f.z})，但「${b}」更近（距离 ${dA} vs ${dI} 格）会劫持返程！请校准「${a}」下界坐标。`,
      unlinkedMsg: (a, dirLbl, dOwn, f) => `「${a}」（${dirLbl}）超出搜索半径（偏差 ${dOwn} 格），游戏会在 (${f.x}, ${f.y}, ${f.z}) 附近生成新门！`,
      okRow: (name, d) => `✓ 「${name}」双向链接正常（3D 偏差：${d} 格）。`,
      owDist: (n) => `主世界距离 ${fmtInt(n)} 格`, nDist: (n) => `下界隧道 ${fmtInt(n)} 格（8:1 缩短）`,
      sec: '秒', min: '分', stacks: '组', shulkers: '潜影盒',
    },
    ja: {
      ow2n: '対応するネザーゲートの最適座標', n2ow: '対応するオーバーワールド側ゲートの最適座標',
      roofWarnBedrock: '統合版（Bedrock）ではネザー岩盤上（Y=128以上）に建築できません！安全な Y=115〜120（または Y=1〜120）に設置してください。',
      roofOkJava: 'Java版はY=128以上のネザー岩盤上ハイウェイに対応。下の階層に別ゲートがあると3D距離で吸われるためY座標差に注意。',
      ySafe: '安全な3Dリンク範囲：ネザー側 ±16ブロック（通常世界 ±128ブロック）。地下・地上ベースはY座標も合わせましょう。',
      copied: 'ゲート座標をクリップボードにコピーしました！', shared: '共有リンクをコピーしました！',
      noConflict: '全ゲートが正常にリンクします！混線（串リンク）は検出されませんでした。',
      conflictPrefix: '混線（別ゲートへの誤リンク）を検出：',
      hijackMsg: (a, b, dA, dI, f) => `「${a}」からネザーに入ると (${f.x}, ${f.y}, ${f.z}) 付近を探しますが、「${b}」の方が近く（距離 ${dA} vs ${dI}）横取りされます！ネザー側を (${f.x}, ${f.y}, ${f.z}) に移動してください。`,
      returnHijackMsg: (a, b, dA, dI, f) => `ネザー側「${a}」から帰還すると (${f.x}, ${f.y}, ${f.z}) 付近を探しますが、「${b}」の方が近く（距離 ${dA} vs ${dI}）帰還先が横取りされます！`,
      unlinkedMsg: (a, dirLbl, dOwn, f) => `「${a}」（${dirLbl}）は検索範囲外（誤差 ${dOwn} ブロック）のため (${f.x}, ${f.y}, ${f.z}) 付近に新規ゲートが生成されます！`,
      okRow: (name, d) => `✓ 「${name}」双方向リンク正常（3D誤差 ${d} ブロック）`,
      owDist: (n) => `オーバーワールド ${fmtInt(n)} ブロック`, nDist: (n) => `ネザー ${fmtInt(n)} ブロック（1/8短縮）`,
      sec: '秒', min: '分', stacks: 'スタック', shulkers: 'シュルカー',
    },
    es: {
      ow2n: 'Construye Tu Portal del Nether Exacto En', n2ow: 'Construye Tu Portal del Overworld Exacto En',
      roofWarnBedrock: '¡Minecraft Bedrock bloquea construir sobre Y=128 en el techo del Nether! Construye en Y=115–120 (entre Y=1 y 120).',
      roofOkJava: 'Java Edition permite autopistas en el techo del Nether (Y=128+). Evita portales inferiores más cercanos en distancia 3D.',
      ySafe: 'Ventana de enlace 3D segura: ±16 bloques en el Nether (±128 en el Overworld). Iguala la altura Y para bases cercanas.',
      copied: '¡Coordenadas del portal copiadas!', shared: '¡Enlace compartible copiado!',
      noConflict: '¡Todos los portales enlazan sin conflictos ni cruces!',
      conflictPrefix: 'Conflicto de Enlace Detectado:',
      hijackMsg: (a, b, dA, dI, f) => `Al entrar en "${a}", el juego busca (${f.x}, ${f.y}, ${f.z}), pero "${b}" está más cerca (${dA} vs ${dI}) y secuestra el enlace. Mueve "${a}" en el Nether a (${f.x}, ${f.y}, ${f.z}).`,
      returnHijackMsg: (a, b, dA, dI, f) => `Al volver desde "${a}" (Nether), el juego busca (${f.x}, ${f.y}, ${f.z}) en Overworld, pero "${b}" está más cerca (${dA} vs ${dI}) y secuestra el regreso.`,
      unlinkedMsg: (a, dirLbl, dOwn, f) => `"${a}" (${dirLbl}) está fuera del radio de búsqueda (desviación ${dOwn}) y generará un portal nuevo cerca de (${f.x}, ${f.y}, ${f.z}).`,
      okRow: (name, d) => `✓ "${name}" enlaza perfecto en ambos sentidos (desviación 3D: ${d} bloques).`,
      owDist: (n) => `${fmtInt(n)} bloques Overworld`, nDist: (n) => `${fmtInt(n)} bloques Nether (8:1)`,
      sec: 'seg', min: 'min', stacks: 'stacks', shulkers: 'Shulkers',
    },
    pt: {
      ow2n: 'Construa Seu Portal do Nether Exato Em', n2ow: 'Construa Seu Portal do Overworld Exato Em',
      roofWarnBedrock: 'O Minecraft Bedrock bloqueia construções acima de Y=128 no teto do Nether! Construa em Y=115–120.',
      roofOkJava: 'O Java Edition permite rodovias no teto do Nether (Y=128+). Evite portais inferiores mais próximos em distância 3D.',
      ySafe: 'Janela de link 3D segura: ±16 blocos no Nether (±128 no Overworld). Alinhe a coordenada Y em bases próximas.',
      copied: 'Coordenadas do portal copiadas!', shared: 'Link compartilhável copiado!',
      noConflict: 'Todos os portais conectam corretamente! Zero conflitos detectados.',
      conflictPrefix: 'Conflito de Portal Detectado:',
      hijackMsg: (a, b, dA, dI, f) => `Entrar em "${a}" busca (${f.x}, ${f.y}, ${f.z}) no Nether, mas "${b}" está mais perto (${dA} vs ${dI}) e rouba o link! Mova "${a}" no Nether para (${f.x}, ${f.y}, ${f.z}).`,
      returnHijackMsg: (a, b, dA, dI, f) => `Voltar de "${a}" (Nether) busca (${f.x}, ${f.y}, ${f.z}) no Overworld, mas "${b}" está mais perto (${dA} vs ${dI}) e rouba o retorno!`,
      unlinkedMsg: (a, dirLbl, dOwn, f) => `"${a}" (${dirLbl}) está fora do raio de busca (erro ${dOwn}) e criará um novo portal perto de (${f.x}, ${f.y}, ${f.z})!`,
      okRow: (name, d) => `✓ "${name}" conectado nos dois sentidos (erro 3D: ${d} blocos).`,
      owDist: (n) => `${fmtInt(n)} blocos Overworld`, nDist: (n) => `${fmtInt(n)} blocos Nether (8:1)`,
      sec: 'seg', min: 'min', stacks: 'packs', shulkers: 'Shulkers',
    },
  };

  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const clamp = (v, lo, hi) => { const r = v < lo ? lo : v > hi ? hi : v; return r === 0 ? 0 : r; };
  const toInt = (v, d = 0) => {
    if (typeof v === 'number' && v >= -MAX_COORD && v <= MAX_COORD) {
      const t = v | 0;
      if (t === v) return t === 0 ? 0 : t;
    }
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) return d;
    const t = Math.trunc(n);
    return t > MAX_COORD ? MAX_COORD : t < -MAX_COORD ? -MAX_COORD : t === 0 ? 0 : t;
  };
  const clampNetherY = (y, ed = 'java') => clamp(toInt(y, 64), 1, ed === 'bedrock' ? 120 : 255);
  const clampOverworldY = (y) => clamp(toInt(y, 64), -60, 319);
  const normalizeMode = (m) => (MODES.has(m) ? m : 'convert');
  const normalizeDir = (d) => (d === 'n2ow' ? 'n2ow' : 'ow2n');
  const normalizeEdition = (e) => (e === 'bedrock' ? 'bedrock' : 'java');
  const normalizeIcePattern = (p) => (p === 'solid' ? 'solid' : 'alt');
  const resolveLang = (raw) => {
    const s = String(raw || 'en').toLowerCase();
    return s.startsWith('zh') ? 'zh' : I18N[s.slice(0, 2)] ? s.slice(0, 2) : 'en';
  };
  const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => HTML_ESC[ch]);

  function fmtTime(seconds, labels = I18N.en) {
    const s = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    if (s < 59.95) return `${s.toFixed(1)} ${labels.sec}`;
    const total = Math.round(s);
    return `${Math.floor(total / 60)} ${labels.min} ${total % 60} ${labels.sec}`;
  }

  function convertCoords(x, y, z, dir = 'ow2n', edition = 'java') {
    const d = normalizeDir(dir), ed = normalizeEdition(edition);
    const ix = toInt(x, 0), iy = toInt(y, 64), iz = toInt(z, 0);
    const rawDist = Math.sqrt(ix * ix + iz * iz);
    const isOw2n = d === 'ow2n';
    const outX = isOw2n ? (ix >> 3) : (ix << 3);
    const outZ = isOw2n ? (iz >> 3) : (iz << 3);
    const outY = isOw2n ? clampNetherY(iy, ed) : clampOverworldY(iy);
    return {
      dir: d, edition: ed, inX: ix, inY: iy, inZ: iz, outX, outY, outZ,
      exactX: isOw2n ? ix / 8 : outX, exactZ: isOw2n ? iz / 8 : outZ,
      searchRadius: isOw2n ? NETHER_RADIUS : OW_RADIUS,
      tp: `/tp @s ${outX} ${outY} ${outZ}`,
      owDist: Math.round(isOw2n ? rawDist : rawDist * 8),
      netherDist: Math.round(isOw2n ? rawDist / 8 : rawDist),
      alert: ed === 'bedrock' && iy >= 124 ? 'danger' : ed === 'java' && iy >= 128 ? 'warn' : 'ok',
    };
  }

  function calcHighway(x1, z1, x2, z2, icePattern = 'alt') {
    const pat = normalizeIcePattern(icePattern);
    const ix1 = toInt(x1, 0), iz1 = toInt(z1, 0), ix2 = toInt(x2, 8000), iz2 = toInt(z2, 0);
    const nx1 = ix1 >> 3, nz1 = iz1 >> 3, nx2 = ix2 >> 3, nz2 = iz2 >> 3;
    const dxN = nx2 - nx1, dzN = nz2 - nz1, dxO = ix2 - ix1, dzO = iz2 - iz1;
    const nManhattan = Math.abs(dxN) + Math.abs(dzN);
    const nEuclid = Math.sqrt(dxN * dxN + dzN * dzN);
    const iceBlocks = pat === 'alt' ? Math.ceil(nManhattan / 2) : nManhattan;
    const stacks = Math.ceil(iceBlocks / 64);
    return {
      icePattern: pat, nx1, nz1, nx2, nz2, owEuclid: Math.sqrt(dxO * dxO + dzO * dzO),
      nManhattan, nEuclid, iceBlocks, stacks, shulkers: stacks / 27,
      blueSec: nManhattan / SPEEDS.blueIce, packedSec: nManhattan / SPEEDS.packedIce, elytraSec: nEuclid / SPEEDS.elytra,
    };
  }

  // O(1)-amortized 2D spatial hash grid: flat TypedArray open-addressing + Int32Array linked lists
  const cellCoord = (v, r) => (r === 16 ? v >> 4 : r === 128 ? v >> 7 : Math.floor(v / r));

  function buildSpatialIndex(xs, zs, radius) {
    const r = radius > 0 ? radius : 1, n = xs.length;
    let cap = 16;
    while (cap < n * 2) cap <<= 1;
    const mask = cap - 1;
    const keys = new Float64Array(cap), heads = new Int32Array(cap).fill(-1), next = new Int32Array(n);
    for (let i = n - 1; i >= 0; i--) {
      const cx = cellCoord(xs[i], r), cz = cellCoord(zs[i], r);
      const key = (cx + CELL_OFFSET) * CELL_SPAN + (cz + CELL_OFFSET);
      let slot = (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & mask;
      while (heads[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & mask;
      keys[slot] = key;
      next[i] = heads[slot];
      heads[slot] = i;
    }
    return { keys, heads, next, mask, radius: r };
  }

  let _lastBestD2 = Infinity;
  function findNearestIdx(xs, ys, zs, tx, ty, tz, r, index) {
    let bestIdx = -1, bestD2 = Infinity;
    if (!index) {
      for (let j = 0, n = xs.length; j < n; j++) {
        const dx = xs[j] - tx;
        if (dx < -r || dx > r) continue;
        const dz = zs[j] - tz;
        if (dz < -r || dz > r) continue;
        const dy = ys[j] - ty, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = j; }
      }
      _lastBestD2 = bestD2;
      return bestIdx;
    }
    const { keys, heads, next, mask } = index;
    const cx0 = cellCoord(tx, r), cz0 = cellCoord(tz, r);
    for (let ox = -1; ox <= 1; ox++) {
      const cx = cx0 + ox, hx = Math.imul(cx, 73856093), keyBase = (cx + CELL_OFFSET) * CELL_SPAN + CELL_OFFSET;
      for (let oz = -1; oz <= 1; oz++) {
        const cz = cz0 + oz, key = keyBase + cz;
        let slot = (hx ^ Math.imul(cz, 19349663)) & mask, j = heads[slot];
        while (j !== -1 && keys[slot] !== key) { slot = (slot + 1) & mask; j = heads[slot]; }
        while (j !== -1) {
          const dx = xs[j] - tx;
          if (dx >= -r && dx <= r) {
            const dz = zs[j] - tz;
            if (dz >= -r && dz <= r) {
              const dy = ys[j] - ty, d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < bestD2 || (d2 === bestD2 && j < bestIdx)) { bestD2 = d2; bestIdx = j; }
            }
          }
          j = next[j];
        }
      }
    }
    _lastBestD2 = bestD2;
    return bestIdx;
  }

  function querySpatialIndex(xs, ys, zs, tx, ty, tz, radius, index) {
    const bestIdx = findNearestIdx(xs, ys, zs, tx, ty, tz, radius > 0 ? radius : 1, index);
    return { bestIdx, bestD2: _lastBestD2 };
  }

  function debugPortals(portals, edition = 'java', opts = {}) {
    const ed = normalizeEdition(edition);
    const n = Array.isArray(portals) ? portals.length : 0;
    const ox = new Int32Array(n), oy = new Int32Array(n), oz = new Int32Array(n);
    const nx = new Int32Array(n), ny = new Int32Array(n), nz = new Int32Array(n);
    const names = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = portals[i] || {};
      names[i] = String(p.name ?? `Portal #${i + 1}`);
      ox[i] = toInt(p.ox, 0); oy[i] = toInt(p.oy, 64); oz[i] = toInt(p.oz, 0);
      nx[i] = toInt(p.nx, 0); ny[i] = toInt(p.ny, 64); nz[i] = toInt(p.nz, 0);
    }
    const useIndex = opts.forceSpatial === true || (opts.forceSpatial !== false && n > 16);
    const nIndex = useIndex ? buildSpatialIndex(nx, nz, NETHER_RADIUS) : null;
    const owIndex = useIndex ? buildSpatialIndex(ox, oz, OW_RADIUS) : null;
    const issues = [], ok = [], entries = new Array(n);
    const maxNY = ed === 'bedrock' ? 120 : 255;
    const recordLink = (i, bestIdx, bestD2, ownDist, tx, ty, tz, dirTag, unlinkedType, hijackType) => {
      if (bestIdx === i) return false;
      const ideal = { x: tx, y: ty, z: tz };
      if (bestIdx === -1) {
        issues.push({ type: unlinkedType, dir: dirTag, idx: i, name: names[i], ownDist, ideal });
      } else {
        issues.push({
          type: hijackType, dir: dirTag, idx: i, name: names[i],
          hijackerIdx: bestIdx, hijackerName: names[bestIdx],
          actualDist: Math.sqrt(bestD2), ownDist, ideal,
        });
      }
      return true;
    };
    for (let i = 0; i < n; i++) {
      const inx = ox[i] >> 3, iny = clamp(oy[i], 1, maxNY), inz = oz[i] >> 3;
      const iox = nx[i] << 3, ioy = clamp(ny[i], -60, 319), ioz = nz[i] << 3;
      const fIdx = findNearestIdx(nx, ny, nz, inx, iny, inz, NETHER_RADIUS, nIndex);
      const fD2 = _lastBestD2;
      const rIdx = findNearestIdx(ox, oy, oz, iox, ioy, ioz, OW_RADIUS, owIndex);
      const rD2 = _lastBestD2;
      const dnx = nx[i] - inx, dny = ny[i] - iny, dnz = nz[i] - inz;
      const dox = ox[i] - iox, doy = oy[i] - ioy, doz = oz[i] - ioz;
      const ownNDist = dnx || dny || dnz ? Math.sqrt(dnx * dnx + dny * dny + dnz * dnz) : 0;
      const ownOwDist = dox || doy || doz ? Math.sqrt(dox * dox + doy * doy + doz * doz) : 0;
      const fErr = recordLink(i, fIdx, fD2, ownNDist, inx, iny, inz, 'ow2n', 'unlinked', 'hijack');
      const rErr = recordLink(i, rIdx, rD2, ownOwDist, iox, ioy, ioz, 'n2ow', 'return_unlinked', 'return_hijack');
      if (!fErr && !rErr) ok.push({ idx: i, name: names[i], ownDist: ownNDist, returnDist: ownOwDist });
      entries[i] = {
        idx: i, name: names[i], ownNDist, ownOwDist,
        idealN: { x: inx, y: iny, z: inz }, idealOw: { x: iox, y: ioy, z: ioz },
        nBestIdx: fIdx, nBestDist: fIdx === -1 ? Infinity : Math.sqrt(fD2),
        owBestIdx: rIdx, owBestDist: rIdx === -1 ? Infinity : Math.sqrt(rD2),
        status: fErr || rErr ? 'conflict' : 'ok',
      };
    }
    return { edition: ed, issues, ok, entries, hasConflict: issues.length > 0 };
  }

  function autoFixPortals(portals, edition = 'java') {
    const ed = normalizeEdition(edition);
    return (Array.isArray(portals) ? portals : []).map((p) => {
      const ox = toInt(p.ox, 0), oy = toInt(p.oy, 64), oz = toInt(p.oz, 0);
      return { name: String(p.name ?? ''), ox, oy, oz, nx: ox >> 3, ny: clampNetherY(oy, ed), nz: oz >> 3 };
    });
  }

  function parseQueryState(search) {
    const qs = new URLSearchParams(search || '');
    return {
      x: qs.has('x') ? toInt(qs.get('x'), 0) : null,
      y: qs.has('y') ? toInt(qs.get('y'), 64) : null,
      z: qs.has('z') ? toInt(qs.get('z'), 0) : null,
      dir: normalizeDir(qs.get('dir')), edition: normalizeEdition(qs.get('ed')), mode: normalizeMode(qs.get('mode')),
    };
  }

  const API = {
    MAX_COORD, NETHER_RADIUS, OW_RADIUS, SPEEDS, I18N,
    num, clamp, toInt, clampNetherY, clampOverworldY, escapeHtml,
    normalizeMode, normalizeDir, normalizeEdition, normalizeIcePattern, resolveLang,
    fmtInt, fmtTime, convertCoords, calcHighway,
    buildSpatialIndex, querySpatialIndex, debugPortals, autoFixPortals, parseQueryState,
  };
  root.NetherPortalCore = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;

  if (typeof document === 'undefined') return;

  // Shared Matrix GA4 telemetry across calculator & guide pages
  if (typeof window !== 'undefined' && !window.__matrixGaBound) {
    window.__matrixGaBound = true;
    const siteSlug = (location.pathname.split('/').filter(Boolean)[0]) || 'root';
    let lastToolTs = 0;
    const sendEvt = (name, params) => {
      try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ site_slug: siteSlug }, params)); } catch (_) {}
    };
    const trackTool = (label) => {
      const now = Date.now();
      if (now - lastToolTs > 4000) { lastToolTs = now; sendEvt('tool_use', { action_label: label.slice(0, 60) }); }
    };
    document.addEventListener('click', (e) => {
      const a = e.target?.closest?.('a[href]');
      if (a) {
        const href = a.getAttribute('href') || '';
        if (a.hasAttribute('data-matrix-link') || (href.includes('acfun233333-boop.github.io/') && !href.includes(`/${siteSlug}/`))) {
          const m = href.match(/github\.io\/([^/?#]+)/);
          sendEvt('matrix_cross_click', { target_site: m ? m[1] : href, link_text: (a.textContent || '').trim().slice(0, 60) });
        }
        return;
      }
      const btn = e.target?.closest?.('button, [role="button"]');
      if (!btn) return;
      const raw = (btn.id || btn.textContent || '').trim();
      if (/download|share|copy|png|export|certificate|challenge|导出|下载|分享|复制|证书/i.test(`${btn.id || ''} ${btn.textContent || ''}`)) {
        sendEvt('share_or_download', { action_label: raw.slice(0, 60) });
      } else trackTool(raw);
    }, { passive: true });
    document.addEventListener('change', (e) => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) trackTool(e.target.id || e.target.name || e.target.tagName);
    }, { passive: true });
  }

  if (!document.getElementById('panelConvert')) return;

  const T = I18N[resolveLang(document.documentElement.lang)];
  const el = {};
  for (const id of [
    'panelConvert', 'panelDebug', 'panelHighway',
    'inX', 'inY', 'inZ', 'resKicker', 'resMain', 'resSub', 'convAlert',
    'statWindow', 'statExact', 'statTp', 'statDist', 'copyBtn', 'shareBtn', 'toast',
    'portalList', 'addPortalBtn', 'autoFixBtn', 'debugResults',
    'hwX1', 'hwZ1', 'hwX2', 'hwZ2', 'hwMain', 'hwSub', 'hwBlueTime', 'hwPackedTime', 'hwIceCount', 'hwElytraTime',
  ]) el[id] = document.getElementById(id);

  let mode = 'convert', dir = 'ow2n', edition = 'java', icePattern = 'alt';
  let portals = [
    { name: 'Main Base', ox: 0, oy: 64, oz: 0, nx: 0, ny: 64, nz: 0 },
    { name: 'Villager Hall', ox: 120, oy: 64, oz: -80, nx: 4, ny: 64, nz: -2 },
    { name: 'End Stronghold', ox: 1440, oy: 32, oz: -960, nx: 180, ny: 32, nz: -120 },
  ];

  const mk = (tag, props, text) => {
    const node = document.createElement(tag);
    if (props) Object.assign(node, props);
    if (text != null) node.textContent = text;
    return node;
  };
  const setText = (id, v) => { if (el[id]) el[id].textContent = v; };
  const syncBtns = (sel, attr, val) => document.querySelectorAll(sel).forEach((b) => b.classList.toggle('active', b.dataset[attr] === val));
  const onAll = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b)));

  function updateConverter() {
    const r = convertCoords(el.inX?.value, el.inY?.value ?? 64, el.inZ?.value, dir, edition);
    const isOw2n = r.dir === 'ow2n';
    setText('resKicker', isOw2n ? T.ow2n : T.n2ow);
    setText('resMain', `X: ${r.outX}   Y: ${r.outY}   Z: ${r.outZ}`);
    setText('resSub', `${isOw2n ? 'Overworld' : 'Nether'} (${r.inX}, ${r.inY}, ${r.inZ})  →  ${isOw2n ? 'Nether' : 'Overworld'} (${r.outX}, ${r.outY}, ${r.outZ})  ·  ${r.edition === 'java' ? 'Java 1.21+' : 'Bedrock 1.21+'}`);
    setText('statWindow', isOw2n ? '±16 Nether blocks' : '±128 Overworld blocks');
    setText('statExact', isOw2n ? `${r.exactX.toFixed(2)}, ${r.exactZ.toFixed(2)}` : `${r.outX}, ${r.outZ}`);
    setText('statTp', r.tp);
    setText('statDist', isOw2n ? `${r.netherDist} Nether (${r.owDist} OW)` : `${r.owDist} OW (${r.netherDist} Nether)`);
    if (el.convAlert) {
      const [cls, msg] = r.alert === 'danger' ? ['alert-danger', `⚠️ ${T.roofWarnBedrock}`]
        : r.alert === 'warn' ? ['alert-warn', `ℹ️ ${T.roofOkJava}`] : ['alert-ok', `✓ ${T.ySafe}`];
      el.convAlert.className = `alert-box ${cls}`;
      el.convAlert.textContent = msg;
    }
  }

  function makeAlertBox(cls, title, lines) {
    const box = mk('div', { className: `alert-box ${cls}` });
    if (title) box.appendChild(mk('strong', null, title));
    const body = mk('div');
    if (title) body.style.marginTop = '6px';
    lines.forEach((txt, idx) => {
      if (idx > 0) body.appendChild(mk('br'));
      body.appendChild(document.createTextNode(txt));
    });
    box.appendChild(body);
    return box;
  }

  function runDebugger() {
    if (!el.debugResults) return;
    const res = debugPortals(portals, edition);
    const issueLines = res.issues.map((it) => (
      it.type === 'hijack' ? T.hijackMsg(it.name, it.hijackerName, it.actualDist.toFixed(1), it.ownDist.toFixed(1), it.ideal)
        : it.type === 'return_hijack' ? T.returnHijackMsg(it.name, it.hijackerName, it.actualDist.toFixed(1), it.ownDist.toFixed(1), it.ideal)
        : T.unlinkedMsg(it.name, it.dir === 'ow2n' ? 'OW → Nether' : 'Nether → OW', it.ownDist.toFixed(1), it.ideal)
    ));
    const okLines = res.ok.map((it) => T.okRow(it.name, it.ownDist.toFixed(1)));
    const frag = document.createDocumentFragment();
    if (!issueLines.length) frag.appendChild(makeAlertBox('alert-ok', T.noConflict, okLines));
    else {
      frag.appendChild(makeAlertBox('alert-danger', `⚠️ ${T.conflictPrefix}`, issueLines));
      if (okLines.length) frag.appendChild(makeAlertBox('alert-ok', '', okLines));
    }
    el.debugResults.replaceChildren(frag);
  }

  const PORTAL_COLS = [
    ['name', 'text', 'Portal name'], ['ox', 'number', 'Overworld X'], ['oy', 'number', 'Overworld Y'], ['oz', 'number', 'Overworld Z'],
    null, ['nx', 'number', 'Nether X'], ['ny', 'number', 'Nether Y'], ['nz', 'number', 'Nether Z'],
  ];

  function renderPortals() {
    if (!el.portalList) return;
    const frag = document.createDocumentFragment();
    portals.forEach((p, idx) => {
      const row = mk('div', { className: 'portal-row' });
      for (const col of PORTAL_COLS) {
        if (!col) {
          const arrow = mk('span', null, '→');
          arrow.style.cssText = 'text-align:center;color:var(--muted)';
          row.appendChild(arrow);
          continue;
        }
        const inp = mk('input', { className: 'input', value: String(p[col[0]]) });
        if (col[1] === 'number') inp.type = 'number';
        inp.dataset.k = col[0]; inp.dataset.i = String(idx);
        inp.setAttribute('aria-label', col[2]);
        row.appendChild(inp);
      }
      const del = mk('button', { type: 'button', className: 'btn-secondary btn-sm', title: 'Remove' }, '✕');
      del.dataset.del = String(idx);
      row.appendChild(del);
      frag.appendChild(row);
    });
    el.portalList.replaceChildren(frag);
    runDebugger();
  }

  function updateHighway() {
    const r = calcHighway(el.hwX1?.value ?? 0, el.hwZ1?.value ?? 0, el.hwX2?.value ?? 8000, el.hwZ2?.value ?? 0, icePattern);
    setText('hwMain', `${fmtInt(r.nManhattan)} blocks (${r.nx1},${r.nz1} → ${r.nx2},${r.nz2})`);
    setText('hwSub', `${T.owDist(Math.round(r.owEuclid))}  →  ${T.nDist(r.nManhattan)}`);
    setText('hwBlueTime', fmtTime(r.blueSec, T));
    setText('hwPackedTime', fmtTime(r.packedSec, T));
    setText('hwIceCount', `${fmtInt(r.iceBlocks)} (${r.stacks} ${T.stacks} / ${r.shulkers.toFixed(2)} ${T.shulkers})`);
    setText('hwElytraTime', fmtTime(r.elytraSec, T));
  }

  function setMode(m) {
    mode = normalizeMode(m);
    syncBtns('.mode-tab', 'mode', mode);
    el.panelConvert?.classList.toggle('hidden', mode !== 'convert');
    el.panelDebug?.classList.toggle('hidden', mode !== 'debug');
    el.panelHighway?.classList.toggle('hidden', mode !== 'highway');
    if (mode === 'convert') updateConverter();
    else if (mode === 'debug') renderPortals();
    else updateHighway();
  }

  el.portalList?.addEventListener('input', (e) => {
    const inp = e.target, i = Number(inp?.dataset?.i);
    if (!inp?.dataset?.k || !portals[i]) return;
    portals[i][inp.dataset.k] = inp.dataset.k === 'name' ? inp.value : toInt(inp.value, 0);
    runDebugger();
  });
  el.portalList?.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('button[data-del]');
    if (!btn || portals.length <= 2) return;
    portals.splice(Number(btn.dataset.del), 1);
    renderPortals();
  });

  onAll('.mode-tab', (b) => setMode(b.dataset.mode));
  onAll('[data-dir]', (b) => { dir = normalizeDir(b.dataset.dir); syncBtns('[data-dir]', 'dir', dir); updateConverter(); });
  onAll('[data-ed]', (b) => { edition = normalizeEdition(b.dataset.ed); syncBtns('[data-ed]', 'ed', edition); updateConverter(); if (mode === 'debug') runDebugger(); });
  onAll('[data-ice]', (b) => { icePattern = normalizeIcePattern(b.dataset.ice); syncBtns('[data-ice]', 'ice', icePattern); updateHighway(); });
  onAll('.preset-btn[data-ow]', (b) => {
    const [x, y, z] = b.dataset.ow.split(',').map((v) => toInt(v, 0));
    dir = 'ow2n'; syncBtns('[data-dir]', 'dir', dir);
    [['inX', x], ['inY', y], ['inZ', z]].forEach(([id, val]) => { if (el[id]) el[id].value = val; });
    setMode('convert');
  });
  for (const id of ['inX', 'inY', 'inZ']) el[id]?.addEventListener('input', updateConverter);
  for (const id of ['hwX1', 'hwZ1', 'hwX2', 'hwZ2']) el[id]?.addEventListener('input', updateHighway);

  el.addPortalBtn?.addEventListener('click', () => {
    if (portals.length >= 8) return;
    const n = portals.length + 1, ox = n * 400, oz = n * -200;
    portals.push({ name: `Portal #${n}`, ox, oy: 64, oz, nx: ox >> 3, ny: 64, nz: oz >> 3 });
    renderPortals();
  });
  el.autoFixBtn?.addEventListener('click', () => { portals = autoFixPortals(portals, edition); renderPortals(); });

  const toast = (msg) => {
    if (!el.toast) return;
    el.toast.textContent = msg;
    setTimeout(() => { if (el.toast.textContent === msg) el.toast.textContent = ''; }, 3000);
  };
  el.copyBtn?.addEventListener('click', () => {
    navigator.clipboard?.writeText(`${el.resMain?.textContent || ''} (${el.resSub?.textContent || ''})`)?.catch?.(() => {});
    toast(T.copied);
  });
  el.shareBtn?.addEventListener('click', () => {
    const u = new URL(location.href);
    for (const [k, id, def] of [['x', 'inX', '0'], ['y', 'inY', '64'], ['z', 'inZ', '0']]) u.searchParams.set(k, el[id]?.value || def);
    u.searchParams.set('dir', dir); u.searchParams.set('ed', edition);
    navigator.clipboard?.writeText(u.toString())?.catch?.(() => {});
    toast(T.shared);
  });

  const init = parseQueryState(location.search);
  for (const [k, id] of [['x', 'inX'], ['y', 'inY'], ['z', 'inZ']]) if (init[k] !== null && el[id]) el[id].value = init[k];
  dir = init.dir; edition = init.edition;
  syncBtns('[data-dir]', 'dir', dir);
  syncBtns('[data-ed]', 'ed', edition);
  setMode(init.mode);
})(typeof globalThis !== 'undefined' ? globalThis : window);
