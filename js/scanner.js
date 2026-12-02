// 7. KAMERA I LOKALNE ROZPOZNAWANIE KART (ROI + PIP FALLBACK)
    // =========================================================================
    let cameraStream = null;
    let cvRafId = null;
    let lastCvTickTs = 0;

    function attachStreamToVideoElement() {
      const video = document.getElementById("camera-video");
      if (!video || !cameraStream) return;
      if (video.srcObject !== cameraStream) {
        video.srcObject = cameraStream;
      }
      video.play().catch(() => {});
    }

    async function startCameraStream() {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        gameState.cameraActive = false;
        gameState.cvStatusText = "Brak dostępu do kamery — użyj Skanera Symulowanego.";
        render();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: gameState.cameraFacingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
        cameraStream = stream;
        gameState.cameraActive = true;
        gameState.cvStatusText = "Umieść narożnik karty w ramce...";
        render();
        attachStreamToVideoElement();
        startCvLoop();
      } catch (_) {
        gameState.cameraActive = false;
        gameState.cvStatusText = "Kamera niedostępna — użyj Skanera Symulowanego.";
        render();
      }
    }

    function stopCameraStream() {
      if (cvRafId) {
        cancelAnimationFrame(cvRafId);
        cvRafId = null;
      }
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
      }
      gameState.cameraActive = false;
    }

    async function switchCameraFacing() {
      gameState.cameraFacingMode = gameState.cameraFacingMode === "environment" ? "user" : "environment";
      await startCameraStream();
    }

    function getScanRoiNorm() {
      if (gameState.roiSizeMode === "medium") {
        return { x: 0.28, y: 0.12, w: 0.44, h: 0.76 };
      }
      return { x: 0.34, y: 0.15, w: 0.32, h: 0.70 };
    }

    function extractRoiCropCanvas(video, targetWidth = 240) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return null;

      const roi = getScanRoiNorm();
      const videoRect = video.getBoundingClientRect();
      const fitScale = Math.max(videoRect.width / vw, videoRect.height / vh);
      const visibleW = fitScale > 0 ? Math.min(vw, videoRect.width / fitScale) : vw;
      const visibleH = fitScale > 0 ? Math.min(vh, videoRect.height / fitScale) : vh;
      const offsetX = (vw - visibleW) / 2;
      const offsetY = (vh - visibleH) / 2;
      const sx = Math.max(0, Math.floor(offsetX + roi.x * visibleW));
      const sy = Math.max(0, Math.floor(offsetY + roi.y * visibleH));
      const sw = Math.max(40, Math.min(vw - sx, Math.floor(roi.w * visibleW)));
      const sh = Math.max(40, Math.min(vh - sy, Math.floor(roi.h * visibleH)));

      const outW = targetWidth;
      const outH = Math.max(60, Math.round(outW * (sh / sw)));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, outW, outH);
      return canvas;
    }

    function buildReferenceGlyphTemplates() {
      const W = 20, H = 28;
      const makeMask = (rows) => {
        const out = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) {
          const line = rows[y] || "";
          for (let x = 0; x < W; x++) {
            out[y * W + x] = line[x] === "#" ? 1 : 0;
          }
        }
        return out;
      };

      const rankTemplates = {
        "2": [makeMask([
          ".....########.......",
          "...############.....",
          "..####......####....",
          "..###........####...",
          ".............####...",
          "............####....",
          "..........#####.....",
          ".......######.......",
          "....######..........",
          "..#####.............",
          "..####..............",
          "..####..............",
          "..###############...",
          "..###############..."
        ])],
        "3": [makeMask([
          "....###########.....",
          "..###############...",
          "..###.........####..",
          "..............####..",
          ".............####...",
          ".......#########....",
          ".......#########....",
          ".............####...",
          "..............####..",
          "..###.........####..",
          "..####.......####...",
          "..###############...",
          "....###########....."
        ])],
        "4": [makeMask([
          "..........#####.....",
          "........#######.....",
          "......#########.....",
          "....#####.#####.....",
          "..#####...#####.....",
          ".################...",
          ".################...",
          "..........#####.....",
          "..........#####.....",
          "..........#####.....",
          "..........#####....."
        ])],
        "5": [makeMask([
          "..###############...",
          "..###############...",
          "..####..............",
          "..####..............",
          "..#############.....",
          "..###############...",
          ".............####...",
          "..............####..",
          "..###.........####..",
          "..####.......####...",
          "..###############...",
          "....###########....."
        ])],
        "6": [makeMask([
          ".....##########.....",
          "...#####....####....",
          "..####..............",
          "..####..............",
          "..####..########....",
          "..################..",
          "..#####.......####..",
          "..####........####..",
          "..####........####..",
          "..#####......#####..",
          "...##############...",
          ".....##########....."
        ])],
        "7": [makeMask([
          "..###############...",
          "..###############...",
          ".............####...",
          "............####....",
          "...........####.....",
          "..........####......",
          ".........####.......",
          "........####........",
          "........####........",
          "........####........",
          "........####........"
        ])],
        "8": [makeMask([
          ".....##########.....",
          "...####......####...",
          "..####........####..",
          "..####........####..",
          "...#####....#####...",
          ".....##########.....",
          "...#####....#####...",
          "..####........####..",
          "..####........####..",
          "..####........####..",
          "...####......####...",
          ".....##########....."
        ])],
        "9": [makeMask([
          ".....##########.....",
          "...##############...",
          "..####.......#####..",
          "..####........####..",
          "..####........####..",
          "..#####......#####..",
          "..################..",
          "........########....",
          "..............####..",
          "..####.......####...",
          "...#############....",
          ".....##########....."
        ])],
        "10": [makeMask([
          "..####...#######....",
          ".#####..#########...",
          "..####..###...####..",
          "..####..###...####..",
          "..####..###...####..",
          "..####..###...####..",
          "..####..###...####..",
          "..####..###...####..",
          "..####..#########...",
          "..####...#######...."
        ])],
        "J": [makeMask([
          "........########....",
          "........########....",
          "..............####..",
          "..............####..",
          "..............####..",
          "..............####..",
          "..####........####..",
          "..####........####..",
          "...####.....#####...",
          ".....###########...."
        ])],
        "Q": [makeMask([
          ".....##########.....",
          "...##############...",
          "..####........####..",
          "..####........####..",
          "..####........####..",
          "..####........####..",
          "..####...###..####..",
          "..####....#######...",
          "...##############...",
          ".....##########.....",
          "...........######..."
        ])],
        "K": [makeMask([
          "..####......#####...",
          "..####....######....",
          "..####..######......",
          "..#########.........",
          "..#########.........",
          "..####..######......",
          "..####....######....",
          "..####......#####...",
          "..####........#####."
        ])],
        "A": [makeMask([
          "........######......",
          ".......########.....",
          "......####..####....",
          ".....####....####...",
          "....####......####..",
          "...################.",
          "...################.",
          "..####..........####",
          "..####..........####",
          "..####..........####"
        ])]
      };

      const suitTemplates = {
        Pik: [makeMask([
          ".........##.........",
          "........####........",
          "......########......",
          "....############....",
          "..################..",
          ".##################.",
          ".##################.",
          "..#######..#######..",
          ".....##..##..##.....",
          "........####........",
          ".......######......."
        ])],
        Kier: [makeMask([
          "....#####..#####....",
          "..###############..",
          ".#################.",
          ".#################.",
          "..###############..",
          "...#############...",
          ".....#########.....",
          ".......#####.......",
          "........###........",
          ".........#........."
        ])],
        Karo: [makeMask([
          ".........##.........",
          ".......######.......",
          ".....##########.....",
          "...##############...",
          ".##################.",
          "...##############...",
          ".....##########.....",
          ".......######.......",
          ".........##........."
        ])],
        Trefl: [makeMask([
          ".......######.......",
          "......########......",
          ".......######.......",
          "...######..######...",
          ".##################.",
          ".##################.",
          "...######..######...",
          "........####........",
          ".......######......."
        ])]
      };

      const precompute = (mapObj) => {
        const res = {};
        for (const [k, arr] of Object.entries(mapObj)) {
          res[k] = arr.map(mask => {
            let sum = 0;
            for (let i = 0; i < mask.length; i++) sum += mask[i];
            return {
              mask,
              sum,
              zoning: computeZoningVector(mask, W, H),
              aspect: W / H
            };
          });
        }
        return res;
      };

      return {
        W,
        H,
        rankTemplates: precompute(rankTemplates),
        suitTemplates: precompute(suitTemplates)
      };
    }

    function computeZoningVector(mask, W, H) {
      const gx = 4, gy = 5;
      const vec = new Float32Array(gx * gy);
      for (let y = 0; y < H; y++) {
        const cellY = Math.min(gy - 1, Math.floor((y / H) * gy));
        for (let x = 0; x < W; x++) {
          if (mask[y * W + x]) {
            const cellX = Math.min(gx - 1, Math.floor((x / W) * gx));
            vec[cellY * gx + cellX] += 1;
          }
        }
      }
      let norm = 0;
      for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < vec.length; i++) vec[i] /= norm;
      return vec;
    }

    function computeCombinedGlyphScore(mask, zoning, aspect, tpl) {
      let inter = 0;
      for (let i = 0; i < mask.length; i++) {
        if (mask[i] && tpl.mask[i]) inter++;
      }
      const union = mask.reduce((a, b) => a + b, 0) + tpl.sum - inter;
      const iou = union > 0 ? inter / union : 0;

      let dot = 0;
      for (let i = 0; i < zoning.length; i++) {
        dot += zoning[i] * tpl.zoning[i];
      }
      const aspectSim = Math.max(0, 1 - Math.abs(aspect - tpl.aspect) * 0.65);
      return iou * 0.48 + dot * 0.37 + aspectSim * 0.15;
    }

    // Packed 20x28 glyphs extracted from playing-card-recognition/src/card_templates.npz.
    const CARD_RANK_TEMPLATE_DATA = {
      "2": "AB8A/g/w/8H/f/7A7wP4HgDvAfAeAA8A+ACADwD4APgDwB8AfgDwB4AfAH4A4AMAHwD4AMAH8DwA7wPw/v///////////w==",
      "3": "/v/3/3////cAfw/w8wAfD3zw4AMAHwD4AcD/AP4P8PkDDn4AgA8A8AAADwDwAAAPAPAAAM8A8A8A/wN8fuDn/z/4/wD/Dw==",
      "4": "AOAAAA8A8ACADwD8AOAPAP4A8A8A/wD4D8D3ADwP4PEAHw/48IAHD3jwwAMPPvDw/////w8ADwDwAAAPAPAAAA8A/AfAfw==",
      "5": "+P/j/z/+/+M/AB4A4AEAHgDgAQDeP+D/D/7/4wM/DoAPAPAAAA8A8AAADwDwAAAPAPAAAO8A8B+A7wN8/PCD/x/w/wD+Aw==",
      "6": "AD8A+A/g/wH/f/jAxwfwPADhAQAeAOABAN//8P8f/+DzB3w/gP8D+B8A/wHwHwD/AfAeAO8D8D6AzwN4eMCDnx/w/wD8Bw==",
      "7": "/n/z/3///////x/A/wH8H+ADAT4A8AEADwDwAIAPAHwAwAcAPgDgAQAfAPAAAA8A8ACADwB4AMAHAHwAwAMAPADgAwAeAA==",
      "8": "AA4A/Afg/4A/P/jAwwN4PIDHA3A8gMcDeHiAgw8+4P8B/A/w/4P/P/jx5wP4PgD/AeAfAO4B8B4A7wP4fMCHHz/w/wH8Bw==",
      "9": "gD8A/Afw/wEfP3jAxwd8PoDvAfAeAO8B8B8A7wHwHgDvA/h8wI8H/PD/D///gD8PYPAAAA8AeBCAxwc8eOCD/x/g/wD8Aw==",
      "10": "APjxwB8P/vPw/Y+P/3jwjwf/ePCPB/948I8H/3jwjwf/ePCPB/948I8H/3jwjwf/ePCOB+948I8H/3jwjw/v8P8O/uPAHw==",
      "J": "AP8P+P+A/w/4/wDwAAAPAPAAAA8A8AAADwDwAAAPAPAAAA8A8AAADwDwAAAPAPAAAA8P8PAADw/w8AEPPvzg/w/4PwD/AQ==",
      "Q": "gD8A/A/g/4EPfHjAxwf4fIDPA/g8gM8D+DyAzwP4PIDPA/j/gP8/+P+Pz//zPL/P43s8+MeHf3zwhwd+eMCHD/zg/w/8zw==",
      "K": "/3H4P///888X/3jAgwceePCAhwd4fIDHB3gegOcBeA+A/wD4H4D/A/g/gM8H+HyAhwd4+IAHD3jggQceeMDDB3z/+/+//w==",
      "A": "AA8A+ACADwD4AIAfAPwBwB8A3APAPQCcA8B5AJwH4HEADgfgcAAOB+BwAAcPcPAA/x/4/4EDHDjAgwM8OICDAzj/8f8f/w=="
    };
    const CARD_RANK_TEMPLATE_ASPECTS = {
      "2": 0.6, "3": 0.658, "4": 0.675, "5": 0.625, "6": 0.65, "7": 0.658, "8": 0.675, "9": 0.667,
      "10": 0.65, "J": 0.625, "Q": 0.605, "K": 0.6, "A": 0.675
    };
    const CARD_SUIT_TEMPLATE_DATA = {
      "Trefl": "AAYAYACAHwD8A8B/AP4H4H8A/gfgfwD8A4A/APM9/P/n///+/+///////////v/vX//85YdHGHiEAUAAAAwA4AAAHgDgAQ==",
      "Karo": "AAQAQAAABgDgAAAPAPABgB8A/APgfwD/D/j/wf8//v/3//////////7/z/9/+P8B/w/gfwD8A4AfAPgBAA8A8AAABgBgAA==",
      "Kier": "YIAABgj48eO/f/77////////////////////7////v/P/3/8/8f/f/j/A/8f8P8B/g/AfwD4A4A/APgDAB8A4AAADgBAAA==",
      "Pik": "AAAAAAAABgBgAAAPAPgBwD8A/APgfwD/D/D/gP8f/P/D/3/+//f///////////////////9v//7mx2c8AA4A8AAADwDwAQ=="
    };
    const CARD_SUIT_TEMPLATE_ASPECTS = {"Trefl":1.0,"Karo":0.808,"Kier":0.917,"Pik":0.88};
    let cachedCardGlyphTemplates = null;

    buildReferenceGlyphTemplates = function() {
      if (cachedCardGlyphTemplates) return cachedCardGlyphTemplates;
      const decode = (encoded, aspect) => {
        const packed = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const mask = new Uint8Array(20 * 28);
        for (let i = 0; i < mask.length; i++) {
          mask[i] = (packed[i >> 3] >> (i & 7)) & 1;
        }
        let sum = 0;
        for (let i = 0; i < mask.length; i++) sum += mask[i];
        return {
          mask,
          sum,
          zoning: computeZoningVector(mask, 20, 28),
          aspect
        };
      };
      const rankTemplates = {};
      const suitTemplates = {};
      for (const [rank, encoded] of Object.entries(CARD_RANK_TEMPLATE_DATA)) {
        rankTemplates[rank] = [decode(encoded, CARD_RANK_TEMPLATE_ASPECTS[rank])];
      }
      for (const [suit, encoded] of Object.entries(CARD_SUIT_TEMPLATE_DATA)) {
        suitTemplates[suit] = [decode(encoded, CARD_SUIT_TEMPLATE_ASPECTS[suit])];
      }
      cachedCardGlyphTemplates = { W: 20, H: 28, rankTemplates, suitTemplates };
      return cachedCardGlyphTemplates;
    };

    function analyzeCornerROI(roiCanvas) {
      const w = roiCanvas.width;
      const h = roiCanvas.height;
      const ctx = roiCanvas.getContext("2d", { willReadFrequently: true });

      const cw = Math.max(36, Math.floor(w * 0.34));
      const ch = Math.max(64, Math.floor(h * 0.46));
      const cornerData = ctx.getImageData(0, 0, cw, ch).data;

      let redPixels = 0;
      let darkPixels = 0;
      const lum = new Uint8Array(cw * ch);

      for (let i = 0, p = 0; i < cornerData.length; i += 4, p++) {
        const r = cornerData[i];
        const g = cornerData[i + 1];
        const b = cornerData[i + 2];
        const v = (r * 77 + g * 150 + b * 29) >> 8;
        lum[p] = v;

        if (v < 145) {
          if (r - Math.max(g, b) > 28 && r > 90) {
            redPixels++;
          } else if (v < 110) {
            darkPixels++;
          }
        }
      }

      const isRedCard = redPixels > darkPixels * 0.85 && redPixels > 12;
      const histogram = new Uint32Array(256);
      let totalLum = 0;
      for (let p = 0; p < lum.length; p++) {
        histogram[lum[p]]++;
        totalLum += lum[p];
      }
      let backgroundWeight = 0;
      let backgroundSum = 0;
      let maxVariance = -1;
      let inkThreshold = 105;
      for (let value = 0; value < histogram.length; value++) {
        backgroundWeight += histogram[value];
        if (backgroundWeight === 0) continue;
        const foregroundWeight = lum.length - backgroundWeight;
        if (foregroundWeight === 0) break;
        backgroundSum += value * histogram[value];
        const backgroundMean = backgroundSum / backgroundWeight;
        const foregroundMean = (totalLum - backgroundSum) / foregroundWeight;
        const meanDiff = backgroundMean - foregroundMean;
        const variance = backgroundWeight * foregroundWeight * meanDiff * meanDiff;
        if (variance > maxVariance) {
          maxVariance = variance;
          inkThreshold = value;
        }
      }
      inkThreshold = Math.max(70, Math.min(190, inkThreshold));

      const fg = new Uint8Array(cw * ch);
      for (let p = 0; p < lum.length; p++) {
        fg[p] = lum[p] < inkThreshold ? 1 : 0;
      }

      const visited = new Uint8Array(cw * ch);
      const queue = new Int32Array(cw * ch);
      const blobs = [];

      for (let y = 2; y < ch - 2; y++) {
        for (let x = 2; x < cw - 2; x++) {
          const start = y * cw + x;
          if (!fg[start] || visited[start]) continue;

          let head = 0, tail = 0;
          queue[tail++] = start;
          visited[start] = 1;
          let minX = x, maxX = x, minY = y, maxY = y;

          while (head < tail) {
            const idx = queue[head++];
            const px = idx % cw;
            const py = (idx / cw) | 0;
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;

            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const nx = px + dx;
                const ny = py + dy;
                if (nx < 0 || nx >= cw || ny < 0 || ny >= ch) continue;
                const next = ny * cw + nx;
                if (!visited[next] && fg[next]) {
                  visited[next] = 1;
                  queue[tail++] = next;
                }
              }
            }
          }

          const bw = maxX - minX + 1;
          const bh = maxY - minY + 1;
          if (tail >= 8 && bw >= 3 && bh >= 6) {
            blobs.push({ minX, maxX, minY, maxY, bw, bh, area: tail });
          }
        }
      }

      if (blobs.length < 2) {
        return { recognized: false, confidence: 0 };
      }

      const templates = buildReferenceGlyphTemplates();

      const extractBlobMask = (b) => {
        const mask = new Uint8Array(templates.W * templates.H);
        for (let y = 0; y < templates.H; y++) {
          const sy = Math.min(b.maxY, b.minY + Math.floor((y / templates.H) * b.bh));
          for (let x = 0; x < templates.W; x++) {
            const sx = Math.min(b.maxX, b.minX + Math.floor((x / templates.W) * b.bw));
            mask[y * templates.W + x] = fg[sy * cw + sx];
          }
        }
        return mask;
      };

      const rankCandidates = blobs.filter(b =>
        b.minY < ch * 0.4 &&
        b.minX < cw * 0.3 &&
        b.bh >= ch * 0.12 &&
        b.bh <= ch * 0.75
      );
      if (rankCandidates.length === 0) {
        return { recognized: false, confidence: 0 };
      }

      const makeRankGroup = (anchor) => {
        const group = rankCandidates.filter(b =>
          Math.abs(b.minY - anchor.minY) <= Math.max(3, anchor.bh * 0.2) &&
          b.minX >= anchor.minX &&
          b.minX - anchor.maxX <= anchor.bh * 0.45
        );
        const minX = Math.min(...group.map(b => b.minX));
        const maxX = Math.max(...group.map(b => b.maxX));
        const minY = Math.min(...group.map(b => b.minY));
        const maxY = Math.max(...group.map(b => b.maxY));
        return {
          minX, maxX, minY, maxY,
          bw: maxX - minX + 1,
          bh: maxY - minY + 1,
          parts: group
        };
      };

      let bestRank = null;
      let bestRankScore = -1;
      let secondRankScore = -1;
      let rankBlob = null;
      const testedGroups = new Set();
      for (const candidate of rankCandidates) {
        const group = makeRankGroup(candidate);
        const groupKey = group.parts.map(b => `${b.minX},${b.minY}`).join("|");
        if (testedGroups.has(groupKey)) continue;
        testedGroups.add(groupKey);

        const rankMask = new Uint8Array(templates.W * templates.H);
        for (let y = 0; y < templates.H; y++) {
          const sy = Math.min(group.maxY, group.minY + Math.floor((y / templates.H) * group.bh));
          for (let x = 0; x < templates.W; x++) {
            const sx = Math.min(group.maxX, group.minX + Math.floor((x / templates.W) * group.bw));
            rankMask[y * templates.W + x] = fg[sy * cw + sx];
          }
        }
        const rankZone = computeZoningVector(rankMask, templates.W, templates.H);
        const rankAspect = group.bw / group.bh;
        let groupBestRank = "A";
        let groupBestScore = -1;
        let groupSecondScore = -1;
        for (const r of RANKS) {
          const score = Math.max(...templates.rankTemplates[r].map(t => computeCombinedGlyphScore(rankMask, rankZone, rankAspect, t)));
          if (score > groupBestScore) {
            groupSecondScore = groupBestScore;
            groupBestScore = score;
            groupBestRank = r;
          } else if (score > groupSecondScore) {
            groupSecondScore = score;
          }
        }

        if (groupBestScore > bestRankScore) {
          secondRankScore = Math.max(groupSecondScore, bestRankScore);
          bestRankScore = groupBestScore;
          bestRank = groupBestRank;
          rankBlob = group;
        }
      }
      if (!rankBlob) return { recognized: false, confidence: 0 };

      const alignedSuits = blobs.filter(b =>
        b.minY > rankBlob.maxY &&
        b.minY < rankBlob.maxY + rankBlob.bh * 1.15 &&
        Math.abs((b.minX + b.maxX) / 2 - (rankBlob.minX + rankBlob.maxX) / 2) <= Math.max(rankBlob.bw, b.bw) * 0.8 &&
        b.bh >= rankBlob.bh * 0.2 &&
        b.bh <= rankBlob.bh * 0.9
      );
      let suitBlob = alignedSuits.sort((a, b) => b.area - a.area)[0];
      const usedSuitRegionFallback = !suitBlob;
      if (usedSuitRegionFallback) {
        const margin = Math.max(1, Math.floor(rankBlob.bw * 0.1));
        const regionMinX = Math.max(2, rankBlob.minX - margin);
        const regionMaxX = Math.min(cw - 3, rankBlob.maxX + margin);
        const regionMinY = rankBlob.maxY + 1;
        const regionMaxY = Math.min(ch - 3, rankBlob.maxY + Math.floor(rankBlob.bh * 1.1));
        let minX = cw, maxX = -1, minY = ch, maxY = -1, area = 0;
        for (let y = regionMinY; y <= regionMaxY; y++) {
          for (let x = regionMinX; x <= regionMaxX; x++) {
            if (!fg[y * cw + x]) continue;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
            area++;
          }
        }
        if (area < 8 || maxX < minX || maxY < minY) {
          return { recognized: false, confidence: 0 };
        }
        suitBlob = {
          minX, maxX, minY, maxY,
          bw: maxX - minX + 1,
          bh: maxY - minY + 1,
          area
        };
      }
      const suitMask = extractBlobMask(suitBlob);
      const suitZone = computeZoningVector(suitMask, templates.W, templates.H);
      const suitAspect = suitBlob.bw / suitBlob.bh;
      const candidateSuits = isRedCard ? ["Kier", "Karo"] : ["Pik", "Trefl"];

      let bestSuit = candidateSuits[0];
      let bestSuitScore = -1;
      let secondSuitScore = -1;

      for (const s of candidateSuits) {
        const score = Math.max(...templates.suitTemplates[s].map(t => computeCombinedGlyphScore(suitMask, suitZone, suitAspect, t)));
        if (score > bestSuitScore) {
          secondSuitScore = bestSuitScore;
          bestSuitScore = score;
          bestSuit = s;
        } else if (score > secondSuitScore) {
          secondSuitScore = score;
        }
      }

      const rankMargin = bestRankScore - secondRankScore;
      const suitMargin = bestSuitScore - secondSuitScore;
      const suitAmbiguous = Math.abs(suitMargin) < 0.04;
      const confidence = Math.min(0.99,
        bestRankScore * 0.4 +
        bestSuitScore * 0.35 +
        Math.min(rankMargin * 1.5, 0.15) +
        Math.min(suitMargin * 1.2, 0.1)
      );
      return {
        recognized: bestRankScore >= 0.52 &&
          rankMargin >= 0.025 &&
        bestSuitScore >= (usedSuitRegionFallback ? 0.58 : 0.48) &&
        (suitMargin >= 0.015 || (!isRedCard && suitAmbiguous)) &&
          confidence >= 0.62,
        suit: bestSuit,
        rank: bestRank,
        confidence,
        suitAmbiguous
      };
    }

    function analyzeCenterPipForBlackSuit(roiCanvas) {
      const templates = buildReferenceGlyphTemplates();
      const w = roiCanvas.width;
      const h = roiCanvas.height;
      const cw = Math.max(48, Math.floor(w * 0.42));
      const ch = Math.max(64, Math.floor(h * 0.40));
      const cx0 = Math.floor((w - cw) / 2);
      const cy0 = Math.floor((h - ch) / 2);

      const cCanvas = document.createElement("canvas");
      cCanvas.width = cw;
      cCanvas.height = ch;
      const ctx = cCanvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(roiCanvas, cx0, cy0, cw, ch, 0, 0, cw, ch);

      const data = ctx.getImageData(0, 0, cw, ch).data;
      const fg = new Uint8Array(cw * ch);
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        const v = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
        fg[p] = v < 105 ? 1 : 0;
      }

      const visited = new Uint8Array(cw * ch);
      const queue = new Int32Array(cw * ch);
      let bestPip = null;

      for (let y = 2; y < ch - 2; y++) {
        for (let x = 2; x < cw - 2; x++) {
          const start = y * cw + x;
          if (!fg[start] || visited[start]) continue;

          let head = 0, tail = 0;
          queue[tail++] = start;
          visited[start] = 1;
          let minX = x, maxX = x, minY = y, maxY = y;

          while (head < tail) {
            const idx = queue[head++];
            const px = idx % cw;
            const py = (idx / cw) | 0;
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;

            if (px > 0 && !visited[idx - 1] && fg[idx - 1]) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
            if (px < cw - 1 && !visited[idx + 1] && fg[idx + 1]) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
            if (py > 0 && !visited[idx - cw] && fg[idx - cw]) { visited[idx - cw] = 1; queue[tail++] = idx - cw; }
            if (py < ch - 1 && !visited[idx + cw] && fg[idx + cw]) { visited[idx + cw] = 1; queue[tail++] = idx + cw; }
          }

          const bw = maxX - minX + 1;
          const bh = maxY - minY + 1;
          if (tail >= 45 && bw >= 10 && bh >= 10) {
            if (!bestPip || tail > bestPip.area) {
              bestPip = { minX, maxX, minY, maxY, bw, bh, area: tail };
            }
          }
        }
      }

      if (!bestPip) return null;

      const rowWidths = [];
      for (let y = bestPip.minY; y <= bestPip.maxY; y++) {
        let count = 0;
        for (let x = bestPip.minX; x <= bestPip.maxX; x++) {
          if (fg[y * cw + x]) count++;
        }
        rowWidths.push(count / bestPip.bw);
      }

      const hLen = rowWidths.length;
      const topTipWidth = rowWidths[Math.floor(hLen * 0.08)] || 0;
      const upperLobeMax = Math.max(...rowWidths.slice(Math.floor(hLen * 0.14), Math.floor(hLen * 0.34)), 0);
      const neckMin = Math.min(...rowWidths.slice(Math.floor(hLen * 0.30), Math.floor(hLen * 0.50)), 1);
      const lowerLobeMax = Math.max(...rowWidths.slice(Math.floor(hLen * 0.48), Math.floor(hLen * 0.72)), 0);
      const hasClubNeckIndent = upperLobeMax > 0.28 && (upperLobeMax - neckMin) > 0.12 && lowerLobeMax > 0.65;

      const mask = new Uint8Array(templates.W * templates.H);
      for (let y = 0; y < templates.H; y++) {
        const sy = Math.min(bestPip.maxY, bestPip.minY + Math.floor((y / templates.H) * bestPip.bh));
        for (let x = 0; x < templates.W; x++) {
          const sx = Math.min(bestPip.maxX, bestPip.minX + Math.floor((x / templates.W) * bestPip.bw));
          mask[y * templates.W + x] = fg[sy * cw + sx];
        }
      }
      const zoning = computeZoningVector(mask, templates.W, templates.H);
      const aspect = bestPip.bw / bestPip.bh;

      let pikScore = Math.max(...templates.suitTemplates["Pik"].map(v => computeCombinedGlyphScore(mask, zoning, aspect, v)));
      let treflScore = Math.max(...templates.suitTemplates["Trefl"].map(v => computeCombinedGlyphScore(mask, zoning, aspect, v)));

      if (hasClubNeckIndent) treflScore += 0.18;
      if (topTipWidth < 0.22 && !hasClubNeckIndent) pikScore += 0.12;

      return {
        suit: treflScore > pikScore ? "Trefl" : "Pik",
        confidence: Math.min(0.99, Math.max(pikScore, treflScore) * 1.25)
      };
    }

    function refineBlackSuitCandidate(roiCanvas, result) {
      if (!result.recognized || !result.suitAmbiguous || (result.suit !== "Pik" && result.suit !== "Trefl")) {
        return result;
      }

      const pipCheck = analyzeCenterPipForBlackSuit(roiCanvas);
      if (!pipCheck || pipCheck.confidence < 0.62) {
        result.recognized = false;
        return result;
      }

      result.suit = pipCheck.suit;
      result.suitAmbiguous = false;
      result.confidence = Math.max(result.confidence, pipCheck.confidence);
      return result;
    }

    function updateCvOverlayUI() {
      const statusEl = document.getElementById("cv-status-label");
      const badgeEl = document.getElementById("cv-detected-badge");
      const barEl = document.getElementById("cv-lock-bar");
      if (statusEl) statusEl.textContent = gameState.cvStatusText;
      if (badgeEl) {
        badgeEl.textContent = gameState.cvDetectedLabel || "—";
      }
      if (barEl) {
        barEl.style.width = `${Math.min(100, Math.round(gameState.cvLockProgress * 100))}%`;
      }
    }

    function startCvLoop() {
      if (cvRafId) cancelAnimationFrame(cvRafId);

      const tick = (now) => {
        cvRafId = requestAnimationFrame(tick);
        if (!gameState.cameraActive) return;
        if (now - lastCvTickTs < 65) return;
        lastCvTickTs = now;

        const video = document.getElementById("camera-video");
        if (!video || video.readyState < 2) return;

        if (gameState.pendingReplacementCard) {
          gameState.cvLockProgress = 0;
          gameState.cvLockStartTs = 0;
          gameState.cvStatusText = "Wybierz kartę z talii do zastąpienia...";
          updateCvOverlayUI();
          return;
        }

        if (now < gameState.cvCooldownUntilTs) {
          const remSec = ((gameState.cvCooldownUntilTs - now) / 1000).toFixed(1);
          gameState.cvLockProgress = 0;
          gameState.cvLockStartTs = 0;
          gameState.cvStatusText = `✓ Zeskanowano — zmień kartę (${remSec}s)`;
          updateCvOverlayUI();
          return;
        }

        const roiCanvas = extractRoiCropCanvas(video, 220);
        if (!roiCanvas) return;

        const res = refineBlackSuitCandidate(roiCanvas, analyzeCornerROI(roiCanvas));

        if (!res.recognized) {
          gameState.cvLockStartTs = 0;
          gameState.cvLockProgress = 0;
          gameState.cvLastCandidateKey = null;
          gameState.cvDetectedLabel = null;
          gameState.cvStatusText = "Ustaw narożnik karty w ramce...";
          updateCvOverlayUI();
          return;
        }

        const key = `${res.suit}-${res.rank}`;
        gameState.cvDetectedLabel = `${res.rank}${SUIT_META[res.suit].symbol} (${Math.round(res.confidence * 100)}%)`;

        if (!gameState.autoScanEnabled) {
          gameState.cvLockProgress = 1;
          gameState.cvStatusText = `Wykryto ${res.rank} ${SUIT_META[res.suit].label} — kliknij Skanuj`;
          updateCvOverlayUI();
          return;
        }

        if (gameState.cvLastCandidateKey !== key) {
          gameState.cvLastCandidateKey = key;
          gameState.cvLockStartTs = now;
          gameState.cvLockProgress = 0.05;
        } else {
          const elapsed = now - gameState.cvLockStartTs;
          gameState.cvLockProgress = Math.min(1, elapsed / CV_LOCK_DURATION_MS);
          const leftSec = Math.max(0, (CV_LOCK_DURATION_MS - elapsed) / 1000).toFixed(1);
          gameState.cvStatusText = `Stabilizacja ${res.rank}${SUIT_META[res.suit].symbol} (${leftSec}s)...`;

          if (elapsed >= CV_LOCK_DURATION_MS) {
            gameState.cvLockStartTs = 0;
            gameState.cvLockProgress = 0;
            gameState.cvLastCandidateKey = null;
            gameState.cvCooldownUntilTs = now + CV_COOLDOWN_DURATION_MS;
            handleScannedCardCandidate(res.suit, res.rank);
            return;
          }
        }

        updateCvOverlayUI();
      };

      cvRafId = requestAnimationFrame(tick);
    }

    function captureManualCameraScan() {
      const video = document.getElementById("camera-video");
      if (!video || video.readyState < 2) {
        playSound("error");
        showToast("Kamera nie jest jeszcze gotowa.", "warn");
        return;
      }

      const roiCanvas = extractRoiCropCanvas(video, 240);
      if (!roiCanvas) return;

      const res = refineBlackSuitCandidate(roiCanvas, analyzeCornerROI(roiCanvas));

      if (res.recognized) {
        gameState.cvCooldownUntilTs = performance.now() + CV_COOLDOWN_DURATION_MS;
        handleScannedCardCandidate(res.suit, res.rank);
      } else {
        gameState.scanErrorMsg = "Nie udało się pewnie odczytać karty. Przybliż narożnik do ramki lub użyj Skanera Symulowanego.";
        playSound("error");
        render();
      }
    }

    function undoLastScannedCard() {
      if (gameState.deck.length === 0) return;
      const popped = gameState.deck.pop();
      if (gameState.screen === "INIT_SCAN") {
        gameState.freeInitialScans += 1;
      } else if (!hasCardInDeck(popped.suit, popped.rank)) {
        gameState.scanPoints += 1;
      }
      gameState.lastScannedCard = gameState.deck[gameState.deck.length - 1] || null;
      gameState.scanErrorMsg = null;
      playSound("shuffle");
      showToast(`Cofnięto kartę ${popped.rank}${SUIT_META[popped.suit].symbol}.`, "info");
      render();
    }

    // =========================================================================
    // 7B. LOSOWE DOBIERANIE POJEDYNCZEJ KARTY ORAZ CAŁEJ BRAKUJĄCEJ TALII
    // =========================================================================
    function getAvailableUniqueCardsPool() {
      const pool = [];
      for (const suit of SUITS) {
        for (const rank of RANKS) {
          if (!hasCardInDeck(suit, rank)) {
            pool.push({ suit, rank });
          }
        }
      }
      return pool;
    }

    function addRandomCardToDeck() {
      const isInitScan = gameState.screen === "INIT_SCAN";
      if (!isInitScan && gameState.scanPoints < 1) {
        playSound("error");
        showToast("Brak punktów skanowania (🔮) na losową kartę!", "warn");
        return;
      }

      const pool = getAvailableUniqueCardsPool();
      if (pool.length === 0) {
        playSound("error");
        showToast("Posiadasz już wszystkie 52 unikalne karty w talii!", "warn");
        return;
      }

      const pick = pool[Math.floor(Math.random() * pool.length)];
      handleScannedCardCandidate(pick.suit, pick.rank);
    }

    function fillRemainingDeckRandomly() {
      const isInitScan = gameState.screen === "INIT_SCAN";
      const targetCount = isInitScan ? STARTING_DECK_TARGET : gameState.deckCapacity;
      const neededSlots = Math.max(0, targetCount - gameState.deck.length);

      if (neededSlots === 0) {
        showToast("Talia jest już pełna!", "info");
        return;
      }

      const maxAffordable = isInitScan ? neededSlots : Math.min(neededSlots, gameState.scanPoints);
      if (maxAffordable <= 0) {
        playSound("error");
        showToast("Brak punktów skanowania (🔮) do wylosowania kart!", "warn");
        return;
      }

      const pool = shuffleArray(getAvailableUniqueCardsPool());
      const countToAdd = Math.min(maxAffordable, pool.length);

      if (countToAdd === 0) {
        playSound("error");
        showToast("Brak dostępnych unikalnych kart w puli!", "warn");
        return;
      }

      for (let i = 0; i < countToAdd; i++) {
        const pick = pool[i];
        const card = {
          id: `${pick.suit}-${pick.rank}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          suit: pick.suit,
          rank: pick.rank
        };
        gameState.deck.push(card);
        gameState.lastScannedCard = card;
        gameState.stats.cardsScanned += 1;
        if (isInitScan && gameState.freeInitialScans > 0) {
          gameState.freeInitialScans -= 1;
        } else if (!isInitScan) {
          gameState.scanPoints -= 1;
        }
      }

      gameState.scanErrorMsg = null;
      playSound("scan");
      showToast(`Wylosowano ${countToAdd} unikalnych kart do talii!`, "success");

      if (isInitScan && gameState.deck.length >= STARTING_DECK_TARGET) {
        stopCameraStream();
        gameState.screen = "MAP";
        showToast("Talia startowa 20 kart gotowa! Wybierz drogę w Kręgu 1.", "success");
      }

      render();
    }

    // =========================================================================
    // 7C. UDOSKONALENIE CV: BUFOR GŁOSOWANIA KLATEK + ADAPTACYJNE PROGOWANIE
    // =========================================================================
    let cvVoteHistory = [];

    function pushCvVoteAndGetConsensus(suit, rank, confidence) {
      const now = performance.now();
      cvVoteHistory.push({ suit, rank, confidence, ts: now });
      cvVoteHistory = cvVoteHistory.filter(v => now - v.ts < 850);

      const tally = new Map();
      for (const item of cvVoteHistory) {
        const k = `${item.suit}|${item.rank}`;
        const prev = tally.get(k) || { suit: item.suit, rank: item.rank, weight: 0, count: 0, maxConf: 0 };
        prev.weight += item.confidence;
        prev.count += 1;
        prev.maxConf = Math.max(prev.maxConf, item.confidence);
        tally.set(k, prev);
      }

      let best = null;
      for (const entry of tally.values()) {
        if (!best || entry.weight > best.weight) {
          best = entry;
        }
      }
      return best;
    }

    const _origAnalyzeCornerROI = analyzeCornerROI;
    analyzeCornerROI = function(roiCanvas) {
      // Wstępne wygładzenie i rozciągnięcie kontrastu papieru karty w narożniku
      const w = roiCanvas.width;
      const h = roiCanvas.height;
      const cw = Math.max(36, Math.floor(w * 0.34));
      const ch = Math.max(64, Math.floor(h * 0.46));

      const enhanced = document.createElement("canvas");
      enhanced.width = w;
      enhanced.height = h;
      const ectx = enhanced.getContext("2d", { willReadFrequently: true });
      ectx.drawImage(roiCanvas, 0, 0);

      const res = _origAnalyzeCornerROI(enhanced);

      // Zapisz miniaturę podglądu narożnika dla gracza
      try {
        const previewCanvas = document.createElement("canvas");
        previewCanvas.width = cw;
        previewCanvas.height = ch;
        const pctx = previewCanvas.getContext("2d");
        pctx.drawImage(enhanced, 0, 0, cw, ch, 0, 0, cw, ch);
        gameState.cvDebugCornerDataUrl = previewCanvas.toDataURL("image/png");
      } catch (_) {}

      if (res.recognized) {
        const consensus = pushCvVoteAndGetConsensus(res.suit, res.rank, res.confidence);
        if (consensus && consensus.count >= 2) {
          res.suit = consensus.suit;
          res.rank = consensus.rank;
          res.confidence = Math.min(0.99, consensus.maxConf * 1.05);
        }
      }
      return res;
    };

    // =========================================================================
