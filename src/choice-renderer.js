import { CHOICE_PRESETS, CHOICE_FONTS, choiceHasAlpha, getChoiceFrame } from "./choice-model.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function textLines(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const token of text.match(/\s+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu) || []) {
    if (line && ctx.measureText(line + token).width > width) {
      lines.push(line.trimEnd());
      line = "";
    }
    if (!line && !token.trim()) continue;
    for (const character of token) {
      if (line && ctx.measureText(line + character).width > width) {
        lines.push(line.trimEnd());
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

function fitText(ctx, text, width, height, requestedSize, weight, family) {
  let size = Math.max(8, Math.min(requestedSize, Math.floor(height / 1.27)));
  let lines, font, lineHeight;
  do {
    font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    lines = textLines(ctx, text, width);
    lineHeight = size * 1.27;
    if (lines.length * lineHeight <= height || size === 8) break;
    size--;
  } while (true);
  const capacity = Math.max(1, Math.floor(height / lineHeight));
  if (lines.length > capacity) {
    lines.length = capacity;
    const tail = Array.from(lines[capacity - 1]);
    while (tail.length && ctx.measureText(tail.join("") + "…").width > width) tail.pop();
    lines[capacity - 1] = tail.join("") + "…";
  }
  return { lines, font, lineHeight };
}

export function measureChoices(ctx, project, previewUnit) {
  const { width, height } = ctx.canvas;
  const unit = previewUnit ?? Math.min(width, height) / 720;
  const question = project.showQuestion ? project.question.trim() : "";
  const questionHeight = question ? Math.min(height * 0.22, project.questionSize * unit * 2.65) : 0;
  const questionGap = question ? 24 * unit : 0;
  const horizontalMargin = 16 * unit;
  const verticalMargin = 26 * unit;
  const scaleRoom = project.mode === "scale" ? project.scale / 100 : project.mode === "reveal" ? 0 : 0.06;
  const count = project.options.length;
  const columns = Math.min(project.columns, count);
  const rows = Math.ceil(count / columns);
  const maxWidth = width - 2 * horizontalMargin;
  const groupWidth = Math.min(maxWidth, width * project.width / 100);
  const requestedHeight = project.height * unit;
  const requestedGap = project.gap * unit;
  const available = height - 2 * verticalMargin - questionHeight - questionGap;
  const fit = Math.min(1, available / (requestedHeight * (rows + scaleRoom) + requestedGap * (rows - 1)));
  const cardHeight = requestedHeight * fit;
  const gap = requestedGap * fit;
  const horizontalGap = columns === 1 ? 0 : Math.min(gap, groupWidth * 0.18);
  const cardWidth = (groupWidth - horizontalGap) / (columns + scaleRoom);
  const contentWidth = (cardWidth * (columns + scaleRoom) + horizontalGap) / 2;
  const widthEdge = horizontalMargin + contentWidth;
  const centerX = clamp(width * project.x / 100, widthEdge, width - widthEdge);
  const groupHeight = questionHeight + questionGap + rows * cardHeight + (rows - 1) * gap;
  const topEdge = verticalMargin + cardHeight * scaleRoom / 2;
  const groupTop = clamp(height * project.y / 100 - groupHeight / 2, topEdge, height - topEdge - groupHeight);
  const padding = Math.min(cardWidth * 0.09, 25 * unit);
  const theme = CHOICE_PRESETS[project.preset];
  const themed = theme?.family;
  const ornament = theme?.motif && project.ornaments !== false ? Math.min(cardHeight * .53, cardWidth * .105) : 0;
  const letterWidth = project.letters ? (themed
    ? Math.min(cardWidth * .25, cardHeight * .82, 72 * unit)
    : Math.min(cardWidth * 0.18, 44 * unit)) : 0;
  const family = CHOICE_FONTS[project.font];
  const textWidth = project.alignment === "center"
    ? cardWidth - 2 * (padding + Math.max(letterWidth, ornament))
    : cardWidth - 2 * padding - letterWidth - ornament;
  return {
    unit, ornament, groupTop, questionHeight, centerX, cardWidth, cardHeight, padding, letterWidth,
    heading: fitText(ctx, question, Math.min(groupWidth, 2 * (Math.min(centerX, width - centerX) - horizontalMargin)),
      questionHeight || 1, project.questionSize * unit, 700, themed ? CHOICE_FONTS.serif : family),
    cards: project.options.map((option, index) => ({
      x: centerX + (columns === 2 && !(count % 2 && index === count - 1)
        ? (index % 2 ? 1 : -1) * (cardWidth + horizontalGap) / 2 : 0),
      y: groupTop + questionHeight + questionGap + cardHeight / 2 + Math.floor(index / columns) * (cardHeight + gap),
      style: option.colors || {},
      text: fitText(ctx, option.text.trim(), textWidth, cardHeight * 0.78, project.size * unit, project.weight, family),
    })),
  };
}

function cardPath(ctx, width, height, radius, shape, motif) {
  const x = -width / 2, y = -height / 2;
  let r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (shape === "rounded" && motif === "petals") {
    const corner = Math.min(height / 2, width / 2, 1.8 * r);
    ctx.roundRect(x, y, width, height, [corner, r * .35, corner, r * .35]);
  } else if (shape === "bevel") {
    ctx.moveTo(x + r, y);
    ctx.lineTo(-x - r, y);
    ctx.lineTo(-x, y + r);
    ctx.lineTo(-x, -y - r);
    ctx.lineTo(-x - r, -y);
    ctx.lineTo(x + r, -y);
    ctx.lineTo(x, -y - r);
    ctx.lineTo(x, y + r);
    ctx.closePath();
  } else if (shape === "ticket") {
    const notch = Math.min(height * 0.17, width * 0.1);
    r = Math.min(r, height / 2 - notch);
    ctx.moveTo(x + r, y);
    ctx.arcTo(-x, y, -x, 0, r);
    ctx.lineTo(-x, -notch);
    ctx.arc(-x, 0, notch, -Math.PI / 2, Math.PI / 2, true);
    ctx.arcTo(-x, -y, 0, -y, r);
    ctx.arcTo(x, -y, x, 0, r);
    ctx.lineTo(x, notch);
    ctx.arc(x, 0, notch, Math.PI / 2, -Math.PI / 2, true);
    ctx.arcTo(x, y, 0, y, r);
    ctx.closePath();
  } else {
    ctx.roundRect(x, y, width, height, shape === "pill" ? height / 2 : r);
  }
}

function surfaceFill(ctx, color, height, finish) {
  if (finish === "flat") return color;
  const tint = finish === "glass" ? 32 : finish === "neon" ? 15 : 12;
  const channels = color.slice(1).match(/../g).map((value) => parseInt(value, 16));
  const mix = (target, percentage) =>
    `rgb(${channels.map((channel) => Math.round(channel + (target - channel) * percentage / 100)).join(" ")})`;
  const gradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
  gradient.addColorStop(0, mix(255, tint));
  gradient.addColorStop(0.48, color);
  gradient.addColorStop(1, mix(0, finish === "neon" ? 23 : 4));
  return gradient;
}

function drawText(ctx, text, x, y, color, alignment = "center", snap = false, outline = false) {
  ctx.font = text.font;
  ctx.textBaseline = "middle";
  ctx.textAlign = alignment;
  ctx.fillStyle = color;
  // Effects keep their continuous scale. Snap only stationary text anchors
  // to the final raster's grid (not card positions or moving geometry).
  const transform = snap ? ctx.getTransform() : null;
  text.lines.forEach((line, index) => {
    const baseline = y + (index - (text.lines.length - 1) / 2) * text.lineHeight;
    const pixel = (value, shift) => Math.round(value + shift) - shift;
    if (outline) ctx.strokeText(line, x, baseline);
    ctx.fillText(line, transform ? pixel(x, transform.e) : x,
      transform ? pixel(baseline, transform.f) : baseline);
  });
}

function cursor(ctx, x, y, unit, opacity, project) {
  ctx.save();
  ctx.translate(x, y);
  const scale = unit * project.cursorSize / 100;
  ctx.scale(scale, scale);
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  if (project.cursorStyle === "dot") {
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
  } else {
    ctx.moveTo(0, 0);
    ctx.lineTo(2, 36);
    ctx.lineTo(10, 28);
    ctx.lineTo(17, 40);
    ctx.lineTo(23, 36);
    ctx.lineTo(16, 25);
    ctx.lineTo(28, 24);
    ctx.closePath();
  }
  ctx.fillStyle = project.cursorColor;
  ctx.strokeStyle = "#122041";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function storyFill(ctx, color, end, width, height, finish) {
  if (!end) return surfaceFill(ctx, color, height, finish);
  const gradient = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, end);
  return gradient;
}

function ornamentArt(ctx, motif, x, size, ink, chosen) {
  if (!motif || !size) return;
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(size, size);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.globalAlpha *= chosen ? .98 : .72;
  ctx.lineWidth = .035;
  const sparkle = (x, y, r) => {
    ctx.beginPath();
    ctx.moveTo(x, y-r);
    ctx.quadraticCurveTo(x+.06*r,y-.08*r,x+.78*r,y);
    ctx.quadraticCurveTo(x+.06*r,y+.08*r,x,y+r);
    ctx.quadraticCurveTo(x-.06*r,y+.08*r,x-.78*r,y);
    ctx.quadraticCurveTo(x-.06*r,y-.08*r,x,y-r);
    ctx.fill();
  };
  if (motif === "stars") {
    sparkle(-.05, .03, .45);
    sparkle(.31, -.31, .17);
    sparkle(-.4, .28, .13);
  } else if (motif === "moon") {
    ctx.beginPath();
    ctx.arc(-.06, 0, .34, -.46*Math.PI, 1.24*Math.PI, true);
    ctx.bezierCurveTo(-.28,.21,.12,.34,.22,.19);
    ctx.arc(-.06,0,.34,.2*Math.PI,.03*Math.PI,true);
    ctx.bezierCurveTo(.03,.11,-.19,-.15,-.017,-.337);
    ctx.fill();
    sparkle(.24,-.22,.18);
  } else if (motif === "petals") {
    ctx.rotate(-.3);
    for (let i=0;i<5;i++) {
      ctx.rotate(2*Math.PI/5);
      ctx.beginPath();
      ctx.moveTo(0,-.055);
      ctx.bezierCurveTo(-.12,-.11,-.2,-.48,0,-.36);
      ctx.bezierCurveTo(.2,-.48,.12,-.11,0,-.055);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0,0,.045,0,2*Math.PI); ctx.fill();
  } else if (motif === "letter") {
    ctx.rotate(-.16);
    ctx.beginPath(); ctx.roundRect(-.37,-.24,.74,.48,.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-.35,-.2); ctx.lineTo(0,.05); ctx.lineTo(.35,-.2); ctx.stroke();
  } else if (motif === "deco") {
    for (const dx of [-.14,.14]) {
      ctx.beginPath(); ctx.moveTo(dx,-.36); ctx.lineTo(dx+.21,0);
      ctx.lineTo(dx,.36); ctx.lineTo(dx-.21,0); ctx.closePath(); ctx.stroke();
    }
  } else if (motif === "pop") {
    ctx.lineWidth=.075; ctx.lineCap="round";
    for (const angle of [-.75,0,.75]) {
      ctx.save(); ctx.rotate(angle); ctx.beginPath(); ctx.moveTo(.14,0); ctx.lineTo(.39,0); ctx.stroke(); ctx.restore();
    }
  } else {
    ctx.lineWidth=.055; ctx.lineJoin="round";
    ctx.beginPath(); ctx.moveTo(-.15,-.23); ctx.lineTo(.1,0); ctx.lineTo(-.15,.23); ctx.stroke();
  }
  ctx.restore();
}

function storyBadge(ctx, theme, index, chosen, x, r, color, active, family) {
  ctx.save();
  ctx.translate(x, 0);
  if (["letter","deco","moon","ribbon"].includes(theme.motif)) {
    ctx.font = `italic 600 ${r * 1.32}px Georgia,serif`;
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String.fromCharCode(65 + index), -r*.23, r*.08);
    ctx.lineWidth = r*.046;
    if (theme.motif === "letter") ctx.setLineDash([r*.15,r*.12]);
    ctx.beginPath(); ctx.moveTo(r*.98,-r*.84); ctx.lineTo(r*.98,r*.84); ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  if (theme.mark === "gem") {
    ctx.rotate(Math.PI / 4);
    ctx.roundRect(-r * .82, -r * .82, r * 1.64, r * 1.64, r * .32);
    ctx.rotate(-Math.PI / 4);
  } else {
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
  }
  ctx.fillStyle = chosen ? color : theme.badge;
  ctx.fill();
  if (!chosen) {
    drawText(ctx, {font: `700 ${r * 1.02}px ${family}`, lines: [String.fromCharCode(65 + index)], lineHeight: 0}, 0, r * .04, color);
  } else {
    ctx.scale(r, r);
    ctx.beginPath();
    if (theme.mark === "heart") {
      ctx.moveTo(0, .55);
      ctx.bezierCurveTo(-1.24, -.26, -.43, -.92, 0, -.36);
      ctx.bezierCurveTo(.43, -.92, 1.24, -.26, 0, .55);
      ctx.fillStyle = active;
      ctx.fill();
    } else {
      ctx.moveTo(-.47, 0);
      ctx.lineTo(-.12, .34);
      ctx.lineTo(.48, -.36);
      ctx.strokeStyle = active;
      ctx.lineWidth = .18;
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderChoices(ctx, project, schedule, layout, seconds, { exportText = false } = {}) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (!choiceHasAlpha(project)) {
    ctx.fillStyle = project.background;
    ctx.fillRect(0, 0, width, height);
  }
  const frame = getChoiceFrame(project, schedule, seconds);
  const { centerX, cardWidth, cardHeight, unit, padding, letterWidth, cards } = layout;
  const theme = CHOICE_PRESETS[project.preset];
  const story = !!theme?.family;
  ctx.save();
  if (story) {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1.5, project.questionSize * .095) * unit;
    ctx.strokeStyle = "#28172a";
    ctx.shadowColor = "#18081a66";
    ctx.shadowBlur = 5 * unit;
    ctx.shadowOffsetY = 2 * unit;
  }
  drawText(ctx, layout.heading, centerX, layout.groupTop + layout.questionHeight / 2, project.questionColor, "center", exportText, story);
  ctx.restore();

  cards.forEach((card, index) => {
    const chosen = frame.selected && index === project.final;
    const hovering = !frame.selected && frame.hover === index;
    const emphasis = chosen ? 1 : hovering ? (project.mode === "highlight" ? 0.52 : 0.33) * frame.hoverPulse : 0;
    const bounceSize = project.mode === "scale" ? Math.min(project.scale, 6) : 6;
    const lift = story && chosen && project.mode === "reveal" && project.columns === 1
      ? Math.min(.035, (width - 2 * Math.abs(card.x - width / 2) - 6 * unit) / cardWidth - 1, project.gap / project.height) : 0;
    const scale = 1 + Math.max(0, lift) + (chosen ? frame.bounce * bounceSize :
      hovering && project.mode === "scale" ? project.scale * frame.hoverPulse : 0) / 100;
    const { fill = project.fill, border = project.border, text = project.text, active = project.active, activeText = project.activeText } = card.style;

    ctx.save();
    const highlight = chosen ? active : project.hoverColor;
    ctx.translate(card.x, card.y);
    ctx.scale(scale, scale);
    cardPath(ctx, cardWidth, cardHeight, project.radius * unit, project.shape, theme?.motif);
    const fade = story && frame.selected && !chosen ? (project.preset === "cupid" ? .65 : .82) : 1;
    const painted = !card.style.fill && project.fill === theme?.fill && project.finish === theme?.finish;
    const accent = !card.style.active && highlight === theme?.active && project.finish === theme?.finish;
    ctx.shadowColor = story ? "#27112c50" : "#10193270";
    ctx.shadowBlur = project.shadow * unit;
    ctx.shadowOffsetY = project.shadow * unit * 0.38;
    ctx.globalAlpha = fade * project.opacity / 100 * (1 - emphasis);
    ctx.fillStyle = storyFill(ctx, fill, painted && theme?.baseEnd, cardWidth, cardHeight, project.finish);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.globalAlpha = project.activeOpacity / 100 * emphasis;
    ctx.fillStyle = storyFill(ctx, highlight, accent && theme?.end, cardWidth, cardHeight, project.finish);
    ctx.fill();
    ctx.globalAlpha = fade;
    if (project.stroke) {
      ctx.strokeStyle = story && chosen ? activeText : chosen || hovering ? highlight : border;
      ctx.lineWidth = (story && chosen ? Math.max(2.5, project.stroke) : project.stroke) * unit;
      if (project.finish === "neon") {
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 12 * unit;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (story && project.ornaments !== false) {
      const ink = chosen ? activeText : text;
      if (theme.motif === "petals" || theme.motif === "stars") {
        ctx.save();
        ctx.clip();
        const glow = ctx.createRadialGradient(cardWidth*.38,0,0,cardWidth*.38,0,cardHeight*1.4);
        glow.addColorStop(0, chosen ? "#ffffff35" : theme.active+"2a");
        glow.addColorStop(1, "#ffffff00");
        ctx.fillStyle=glow;
        ctx.globalAlpha *= (chosen ? project.activeOpacity : project.opacity)/100;
        ctx.fillRect(-cardWidth/2,-cardHeight/2,cardWidth,cardHeight);
        ctx.restore();
      }
      const offset = cardWidth/2 - padding - layout.ornament*.36;
      if (theme.motif === "deco" && project.stroke) {
        const inset = Math.min(5 * unit, cardHeight * .08);
        ctx.save();
        cardPath(ctx,cardWidth-2*inset,cardHeight-2*inset,Math.max(0,project.radius*unit-inset),project.shape);
        ctx.lineWidth = unit;
        ctx.globalAlpha *= .5;
        ctx.strokeStyle = chosen ? ink : border;
        ctx.stroke();
        ctx.restore();
      }
      ornamentArt(ctx, theme.motif, offset, layout.ornament, ink, chosen);
      if (!project.letters && project.alignment === "center") {
        ctx.save();
        ctx.scale(-1,1);
        ornamentArt(ctx, theme.motif, offset, layout.ornament, ink, chosen);
        ctx.restore();
      }
    }
    if (story && project.letters) {
      const radius = letterWidth * .365;
      storyBadge(ctx, theme, index, chosen, -cardWidth / 2 + padding + radius, radius,
        chosen ? activeText : text, active, CHOICE_FONTS[project.font]);
    } else if (project.letters) {
      const font = `700 ${Math.min(project.size * 0.73 * unit, cardHeight * 0.42)}px ${CHOICE_FONTS[project.font]}`;
      ctx.globalAlpha = 0.67;
      drawText(ctx, {font, lines:[String.fromCharCode(65 + index)], lineHeight:0},
        -cardWidth / 2 + padding, 0, chosen ? activeText : text, "left", exportText && scale === 1);
      ctx.globalAlpha = 1;
    }
    drawText(ctx, card.text, project.alignment === "center" ? 0 : -cardWidth / 2 + padding + letterWidth,
      0, chosen ? activeText : text, project.alignment, exportText && scale === 1);
    ctx.restore();
  });

  if (project.mode !== "cursor" || seconds < project.delay * schedule.rate) return;
  const to = cards[frame.to];
  const from = cards[frame.from] ?? { x: to.x + unit * 76, y: to.y + unit * 64 };
  const progress = frame.selected ? 1 : 1 - (1 - frame.progress) ** 3;
  const cursorX = Math.min(width - 32 * unit * project.cursorSize / 100,
    from.x + (to.x - from.x) * progress + cardWidth * 0.36);
  const cursorY = from.y + (to.y - from.y) * progress + cardHeight * 0.14;
  if (project.ripple && frame.selected && frame.since < 0.35) {
    const ripple = frame.since / 0.35;
    ctx.save();
    ctx.globalAlpha = (1 - ripple) * 0.8;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5 * unit;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, (5 + ripple * 20) * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  cursor(ctx, cursorX, cursorY, unit, frame.selected ? clamp(1 - (frame.since - 0.24) / 0.24, 0, 1) : 1, project);
}
