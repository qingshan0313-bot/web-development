export const CHOICE_LIMIT = 8;

export const CHOICE_PRESETS = {
  softOutline: {
    label: "轻透线框", finish: "flat", shape: "rounded",
    fill: "#6e8aa4", border: "#59738e", text: "#223a53",
    active: "#327ba5", activeText: "#123a55", opacity: 14, activeOpacity: 25,
    stroke: 2, radius: 14, shadow: 0,
  },
  frame: { label: "瓷白 · Frame", finish: "sheen", shape: "rounded", fill: "#ffffff", border: "#d4dfe9", text: "#35506c", active: "#285cda", activeText: "#ffffff", opacity: 100, stroke: 1, radius: 16 },
  ink: { label: "午夜蓝", finish: "sheen", shape: "rounded", fill: "#172439", border: "#40516b", text: "#f4f7fb", active: "#365fba", activeText: "#ffffff", opacity: 95, stroke: 2, radius: 18 },
  outline: { label: "细白描边", finish: "flat", shape: "rounded", fill: "#ffffff", border: "#ffffff", text: "#ffffff", active: "#ffffff", activeText: "#163053", opacity: 0, stroke: 3, radius: 12 },
  mint: { label: "海盐薄荷", finish: "glass", shape: "pill", fill: "#bcefe2", border: "#5cbaaa", text: "#113e3b", active: "#14786e", activeText: "#ffffff", opacity: 87, stroke: 2, radius: 22 },
  ticket: { label: "琥珀票券", finish: "sheen", shape: "ticket", fill: "#ffefd4", border: "#d89853", text: "#624125", active: "#9d4b27", activeText: "#ffffff", opacity: 100, stroke: 2, radius: 12 },
  bevel: { label: "钛灰切角", finish: "sheen", shape: "bevel", fill: "#465875", border: "#adc8ef", text: "#f2f6ff", active: "#1a45aa", activeText: "#ffffff", opacity: 96, stroke: 2, radius: 18 },
  frosted: { label: "薄雾玻璃", finish: "glass", shape: "rounded", fill: "#c3e1ff", border: "#f2f8ff", text: "#132e54", active: "#254b9b", activeText: "#ffffff", opacity: 64, stroke: 2, radius: 24 },
  neon: { label: "蓝紫微光", finish: "neon", shape: "pill", fill: "#171a3c", border: "#87dcff", text: "#e6f8ff", active: "#6340ae", activeText: "#ffffff", opacity: 83, stroke: 3, radius: 22 },
};

export const CHOICE_MODES = [
  ["reveal", "定时揭晓", "等待指定时间，直接亮起最终选项。"],
  ["cursor", "光标点选", "光标依次移到选项上，最后点选并显示点击波纹。"],
  ["scale", "交替缩放", "轮到的选项会放大，最终选项回弹一次。"],
  ["highlight", "无光标高亮", "高亮在选项间来回切换并逐渐放慢，最后落在最终选项。"],
];

export const CHOICE_SIZES = {
  portrait: [720, 1280],
  portraitHD: [1080, 1920],
  landscape: [1280, 720],
  landscapeHD: [1920, 1080],
  square: [1080, 1080],
};

export const CHOICE_FONTS = {
  sans: '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: '"Noto Serif CJK SC", "Songti SC", SimSun, Georgia, serif',
  mono: '"SFMono-Regular", Consolas, "PingFang SC", monospace',
};

export function choicePreset(key) {
  const { label, ...style } = CHOICE_PRESETS[key];
  return { activeOpacity: 100, ...style, hoverColor: style.active };
}

export const CHOICE_DEFAULTS = {
  showQuestion: true,
  question: "今天，想去哪里？",
  options: [
    { text: "去山野，听风" },
    { text: "去海边，放空" },
    { text: "留在家，看一场电影" },
  ],
  first: 0,
  final: 1,
  preset: "frame",
  ...choicePreset("frame"),
  columns: 1,
  width: 82,
  height: 98,
  gap: 22,
  x: 50,
  y: 50,
  alignment: "left",
  letters: true,
  font: "sans",
  size: 28,
  weight: 500,
  questionSize: 40,
  questionColor: "#253955",
  shadow: 0,
  mode: "reveal",
  delay: 2,
  hold: 2,
  passes: 2,
  interval: 0.45,
  movement: 0.24,
  cursorStyle: "arrow",
  cursorColor: "#ffffff",
  cursorSize: 100,
  ripple: true,
  scale: 8,
  lock: false,
  target: 6.5,
  audio: false,
  hover: true,
  hoverVolume: 40,
  click: true,
  clickVolume: 65,
  resolution: "portraitHD",
  fps: 30,
  format: "mov",
  alpha: true,
  background: "#e5ecf5",
  codec: "vp9",
  loop: false,
  backdrop: "checker",
};

export function choiceHasAlpha(project) {
  return project.format !== "mp4" && project.alpha;
}

export function buildChoiceSchedule(project) {
  const { first, final, mode, delay, hold } = project;
  const steps = [];
  let time = delay;
  if (mode !== "reveal") {
    const order = [first];
    let index = first;
    let direction = index === project.options.length - 1 ? -1 : 1;
    for (let pass = 0; pass < project.passes; pass++) {
      const end = direction > 0 ? project.options.length - 1 : 0;
      while (index !== end) {
        index += direction;
        order.push(index);
      }
      direction *= -1;
    }
    if (order.at(-1) === final) order.pop();
    order.forEach((option, index) => {
      const progress = index / Math.max(1, order.length - 1);
      const travel = mode === "cursor" ? project.movement : 0;
      const dwell = project.interval * (mode === "highlight" ? 0.6 + 0.8 * progress : 1);
      steps.push({ option, start: time, arrival: time + travel, end: time + travel + dwell });
      time += travel + dwell;
    });
    if (mode === "cursor") {
      steps.push({ option: final, start: time, arrival: time + project.movement, end: time + project.movement });
      time += project.movement;
    }
  }
  const rate = project.lock ? project.target / (time + hold) : 1;
  const chosenAt = time * rate;
  const duration = project.lock ? project.target : time + hold;
  const spans = [delay * rate, chosenAt - delay * rate, duration - chosenAt];
  const segments = ["等待", "切换选项", "最终选择"]
    .map((label, index) => ({ label, length: spans[index] }))
    .filter(({ length }) => length > 1e-7);
  return {
    steps,
    rate,
    chosenAt,
    duration,
    segments,
    sounds: [
      ...steps.filter(({ arrival }) => arrival < time).map(({ arrival }) => ({ at: arrival * rate, type: "hover" })),
      { at: chosenAt, type: "click" },
    ],
  };
}

export function getChoiceFrame(project, schedule, seconds) {
  const time = seconds / schedule.rate;
  const index = schedule.steps.findIndex(({ start, end }) => time >= start && time < end);
  const step = schedule.steps[index];
  const selected = seconds >= schedule.chosenAt;
  const hover = step && time >= step.arrival ? step.option : -1;
  const from = index > 0 ? schedule.steps[index - 1].option : -1;
  const progress = step && step.arrival > step.start
    ? Math.min(1, (time - step.start) / (step.arrival - step.start))
    : 1;
  const since = seconds - schedule.chosenAt;
  const bounce = selected && project.mode !== "reveal"
    ? Math.sin(Math.PI * Math.min(1, since / 0.32))
    : 0;
  const hoverPulse = hover >= 0
    ? Math.min(1, (time - step.arrival) / Math.min(0.12, (step.end - step.arrival) / 2),
      (step.end - time) / Math.min(0.12, (step.end - step.arrival) / 2))
    : 0;
  return { selected, hover, hoverPulse, bounce, from, to: step?.option ?? project.final, progress, since };
}
