'use strict';

const CallChrome = (() => {
  const white = '#fff';
  const red = '#ff453a';
  const green = '#30d158';
  const glass = '#22232aa8';
  const labels=()=>ScreenLocale.ui(state,'call');
  const callingCopy={en:'Calling',de:'Anruf wird aufgebaut',fr:'Appel en cours',es:'Llamando',
    'pt-BR':'Chamando',tr:'Aranıyor',it:'Chiamata in corso','zh-TW':'正在撥號',ja:'発信中',ko:'통화 연결 중'};

  function label(c, value, x, y, size, color = white, weight = 500, align = 'center', width = 900) {
    c.save();
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = `${weight} ${size}px ${ScreenLocale.fontFamily(state,'call')}`;
    const measured=c.measureText(value).width;
    if(measured>width)c.font=`${weight} ${Math.max(size*.65,size*width/measured)}px ${ScreenLocale.fontFamily(state,'call')}`;
    c.fillStyle = color;
    c.fillText(value, x, y, width);
    c.restore();
  }

  function icon(c, name, x, y, size, color = white) {
    c.save();
    c.translate(x, y);
    c.scale(size / 24, size / 24);
    c.translate(-12, -12);
    c.fillStyle = c.strokeStyle = color;
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 1.9;

    if (name === 'phone' || name === 'end') {
      if (name === 'end') { c.translate(12, 12); c.rotate(2.38); c.translate(-12, -12); }
      c.fill(new Path2D('M4 2h3c1 0 1.4.6 1.5 1.5l.8 4c.1.8-.2 1.4-.9 1.9l-1.6 1.1a15 15 0 0 0 6.7 6.7l1.1-1.6c.5-.7 1.1-1 1.9-.9l4 .8c.9.1 1.5.6 1.5 1.5v3c0 1.1-.9 2-2 2C10 22 2 14 2 4c0-1.1.9-2 2-2Z'));
    } else if (name === 'video' || name === 'video-off') {
      rr(c, 1, 6, 15, 12, 2, color);
      c.fill(new Path2D('M16 10l5-3q2-1 2 1v8q0 2-2 1l-5-3Z'));
      if (name === 'video-off') {
        const slash = new Path2D('M3 3l18 18');
        c.strokeStyle = '#18171c';
        c.lineWidth = 3.3;
        c.stroke(slash);
        c.strokeStyle = color;
        c.lineWidth = 1.45;
        c.stroke(slash);
      }
    } else if (name === 'flip') {
      c.fill(new Path2D('M4 4h3l2-2h6l2 2h3a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z'));
      c.strokeStyle = '#18171c';
      c.lineWidth = 1.4;
      c.stroke(new Path2D('M8 8a5 5 0 0 1 9 4m-2-1 2 2 2-2M16 17a5 5 0 0 1-9-4m-2 1 2-2 2 2'));
    } else if (name === 'message') {
      rr(c, 2, 4, 20, 14, 6, color);
      c.fill(new Path2D('M6 16v5l6-4Z'));
    } else if (name === 'more' || name === 'keypad') {
      const rows = name === 'more' ? [12] : [6, 12, 18];
      for (const cy of rows) for (const cx of [6, 12, 18]) {
        c.beginPath(); c.arc(cx, cy, 1.55, 0, 2 * Math.PI); c.fill();
      }
    } else {
      const paths = {
        mic: 'M9 7a3 3 0 0 1 6 0v4a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
        'mic-off': 'M9 6a3 3 0 0 1 6 0v5m-6-1v2a3 3 0 0 0 4 3m5-3v1.5M5 11v2a7 7 0 0 0 10 5.7M12 20v3m-4 0h8M2 2l20 20',
        effects: 'M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14Zm-5 12 6-6m-1-10v.2M4 4l.2.2M1 12h.2M4 20l.2-.2M20 4l-.2.2M23 12h-.2M20 20l-.2-.2',
        speaker: 'M3 9h4l5-4v14l-5-4H3Zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
        plus: 'M12 5v14M5 12h14',
        clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
        cross: 'M6 6l12 12M18 6 6 18',
        chevron: 'M5 9l7 7 7-7',
      };
      if (paths[name]) c.stroke(new Path2D(paths[name]));
    }
    c.restore();
  }

  function circle(c, name, x, y, radius, color, pressed = false) {
    const r = pressed ? radius * 0.88 : radius;
    rr(c, x - r, y - r, r * 2, r * 2, r, color);
    icon(c, name, x, y, r * 0.87);
  }

  function fade(c, top, bottom) {
    const gradient = c.createLinearGradient(0, 0, 0, 1920);
    gradient.addColorStop(0, top);
    gradient.addColorStop(.32, '#09091012');
    gradient.addColorStop(.63, '#09091008');
    gradient.addColorStop(1, bottom);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1920);
  }

  function elapsed(value) {
    const seconds = Math.floor(value);
    return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
  }

  function videoControls(c, config, point, name) {
    if (config.videoLayout === 'messenger') {
      c.save();
      c.shadowColor = '#0009';
      c.shadowBlur = 8;
      icon(c, 'chevron', 77, 150, 60);
      if (config.showBrand !== false) label(c, config.brandLabel || 'PolyBuzz', 540, 150, 34, '#f2f0f4', 500);
      c.restore();

      rr(c, 0, 1611, 1080, 309, [67, 67, 0, 0], '#303033eb');
      rr(c, 487, 1627, 106, 13, 6.5, '#ffffff40');
      circle(c, 'video', 155, 1757, 85, '#ffffff32');
      circle(c, 'flip', 411, 1757, 85, '#ffffff32');
      circle(c, 'mic', 667, 1757, 85, '#ffffff32');
      circle(c, 'end', 923, 1757, 85, '#ff3b30');
      return;
    }

    if (config.videoLayout === 'bottom') {
      label(c, name, 540, 180, 61, white, 650);
      if(!config.hideTimer)timer(c,config,point.offset);
      rr(c, 233, 1601, 614, 169, 84, '#22232abc');
      circle(c, 'mic', 353, 1685, 61, glass);
      circle(c, 'video', 540, 1685, 61, glass);
      circle(c, 'end', 727, 1685, 65, red);
      return;
    }

    if (config.videoLayout === 'two-rows') {
      const controls = [
        ['effects', labels().effects, 125],
        ['mic-off', labels().mute, 387],
        ['flip', labels().flip, 649],
        ['cross', labels().end, 911],
      ];
      c.save();
      c.shadowColor = '#0009';
      c.shadowBlur = 8;
      for (const [glyph, title, x] of controls) {
        if (glyph === 'cross') circle(c, glyph, x, 1470, 78, red);
        else icon(c, glyph, x, 1470, 78);
        label(c, title, x, 1590, 33, white, 500, 'center', 242);
      }
      icon(c, 'video-off', 155, 1743, 60);
      label(c, labels().cameraOff, 212, 1743, 32, white, 600, 'left', 445);
      icon(c, 'speaker', 711, 1743, 60);
      label(c, labels().speaker, 762, 1743, 32, white, 600, 'left', 290);
      c.restore();
      return;
    }

    rr(c, 95, 121, 890, 142, 71, '#26262ecf');
    label(c, name, 156, 192, 44, white, 650, 'left', 346);
    circle(c, 'mic', 573, 192, 49, glass);
    circle(c, 'video', 685, 192, 49, glass);
    circle(c, 'more', 796, 192, 49, glass);
    circle(c, 'cross', 909, 192, 49, red);
  }

  function incoming(c, config, point, portrait) {
    const name = config.name.trim() || labels().unknown;
    const isVideo = config.connectedMode === 'video';
    const action = isVideo ? 'video' : 'phone';
    const kind = config.brandLabel || 'PolyBuzz';
    const pulse=CallModel.ringPulse(point,config.ringMotion!==false);
    const accept=(x,y,r)=>{
      const cx=x+(pulse?.x??0);
      if(pulse){
        const {spread,settle}=pulse;
        const show=.78*Math.min(1,spread/.23)*(1-spread)**1.45*settle;
        const outer=r*(1.07+.22*spread), feather=r*.055;
        const glow=c.createRadialGradient(cx,y,Math.max(r,outer-feather),cx,y,outer+feather);
        glow.addColorStop(0,'rgba(53,234,148,0)');
        glow.addColorStop(.55,'rgba(105,239,169,.66)');
        glow.addColorStop(1,'rgba(53,234,148,0)');
        c.save();
        c.globalAlpha=show;
        c.fillStyle=glow;
        c.beginPath();c.arc(cx,y,outer+feather,0,2*Math.PI);c.fill();
        c.restore();
      }
      circle(c,action,cx,y,r,green,point.pressed);
    };

    if (config.incomingLayout === 'banner') {
      rr(c, 42, 118, 996, 190, 83, '#292831ee');
      pic(c, portrait, 80, 163, 100, 100, 50);
      label(c, name, 211, config.showBrand === false ? 213 : 194, 47, white, 650, 'left', 432);
      if (config.showBrand !== false) label(c, kind, 211, 245, 31, '#c9c7cc', 450, 'left', 405);
      circle(c, 'end', 760, 213, 60, red);
      accept(914, 213, 60);
      return;
    }

    if (config.incomingLayout === 'minimal') {
      pic(c, portrait, 447, 297, 186, 186, 93);
      if (config.showBrand !== false) label(c, kind, 540, 532, 39, '#e1e0e3');
      label(c, name, 540, 618, 82, white, 650);
      circle(c, 'end', 300, 1640, 93, red);
      accept(780, 1640, 93);
      label(c, labels().decline, 300, 1771, 37, white, 500, 'center', 390);
      label(c, labels().accept, 780, 1771, 37, white, 500, 'center', 390);
      return;
    }

    if (config.showBrand !== false) label(c, kind, 540, 289, 43, '#f2f0f4', 500);
    label(c, name, 540, 414, 119, white, 720);
    icon(c, 'clock', 312, 1432, 49);
    icon(c, 'message', 768, 1432, 49);
    label(c, labels().remind, 312, 1493, 34, white, 500, 'center', 390);
    label(c, labels().message, 768, 1493, 34, white, 500, 'center', 390);
    circle(c, 'end', 312, 1656, 99, red);
    accept(768, 1656, 99);
    label(c, labels().decline, 312, 1794, 39, white, 500, 'center', 390);
    label(c, labels().accept, 768, 1794, 39, white, 500, 'center', 390);
  }

  function timer(c,config,offset){
    if(config.connectedMode==='voice') label(c,elapsed(offset),540,410,44,'#eeedf1');
    else if(config.videoLayout==='bottom') label(c,elapsed(offset),540,241,38,'#eeedf1');
    else label(c,elapsed(offset),540,318,42,'#eeedf1');
  }

  function connected(c, config, point) {
    const name = config.name.trim() || labels().unknown;
    if (config.connectedMode === 'video') {
      videoControls(c, config, point, name);
      return;
    }

    label(c, name, 540, 308, 90, white, 640);
    if(point.calling){
      const copy=(callingCopy[ScreenLocale.locale(state,'call')]||callingCopy.en)+'.'.repeat(1+Math.floor(point.elapsed/.34)%3);
      label(c,copy,540,410,44,'#eeedf1');
    }else if(!config.hideTimer)timer(c,config,point.offset);
    if(point.calling){
      if(config.showBrand!==false)label(c,config.brandLabel||'PolyBuzz',540,199,34,'#f2f0f4',500);
      circle(c,'end',540,1725,91,red);
      return;
    }
    if (config.voiceLayout !== 'minimal') {
      const rows = [
        [['mic', labels().mute], ['keypad', labels().keypad], ['speaker', labels().audio]],
        [['plus', labels().addCall], ['video', labels().video], ['more', labels().more]],
      ];
      rows.forEach((row, rowIndex) => row.forEach(([name, title], index) => {
        const x = 265 + 275 * index, y = 1165 + 257 * rowIndex;
        circle(c, name, x, y, 82, glass);
        label(c, title, x, y + 120, 36, white, 500, 'center', 247);
      }));
    }
    circle(c, 'end', 540, 1725, 91, red);
  }

  function render(c, config, point, portrait, paintVideo, { uiOnly = false } = {}) {
    c.clearRect(0, 0, 1080, 1920);
    c.save();
    if (!uiOnly) rr(c, 0, 0, 1080, 1920, 0, '#16151c');
    if (point.phase === 'empty' || (uiOnly && point.phase !== 'connected')) { c.restore(); return; }
    const dark = config.connectedMode === 'voice' && point.phase === 'connected';
    const twoRows = point.phase === 'connected' && config.connectedMode === 'video' && config.videoLayout === 'two-rows';
    if (!uiOnly) {
      const blur = point.phase === 'ended' ? 27 : dark ? 38 : 0;
      if (blur) c.filter = 'blur(' + blur + 'px)';
      if (!paintVideo() && portrait) pic(c, portrait, 0, 0, 1080, 1920, 0);
      c.filter = 'none';
      if (twoRows) {
        const shade = c.createLinearGradient(0, 1220, 0, 1920);
        shade.addColorStop(0, '#0000');
        shade.addColorStop(1, '#0007');
        c.fillStyle = shade;
        c.fillRect(0, 1220, 1080, 700);
      } else {
        const messenger = point.phase === 'connected' && config.connectedMode === 'video' && config.videoLayout === 'messenger';
        if (messenger) fade(c, '#11111763', '#11111824');
        else fade(c, dark ? '#14131bd9' : '#111117a3', dark ? '#121219fc' : '#111118ed');
        if (dark) rr(c, 0, 0, 1080, 1920, 0, '#14131b63');
      }
    }
    // This layout has its own controls only; no status or home indicator in the original.
    if (twoRows) {
      connected(c, config, point);
      c.restore();
      return;
    }
    status(c);
    if (point.phase === 'incoming') incoming(c, config, point, portrait);
    else if (point.phase === 'connected') connected(c, config, point);
    else {
      rr(c, 0, 0, 1080, 1880, 0, '#0b0a1370');
      label(c, labels().ended, 540, 418, 47, '#f0edf3');
      label(c, config.name.trim() || labels().unknown, 540, 328, 84, white, 650);
    }
    homebar(c);
    c.restore();
  }

  return { render, timer };
})();
