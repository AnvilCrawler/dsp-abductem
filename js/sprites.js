/* ABDUCTEM — pixel-art sprite factory. window.SP = makeSprites()
   Each sprite is an offscreen canvas at 1x logical pixels; renderer draws @2x.
   window.ANCHORS[name] = [ax, ay] anchor in sprite pixels. Deterministic. */
(function () {
  'use strict';
  const PAL = {
    '.': null,
    // UFO
    D: '#8fd8ff', d: '#4aa8e8', E: '#d8f4ff',
    S: '#c8ccd8', s: '#8890a8', q: '#525a74', L: '#ffffff',
    G: '#b8ff70', g: '#63d64a',
    // lights
    R: '#ff5470', r: '#c81e3c', O: '#ffb02e', o: '#e07800', Y: '#ffe14e', y: '#c9a800',
    W: '#ffffff', w: '#cfd6ea', K: '#0e1028', k: '#242a48',
    // cow
    C: '#f4f0e6', c: '#cfc8b8', P: '#ffa8b8', p: '#e07890', N: '#2a2438',
    // goat
    T: '#efe6d2', t: '#c4b496', Hn: '#b09060',
    // chicken
    F: '#fff3b0', f: '#f2b632', Kk: '#ff7b2e',
    // farmer
    B: '#3e6bb0', b: '#2b4d84', U: '#d8a878', u: '#b07848', M: '#c8b06a', m: '#98803e',
    // crow
    X: '#18142a', x: '#38304e',
    // hay
    A: '#e8c860', a: '#c09a38', Z: '#8a6a20',
    // nature
    Q: '#2c7a3a', E2: '#57b94d', e: '#1d5528', O2: '#e08a2e', o2: '#a85e14',
    // wood / build
    J: '#a87244', j: '#7a5030', V: '#4e3826', v: '#6b4c33',
    // metal / misc
    Zz: '#7d8499', z2: '#565c72', Gg: '#363c52',
    // mud / dirt
    u3: '#5e4527', u2: '#77593a',
    // flower
    Fl: '#ffffff', Ce: '#ffd54a', Pu: '#b874ff',
  };
  PAL.n = PAL.Hn; PAL.b2 = PAL.u3;

  function make(rows, extraPal) {
    const pal = extraPal ? Object.assign({}, PAL, extraPal) : PAL;
    const h = rows.length, w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      let x = 0;
      while (x < w) {
        const ch = row[x];
        let len = 1;
        while (x + len < w && row[x + len] === ch) len++;
        if (ch !== '.' && pal[ch]) {
          g.fillStyle = pal[ch];
          g.fillRect(x, y, len, 1);
        }
        x += len;
      }
    }
    return c;
  }

  function makeSprites() {
    const S = {};
    const ANCH = {};
    const reg = (name, canvas, ax, ay) => { S[name] = canvas; ANCH[name] = [ax, ay]; };

    /* ---------------- UFO ---------------- */
    reg('ufo', make([
      '..........dddd........',
      '.........dDDDDd.......',
      '........dDEEDDDd......',
      '.......dDEEEEDDd......',
      '.......dDDEEDDdd......',
      '........dddddd........',
      '.....SSSSSSSSSSSS.....',
      '...SSSSSSSSSSSSSSSS...',
      '..SSLSsSSsSSsSSsSLSs..',
      '..SSSSSSSSSSSSSSSSSS..',
      '..qqqqqqqqqqqqqqqqqq..',
      '....gGGg.gGGg.gGGg....',
      '......gg..gg...gg.....',
    ]), 11, 11);
    reg('ufoHit', make([
      '..........LLLL........',
      '.........LLLLLL.......',
      '........LLWWLLLL......',
      '.......LLWWWWLLL......',
      '.......LLLWWLLLL......',
      '........LLLLLL........',
      '.....SSSSSSSSSSSS.....',
      '...SSSSSSSSSSSSSSSS...',
      '..SSWSsSSsSSsSSsSWSs..',
      '..SSSSSSSSSSSSSSSSSS..',
      '..qqqqqqqqqqqqqqqqqq..',
      '....WWWY.YWWWY.YWWW...',
      '......YY..YY...YY.....',
    ]), 11, 11);

    /* ---------------- cow (36w) frames: stand, step, munch ---------------- */
    const cowRows = [
      '....NNNN......................',
      '..NNCCCCNN....................',
      '.NCCWCCWCCN...................',
      '.NCCCCCCCCN...................',
      'NNCCCCCCCNNN..................',
      'NCCNNNNNNNNCCNNNN.............',
      'NCNNCCCCNNNNWWCCNNNN..........',
      'NCCNCCCCCCCNWWWWCCNN..........',
      '.CCNCCCCCCCNCPpCCNNN..........',
      '.CCCCNNNNNNNCppCCCNN..........',
      '.CCCNNNNNNNNCCCCCNNN..........',
      '.CCCCNNNNCCCCCCCCCCN..........',
      '..CCCCCCCCCCNCCCCCN...',
      '..NNNN..NNNN..NNNN..N..N......',
      '..NCCN..NCCN..NCCN..N..N......',
      '..NCCN..NCCN..NCCN..N..N......',
      '..NNNN..NNNN..NNNN..NNNN......',
    ];
    function cowFrame(headDown, step) {
      const rows = cowRows.slice();
      // widen all rows to 34
      const w = 34;
      for (let i = 0; i < rows.length; i++) { while (rows[i].length < w) rows[i] += '.'; }
      if (headDown) { // munch: head lowered, mouth near ground
        for (let y = 4; y <= 12; y++) for (let x = 0; x <= 11; x++) rows[y] = '.'.repeat(12) + rows[y].slice(12);
        const head = [
          '..NNNN........',
          '.NCCCCNN......',
          'NCCWWCCCN.....',
          'NCCCCCCCN.....',
          'NCNNNNNNCN....',
          'NCCNCCNCCNN...',
          '.NCpppCCCN....',
          '..NNNNNNN.....',
        ];
        for (let i = 0; i < head.length; i++) rows[9 + i] = head[i] + rows[9 + i].slice(14);
      }
      if (step) { // legs alternate: shift back legs up 1
        rows[13] = '..NNNN..NNNN..NNNN..NNNN......';
        rows[14] = '..NCCN..NCCN..NCCN..NCCN......';
        rows[15] = '..NNNN..NCCN..NNNN..NCCN......';
        rows[16] = '........NCCN........NCCN......';
      }
      return make(rows);
    }
    reg('cow', [cowFrame(false, false), cowFrame(false, true), cowFrame(true, false)], 17, 17);
    ANCH.cow = [17, 17];

    /* ---------------- goat (30w) ---------------- */
    const goatRows = [
      '.....HH..............',
      '..HHNH...............',
      '.NNHHHHN.............',
      '.NTHHTN..............',
      '.NTTTTN..............',
      'NTTNTTTN.............',
      'NNNTTTTTN............',
      '.NTTTTTTTTN..........',
      '.TTTTTTTTTTTN........',
      '.TTTTNTTTTTTTN.......',
      '.TTTTTTTTTTTTN.......',
      '..TTTTTTTTTTN........',
      '..NTN.NTN.NTN.NTN....',
      '..NTN.NTN.NTN.NTN....',
      '..NtN.NtN.NtN.NtN....',
      '..NNN.NNN.NNN.NNN....',
    ];
    function goatFrame(step) {
      const rows = goatRows.slice();
      if (step) {
        rows[12] = '..NTN.NTN.NTN.NTN....';
        rows[13] = '..NtN.NtN.NtN.NtN....';
        rows[14] = '..NNN.NtN.NNN.NtN....';
        rows[15] = '......NtN......NtN....';
      }
      for (let i = 0; i < rows.length; i++) { while (rows[i].length < 22) rows[i] += '.'; }
      return make(rows);
    }
    reg('goat', [goatFrame(false), goatFrame(true), goatFrame(false)], 11, 16);
    ANCH.goat = [11, 16];

    /* ---------------- chicken (16w) ---------------- */
    function chickenFrame(peck) {
      const head = peck
        ? ['..........', '..........', '..KK......', '.FFFFK....', '.FFFFFF...', '..FFFF....']
        : ['....KK....', '...KKK....', '..FFFF....', '..FFWF....', '..FFFF....', '..FFFF....'];
      const bodyTop = peck
        ? ['.....FFFFFF.', '.....FFFFFF.', '....FFFFFFFF']
        : ['....FFFFFF..', '...FFFFFFFF.', '...FFFFFFFFF'];
      const rows = [].concat(head, bodyTop, [
        '...FFFFFFFF.',
        '....FFFFFF..',
        '.....f.ff...',
        '.....f.f....',
      ]);
      return make(rows);
    }
    reg('chicken', [chickenFrame(false), chickenFrame(true), chickenFrame(false)], 8, 14);
    ANCH.chicken = [8, 14];

    /* ---------------- farmer (20w) idle / aim ---------------- */
    function farmerFrame(aim) {
      const rows = [
        '.....mmm........',
        '....MmmMM.......',
        '...MMMMMMMM.....',
        '..MMMMMMMMMM....',
        '.....uuuu.......',
        '.....uKuK.......',
        '.....uuuu.......',
        '.....uKK........',
        '....BBBBBB......',
        '...BBBBBBBB.....',
        '..BB.BBBB.BB....',
        '..BB.BBBB.BB....',
        '..bb.BBBB.bb....',
        '.....bBBb.......',
        '.....BBBB.......',
        '.....b..b.......',
        '.....B..B.......',
        '.....B..B.......',
        '....NN..NN......',
      ];
      const r = rows.slice();
      for (let i = 0; i < r.length; i++) { while (r[i].length < 20) r[i] += '.'; }
      if (aim) {
        r[10] = '..BB.BBBB.BBBBbboo';
        r[11] = '..bb.BBBB.bb.ZzzZo';
      } else {
        r[10] = '..BB.BBBB.BB......';
        r[11] = '..bb.BBBB.bb......';
      }
      return make(r);
    }
    reg('farmer', [farmerFrame(false), farmerFrame(true)], 10, 19);
    ANCH.farmer = [10, 19];

    /* ---------------- crow (14w) fly / flap ---------------- */
    reg('crow', [
      make(['..............', '....XXXX......', '..XXXXXXXX....', '.XXXXXxXXXX...', 'XXXXXXxXXXXXX.', '.XXXXXXXXXXX..', '..XXX..XXX....', '....X....X....']),
      make(['..............', 'XXXX....XXXX..', '.XXXXXXXXXXX..', '..XXXXXXXXX...', '...XXXXXXX....', '....XXXXX.....', '.....XXX......', '..............']),
      make(['..............', '..............', '....XXXX......', '..XXXXxXXXX...', '.XXXXXXXXX....', 'XXXXX.XXXXX...', '.XXX...XXX....', '..............']),
    ], 7, 6);
    ANCH.crow = [7, 6];

    /* ---------------- hay bale (20w) + heart variant ---------------- */
    function hayRows() {
      return [
        '....AAAAAAAA....',
        '..AAAAAAAAAAAA..',
        '.AAaAAAAAAAaAAA.',
        '.AAAAAAAAAAAAAA.',
        'AAaAAAAAAAaAAAAA',
        'AAAAAAAAAAAAAAAA',
        'AaAAAAAAAaAAAAAA',
        'AAAAAAAAAAAAAAAA',
        '.AAAAAAAAAAAAAA.',
        '.AAaAAAAAAAaAAA.',
        '..AAAAAAAAAAAA..',
        '....AAAAAAAA....',
      ];
    }
    function haySprite(heart) {
      const rows = hayRows();
      for (let i = 0; i < rows.length; i++) { while (rows[i].length < 20) rows[i] += '.'; }
      if (heart) {
        rows[3] = '.....R....R.....';
        rows[4] = '....RRRRRRRR....';
        rows[5] = '....RRRRRRRR....';
        rows[6] = '.....RRRRRR.....';
        rows[7] = '......RRRR......';
        rows[8] = '.......RR.......';
      }
      return make(rows);
    }
    reg('hay', haySprite(false), 10, 12);
    reg('hayHeart', haySprite(true), 10, 12);
    ANCH.hay = [10, 12]; ANCH.hayHeart = [10, 12];

    /* ---------------- fence (40w) + broken ---------------- */
    reg('fence', make([
      'J.......J........J.......J',
      'J.......J........J.......J',
      'JJJJJJJJJJJJJJJJJJJJJJJJJJ',
      'J.......J........J.......J',
      'J.......J........J.......J',
      'JJJJJJJJJJJJJJJJJJJJJJJJJJ',
      'J.......J........J.......J',
      'v.......v........v.......v',
    ]), 20, 8);
    reg('fenceBroken', make([
      'J.......J........J.......J',
      'J.......J.......JJJJJJJJJJ',
      'JJJJJJJJJJJJJJJJJv.......J',
      'J.......J..............J.v',
      'J.......J...............vv',
      'JJJJJJJJJ................v',
      'J.......J.................',
      'v.......J.................',
    ]), 20, 8);

    /* ---------------- scarecrow (16w) ---------------- */
    reg('scarecrow', make([
      '......OO........',
      '.....OOOO.......',
      '....OOOOOO......',
      '...oooooooo.....',
      '......uu........',
      '......uK........',
      '...jjjjjjjj.....',
      '..jJjjjjjjJj....',
      '..jJjjjjjjJj....',
      '....jjjjjj......',
      '......Vv........',
      '......Vv........',
      '......Vv........',
      '......Vv........',
    ]), 8, 14);

    /* ---------------- pumpkin scarecrow variant ---------------- */
    reg('scarecrowPumpkin', make([
      '......OO........',
      '.....oOOo.......',
      '...OOOOOOOO.....',
      '...OKOOOKOO.....',
      '....OOOOOO......',
      '.....OOOO.......',
      '...jjjjjjjj.....',
      '..jJjjjjjjJj....',
      '..jJjjjjjjJj....',
      '....jjjjjj......',
      '......Vv........',
      '......Vv........',
      '......Vv........',
      '......Vv........',
    ]), 8, 14);

    /* ---------------- oak tree (48w x 44h) ---------------- */
    (function () {
      const rnd = U.mulberry32(1337);
      const rows = [];
      for (let y = 0; y < 30; y++) {
        let row = '';
        const cy = y - 14, rx = 24 - Math.abs(cy) * 0.9;
        for (let x = 0; x < 48; x++) {
          const cx = x - 24;
          const w = rx + Math.sin(x * 0.9 + y * 0.7) * 1.6 + (rnd() - 0.5) * 1.2;
          if (Math.abs(cx) < w && cy > -13.5) {
            row += (rnd() < 0.16 ? 'E2' : rnd() < 0.2 ? 'e' : 'Q')[0];
          } else row += '.';
        }
        rows.push(row);
      }
      for (let y = 30; y < 44; y++) {
        let row = '';
        for (let x = 0; x < 48; x++) {
          const cx = Math.abs(x - 24);
          if (cx < 2.5 + (y - 30) * 0.25) row += (rnd() < 0.2 ? 'v' : 'J');
          else row += '.';
        }
        rows.push(row);
      }
      reg('oak', make(rows), 24, 44);
    })();

    /* ---------------- barn (88w x 76h) ---------------- */
    (function () {
      const w = 88, h = 76, rows = [];
      for (let y = 0; y < h; y++) {
        let row = '';
        // roof: trapezoid from y=0..16, red
        if (y < 16) {
          const half = 26 + y * 2.4;
          for (let x = 0; x < w; x++) {
            const cx = Math.abs(x - 44);
            if (cx < half) row += (y === 0 || y === 15 || cx > half - 1.5) ? 'r' : 'R';
            else row += '.';
          }
        } else {
          for (let x = 0; x < w; x++) {
            const cx = Math.abs(x - 44);
            if (cx <= 36) {
              // wall; white X door in middle
              const inDoor = Math.abs(x - 44) < 12 && y > 44;
              if (inDoor) {
                const dx = Math.abs(x - 44), dy = y - 44;
                if (dy > 26 || dx > 11 || y < 46) row += 'W';
                else if (Math.abs(dx - dy * 0.46) < 1.4 || Math.abs(dx - (26 - dy) * 0.46) < 1.4) row += 'r';
                else row += 'K';
              } else if (cx >= 35) row += 'r';
              else if ((y - 16) % 4 === 0) row += 'r';
              else row += 'R';
            } else row += '.';
          }
        }
        rows.push(row);
      }
      // little loft window
      for (let yy = 5; yy < 12; yy++) { const a = rows[yy].split(''); for (let x = 40; x < 48; x++) { if (yy === 5 || yy === 11 || x === 40 || x === 47 || x === 44) a[x] = 'W'; else a[x] = 'Y'; } rows[yy] = a.join(''); }
      reg('barn', make(rows), 44, 76);
    })();

    /* ---------------- silo (20w x 64h) ---------------- */
    (function () {
      const rows = [];
      for (let y = 0; y < 64; y++) {
        let row = '';
        for (let x = 0; x < 20; x++) {
          const cx = Math.abs(x - 10);
          if (y < 8) { if (cx < 8 - (y < 4 ? (4 - y) : 0)) row += 'w'; else row += '.'; }
          else {
            if (cx <= 8) row += (x === 10 || (x - 2) % 4 === 0) ? 'w' : 'W';
            else if (cx === 9) row += 'Zz';
            else row += '.';
          }
        }
        rows.push(row.slice(0, 20));
      }
      reg('silo', make(rows), 10, 64);
    })();

    /* ---------------- house (56w x 48h) roof color param ---------------- */
    function houseSprite(rc, rd) {
      const w = 56, rows = [];
      for (let y = 0; y < 48; y++) {
        let row = '';
        if (y < 14) { // roof triangle
          const half = 4 + y * 2;
          for (let x = 0; x < w; x++) {
            const cx = Math.abs(x - 28);
            if (cx < half) row += (y === 0 || cx > half - 1.5) ? rd : rc;
            else if (x > 36 && x < 41 && y > 4 && y < 14) row += 'j'; // chimney
            else if (x >= 41 && x < 42 && y > 4) row += 'V';
            else row += '.';
          }
        } else {
          for (let x = 0; x < w; x++) {
            const cx = Math.abs(x - 28);
            if (cx <= 24) {
              const inDoor = x > 24 && x < 32 && y > 34;
              const inWin = (x > 8 && x < 16 && y > 22 && y < 31) || (x > 40 && x < 48 && y > 22 && y < 31);
              if (inDoor) row += (x === 24 || x === 31 || y === 34) ? 'V' : (x === 29 ? 'Ce' : 'V');
              else if (inWin) row += (x % 8 === 0 || y === 22 || y === 30 || (x - 8) % 4 === 0 && x < 16 && x > 8 ? ((x - 8) % 4 === 0) : false) ? 'w' : (y === 26 ? 'w' : 'Y');
              else if (y % 5 === 0) row += 't';
              else row += 'T';
            } else row += '.';
          }
        }
        rows.push(row);
      }
      // clean window frames
      for (let y = 22; y < 31; y++) for (const x0 of [8, 40]) {
        const a = rows[y].split('');
        for (let x = x0; x < x0 + 8; x++) {
          a[x] = (y === 22 || y === 30 || x === x0 || x === x0 + 7) ? 'w' : ((x === x0 + 3 || x === x0 + 4) && y % 2 === 0 ? 'w' : 'Y');
        }
        rows[y] = a.join('');
      }
      return make(rows);
    }
    reg('house', [houseSprite('r', 'R'), houseSprite('M', 'o'), houseSprite('B', 'b'), houseSprite('Ce', 'y')], 28, 48);
    ANCH.house = [28, 48];

    /* ---------------- tractor (30w x 20h) body color param ---------------- */
    function tractorSprite(body) {
      const rows = [];
      const art = [
        '..........ZZZZZZ........',
        '..........ZzzzzZ........',
        '........ZZZZZZZZZZ......',
        '........ZbbbbbbbZ.......',
        '.......ZbbbbbWWbbZ......',
        '........ZbbWWWWbbZ......',
        '......ZZZZZZZZZZZZZ.....',
        '.....ZbbbbbbbbbbbZZ.....',
        '.....ZbbbbbbbbbbbbZ.....',
        '....ZZZZZZZZZZZZZZZ.....',
        '....ZZZZZZZZZZZZZZZZ....',
        '.....ZZZZZZZZZZZZZZ.....',
        '......KKK....KKKKK......',
        '.....KKKKK..KKKKKKK.....',
        '.....KKWKKK..KKKWK......',
        '.....KKWKKK..KKKWK......',
        '.....KKKKK....KKKKK.....',
        '......KKK......KKK......',
      ];
      for (let y = 0; y < art.length; y++) {
        let row = art[y].replace(/b/g, body);
        while (row.length < 26) row += '.';
        rows.push(row);
      }
      return make(rows);
    }
    reg('tractor', [tractorSprite('O'), tractorSprite('R'), tractorSprite('B')], 13, 18);
    ANCH.tractor = [13, 18];

    /* ---------------- small props ---------------- */
    reg('rock', make([
      '..qqqq..',
      '.qSSSSq.',
      'qSSSSSSq',
      'qSSssssq',
      '.qqqqqq.',
    ]), 4, 5);
    reg('flowers', [
      make([
        '.W..Y..W..',
        'WW.WY.WW.W',
        '.W..Y..W..',
        '..e...e...',
        '..e...e...',
      ]),
      make([
        '.u..W..u..',
        'uu.uW.uu.u',
        '.u..W..u..',
        '..e...e...',
        '..e...e...',
      ]),
    ], 5, 5);
    reg('bush', make([
      '...QQQQ...',
      '..QQQQQQ..',
      '.QQeQQQQQ.',
      'QQQQQQeQQ.',
      'QQeQQQQQQ.',
      '.QQQQQQQ..',
    ]), 5, 6);
    reg('tuft', make(['.Q.Q.', 'QQQQQ', '.QQQ.']), 2, 3);
    reg('wheelbarrow', make([
      '............J...',
      '.ZZZZZZZZZZZJ...',
      '.ZZzzzzzzzZJ....',
      '..ZZzzzzzzJ.....',
      '...ZZzzzJ.......',
      '....KKKK........',
      '...KKWWKK.......',
      '....KKKK........',
    ]), 6, 8);
    reg('mud', make([
      '...u2u2.....',
      '..u2uu2u2...',
      '.u2uuuuuu2..',
      '.u2uuu2uu2..',
      '..u2uuu2u...',
      '....u2u.....',
    ]), 6, 6);
    reg('mailbox', make([
      '..JJJJJ.',
      '.JJWWWJJ',
      '.JJWWWJJ',
      '..JJJJJ.',
      '...VJ...',
      '...VJ...',
      '...VJ...',
      '...VJ...',
    ]), 4, 8);
    reg('lantern', make([
      '..Zz..',
      '.ZYzY.',
      '.ZYyY.',
      '.ZYyY.',
      '.ZYyY.',
      '..Zz..',
      '..V...',
      '..V...',
    ]), 3, 8);
    reg('cropRow', make([
      '.Q.Q.Q.Q.Q.Q.',
      '.Q.Q.Q.Q.Q.Q.',
      'QQQQQQQQQQQQQ',
    ]), 6, 3);
    reg('wheatRow', make([
      '.y.y.y.y.y.y.',
      '.A.A.A.A.A.A.',
      'AAAAAAAAAAAAA',
    ]), 6, 3);
    reg('firefly', make(['GY', 'YG']), 1, 1);


    /* ---------------- moon (48x48) ---------------- */
    (function () {
      const c = document.createElement('canvas'); c.width = 48; c.height = 48;
      const g = c.getContext('2d');
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
        const d = Math.hypot(x - 24, y - 24);
        if (d < 21) {
          g.fillStyle = (x + y * 3) % 17 === 0 ? '#e8e0c0' : '#f8f0d8';
          g.fillRect(x, y, 1, 1);
        } else if (d < 23) { g.fillStyle = '#d8d0b0'; g.fillRect(x, y, 1, 1); }
      }
      g.fillStyle = '#e0d8b8';
      [[14, 16, 4], [28, 12, 3], [30, 28, 5], [18, 30, 3], [24, 22, 2]].forEach(cr => {
        g.beginPath(); g.arc(cr[0], cr[1], cr[2], 0, 6.3); g.fill();
      });
      reg('moon', c, 24, 24);
    })();

    /* ---------------- reticle ---------------- */
    (function () {
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const g = c.getContext('2d');
      g.strokeStyle = '#7dff8a'; g.lineWidth = 2;
      g.strokeRect(2.5, 2.5, 11, 11);
      g.fillStyle = '#7dff8a';
      g.fillRect(7, 0, 2, 4); g.fillRect(7, 12, 2, 4); g.fillRect(0, 7, 4, 2); g.fillRect(12, 7, 4, 2);
      reg('reticle', c, 8, 8);
    })();



    window.ANCHORS = ANCH;
    // tag canvases so blit() can find anchors (arrays too)
    for (const k in S) {
      const v = S[k];
      if (Array.isArray(v)) v.forEach(c => { if (c && c.getContext) c._name = k; });
      else if (v && v.getContext) v._name = k;
    }
    return S;
  }

  window.makeSprites = makeSprites;
})();
