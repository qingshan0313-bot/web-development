import { CHOICE_FONTS, choiceHasAlpha, getChoiceFrame } from "./choice-model.js";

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

export function measureChoices(ctx, project) {
  const { width, height } = ctx.canvas;
  const unit = Math.min(width, height) / 720;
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
  const letterWidth = project.letters ? Math.min(cardWidth * 0.18, 44 * unit) : 0;
  const family = CHOICE_FONTS[project.font];
  const textWidth = cardWidth - 2 * padding - letterWidth * (project.alignment === "center" ? 2 : 1);
  return {
    unit, groupTop, questionHeight, centerX, cardWidth, cardHeight, padding, letterWidth,
    heading: fitText(ctx, question, Math.min(groupWidth, 2 * (Math.min(centerX, width - centerX) - horizontalMargin)),
      questionHeight || 1, project.questionSize * unit, 700, family),
    cards: project.options.map((option, index) => ({
      x: centerX + (columns === 2 && !(count % 2 && index === count - 1)
        ? (index % 2 ? 1 : -1) * (cardWidth + horizontalGap) / 2 : 0),
      y: groupTop + questionHeight + questionGap + cardHeight / 2 + Math.floor(index / columns) * (cardHeight + gap),
      style: option.colors || {},
      text: fitText(ctx, option.text.trim(), textWidth, cardHeight * 0.78, project.size * unit, project.weight, family),
    })),
  };
}

function cardPath(ctx, width, height, radius, shape) {
  const x = -width / 2, y = -height / 2;
  let r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (shape === "bevel") {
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

function drawText(ctx, text, x, y, color, alignment = "center", snap = false) {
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

export function renderChoices(ctx, project, schedule, layout, seconds, { exportText = false } = {}) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (!choiceHasAlpha(project)) {
    ctx.fillStyle = project.background;
    ctx.fillRect(0, 0, width, height);
  }
  const frame = getChoiceFrame(project, schedule, seconds);
  const { centerX, cardWidth, cardHeight, unit, padding, letterWidth, cards } = layout;
  drawText(ctx, layout.heading, centerX, layout.groupTop + layout.questionHeight / 2, project.questionColor, "center", exportText);

  cards.forEach((card, index) => {
    const chosen = frame.selected && index === project.final;
    const hovering = !frame.selected && frame.hover === index;
    const emphasis = chosen ? 1 : hovering ? (project.mode === "highlight" ? 0.52 : 0.33) * frame.hoverPulse : 0;
    const bounceSize = project.mode === "scale" ? Math.min(project.scale, 6) : 6;
    const scale = 1 + (chosen ? frame.bounce * bounceSize :
      hovering && project.mode === "scale" ? project.scale * frame.hoverPulse : 0) / 100;
    const { fill = project.fill, border = project.border, text = project.text, active = project.active, activeText = project.activeText } = card.style;

    ctx.save();
    const highlight = chosen ? active : project.hoverColor;
    ctx.translate(card.x, card.y);
    ctx.scale(scale, scale);
    cardPath(ctx, cardWidth, cardHeight, project.radius * unit, project.shape);
    ctx.shadowColor = "#10193270";
    ctx.shadowBlur = project.shadow * unit;
    ctx.shadowOffsetY = project.shadow * unit * 0.38;
    ctx.globalAlpha = project.opacity / 100 * (1 - emphasis);
    ctx.fillStyle = surfaceFill(ctx, fill, cardHeight, project.finish);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.globalAlpha = project.activeOpacity / 100 * emphasis;
    ctx.fillStyle = surfaceFill(ctx, highlight, cardHeight, project.finish);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (project.stroke) {
      ctx.strokeStyle = chosen || hovering ? highlight : border;
      ctx.lineWidth = project.stroke * unit;
      if (project.finish === "neon") {
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 12 * unit;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (project.letters) {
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
