/* ============================================================
   WEATHER APP — app.js
   OpenWeatherMap API + Snap.SVG + TweenMax + Groq AI
   ============================================================ */

// --- DOM elements ---
const cityInput = document.querySelector("#cityInput");
const searchBtn = document.querySelector("#searchBtn");
const errorBox = document.querySelector("#errorBox");
const weatherCard = document.querySelector("#weatherCard");
const animLayer = document.querySelector(".anim-layer");
const aiBox = document.querySelector("#aiBox");
const aiText = document.querySelector("#aiText");

// --- Snap SVG ---
const innerSVG = Snap("#inner-svg");
const outerSVG = Snap("#outer-svg");
const backSVG = Snap("#back-svg");

const sunburst = Snap.select("#sunburst");
const sunCircle = Snap.select("#sun-circle");
const leafDef = Snap.select("#leaf");

const weatherContainer1 = Snap.select("#layer1");
const weatherContainer2 = Snap.select("#layer2");
const weatherContainer3 = Snap.select("#layer3");

const innerRainHolder1 = weatherContainer1.group();
const innerRainHolder2 = weatherContainer2.group();
const innerRainHolder3 = weatherContainer3.group();
const innerLeafHolder = weatherContainer1.group();
const innerSnowHolder = weatherContainer1.group();
const innerLightningHolder = weatherContainer1.group();

const outerSplashHolder = outerSVG.group();
const outerLeafHolder = outerSVG.group();
const outerSnowHolder = outerSVG.group();

// Leaf mask
const leafMask = outerSVG.rect();
outerLeafHolder.attr({ "clip-path": leafMask });

// --- Dimensions ---
let W = window.innerWidth;
let H = window.innerHeight;

// --- Clouds ---
const clouds = [
  { group: Snap.select("#cloud1") },
  { group: Snap.select("#cloud2") },
  { group: Snap.select("#cloud3") },
];

// --- Settings (animated with TweenMax) ---
const settings = {
  windSpeed: 1,
  rainCount: 0,
  leafCount: 0,
  snowCount: 0,
  cloudHeight: 120,
  cloudSpace: 40,
  cloudArch: 60,
  renewCheck: 5,
  splashBounce: 80,
};

// --- API config ---
const API_KEY = import.meta.env.VITE_OPENWEATHERMAP_KEY;
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const API_URL = (city) =>
  `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;

// --- Particles ---
let rain = [],
  leafs = [],
  snow = [];
let tickCount = 0;
let lightningTimeout;
let currentWeatherType = "none";

// --- Helper: remove finished particles from array ---
function cleanArray(arr) {
  return arr.filter((item) => item.paper);
}

// --- OpenWeatherMap ID → animation type ---
function owmIdToAnimType(id, temp) {
  if (id >= 200 && id < 300) return "thunder";
  if (id >= 300 && id < 400) return "rain";
  if (id >= 500 && id < 600) return "rain";
  if (id >= 600 && id < 700) return "snow";
  if (id >= 700 && id < 800) return "wind";
  if (id === 800) return temp <= 0 ? "snow" : "sun";
  if (id === 801) return temp <= 0 ? "snow" : "sun";
  if (id === 802) return "wind";
  if (id === 803) return "wind";
  if (id === 804) return "wind";
  return "wind";
}

// --- Init ---
init();
window.addEventListener("resize", onResize);
requestAnimationFrame(tick);

function init() {
  onResize();
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].offset = Math.random() * W;
    drawCloud(clouds[i], i);
  }
  TweenMax.set(sunburst.node, { opacity: 0 });
}

// --- Resize ---
function onResize() {
  W = window.innerWidth;
  H = window.innerHeight;

  innerSVG.attr({ width: W, height: H });
  outerSVG.attr({ width: W, height: H });
  backSVG.attr({ width: W, height: H });

  leafMask.attr({ x: 0, y: 0, width: W, height: H });

  TweenMax.set(sunburst.node, {
    transformOrigin: "50% 50%",
    x: W / 2,
    y: H / 2,
  });

  TweenMax.fromTo(
    sunburst.node,
    20,
    { rotation: 0 },
    { rotation: 360, repeat: -1, ease: Power0.easeInOut },
  );
}

// --- Draw cloud ---
function drawCloud(cloud, i) {
  const space = settings.cloudSpace * i;
  const height = space + settings.cloudHeight;
  const arch = height + settings.cloudArch + Math.random() * settings.cloudArch;
  const w = W;

  const pts = [
    "M" + [-w, 0].join(","),
    [w, 0].join(","),
    "Q" + [w * 2, height / 2].join(","),
    [w, height].join(","),
    "Q" + [w * 0.5, arch].join(","),
    [0, height].join(","),
    "Q" + [-w * 0.5, arch].join(","),
    [-w, height].join(","),
    "Q" + [-w * 2, height / 2].join(","),
    [-w, 0].join(","),
  ];

  if (!cloud.path) cloud.path = cloud.group.path();
  cloud.path.animate({ d: pts.join(" ") }, 0);
}

// --- Rain ---
function makeRain() {
  const lineWidth = Math.random() * 3;
  const lineLength = currentWeatherType === "thunder" ? 35 : 14;
  const x = Math.random() * (W - 40) + 20;

  const holders = [innerRainHolder1, innerRainHolder2, innerRainHolder3];
  const holder = holders[2 - Math.floor(lineWidth)] || innerRainHolder1;

  const line = holder.path("M0,0 0," + lineLength).attr({
    fill: "none",
    stroke: currentWeatherType === "thunder" ? "#aab0c0" : "#7ec8e3",
    strokeWidth: lineWidth,
    opacity: 0.7,
  });

  rain.push(line);

  TweenMax.fromTo(
    line.node,
    0.7,
    { x, y: -lineLength },
    {
      delay: Math.random(),
      y: H,
      ease: Power2.easeIn,
      onComplete: onRainEnd,
      onCompleteParams: [line, lineWidth, x, currentWeatherType],
    },
  );
}

function onRainEnd(line, width, x, type) {
  line.remove();
  line = null;
  rain = cleanArray(rain);
  if (rain.length < settings.rainCount) {
    makeRain();
    if (width > 2) makeSplash(x, type);
  }
}

// --- Splash ---
function makeSplash(x, type) {
  const splashLength = type === "thunder" ? 30 : 20;
  const splashBounce = type === "thunder" ? 120 : 100;
  const splashDistance = 80;
  const speed = type === "thunder" ? 0.7 : 0.5;
  const splashUp = -(Math.random() * splashBounce);
  const randomX = Math.random() * splashDistance - splashDistance / 2;

  const pts = [
    "M0,0",
    "Q" + randomX + "," + splashUp,
    randomX * 2 + "," + splashDistance,
  ];

  const splash = outerSplashHolder.path(pts.join(" ")).attr({
    fill: "none",
    stroke: type === "thunder" ? "#aab0c0" : "#7ec8e3",
    strokeWidth: 1,
    opacity: 0.6,
  });

  const pathLength = Snap.path.getTotalLength(splash);
  splash.node.style.strokeDasharray = splashLength + " " + pathLength;

  TweenMax.fromTo(
    splash.node,
    speed,
    {
      strokeWidth: 2,
      y: H,
      x: 20 + x,
      opacity: 1,
      strokeDashoffset: splashLength,
    },
    {
      strokeWidth: 0,
      strokeDashoffset: -pathLength,
      opacity: 1,
      onComplete: () => {
        splash.remove();
      },
      ease: SlowMo.ease.config(0.4, 0.1, false),
    },
  );
}

// --- Leaf ---
function makeLeaf() {
  const scale = 0.5 + Math.random() * 0.5;
  const colors = ["#76993E", "#4A5E23", "#6D632F"];
  const color = colors[Math.floor(Math.random() * colors.length)];

  const areaY = H / 2;
  const y = areaY + Math.random() * areaY;
  const endY = y - (Math.random() * areaY * 2 - areaY);

  let newLeaf, x, xBezier, endX;

  if (scale > 0.8) {
    newLeaf = leafDef.clone().appendTo(outerLeafHolder).attr({ fill: color });
    x = -100;
    xBezier = W / 2;
    endX = W + 50;
  } else {
    newLeaf = leafDef.clone().appendTo(innerLeafHolder).attr({ fill: color });
    x = -100;
    xBezier = W / 3;
    endX = W + 50;
  }

  leafs.push(newLeaf);

  const bezier = [
    { x, y },
    { x: xBezier, y: Math.random() * endY + endY / 3 },
    { x: endX, y: endY },
  ];

  TweenMax.fromTo(
    newLeaf.node,
    2,
    { rotation: Math.random() * 180, x, y, scale },
    {
      rotation: Math.random() * 360,
      bezier,
      ease: Power0.easeIn,
      onComplete: onLeafEnd,
      onCompleteParams: [newLeaf],
    },
  );
}

function onLeafEnd(l) {
  l.remove();
  l = null;
  leafs = cleanArray(leafs);
  if (leafs.length < settings.leafCount) makeLeaf();
}

// --- Snow ---
function makeSnow() {
  const scale = 0.5 + Math.random() * 0.5;
  const x = 20 + Math.random() * (W - 40);
  const y = -10;
  const endY = H + 10;

  const newSnow = (scale > 0.8 ? outerSnowHolder : innerSnowHolder)
    .circle(0, 0, 5)
    .attr({ fill: "rgba(255,255,255,0.85)" });

  snow.push(newSnow);

  TweenMax.fromTo(
    newSnow.node,
    3 + Math.random() * 5,
    { x, y },
    {
      y: endY,
      ease: Power0.easeIn,
      onComplete: onSnowEnd,
      onCompleteParams: [newSnow],
    },
  );
  TweenMax.fromTo(
    newSnow.node,
    1,
    { scale: 0 },
    { scale, ease: Power1.easeInOut },
  );
  TweenMax.to(newSnow.node, 3, {
    x: x + (Math.random() * 150 - 75),
    repeat: -1,
    yoyo: true,
    ease: Power1.easeInOut,
  });
}

function onSnowEnd(flake) {
  flake.remove();
  flake = null;
  snow = cleanArray(snow);
  if (snow.length < settings.snowCount) makeSnow();
}

// --- Lightning ---
function startLightningTimer() {
  if (lightningTimeout) clearTimeout(lightningTimeout);
  if (currentWeatherType === "thunder") {
    lightningTimeout = setTimeout(lightning, Math.random() * 6000);
  }
}

function lightning() {
  startLightningTimer();

  const pathX = 30 + Math.random() * (W - 60);
  const steps = 20;
  const yStep = 20;
  const points = [pathX + ",0"];

  for (let i = 0; i < steps; i++) {
    const lx = pathX + (Math.random() * yStep - yStep / 2);
    const ly = (H / steps) * (i + 1);
    points.push(lx + "," + ly);
  }

  const strike = weatherContainer1.path("M" + points.join(" ")).attr({
    fill: "none",
    stroke: "rgba(255,255,255,0.9)",
    strokeWidth: 2 + Math.random(),
  });

  TweenMax.to(strike.node, 1, {
    opacity: 0,
    ease: Power4.easeOut,
    onComplete: () => {
      strike.remove();
    },
  });
}

// --- Main loop ---
function tick() {
  tickCount++;
  if (tickCount % settings.renewCheck === 0) {
    if (rain.length < settings.rainCount) makeRain();
    if (leafs.length < settings.leafCount) makeLeaf();
    if (snow.length < settings.snowCount) makeSnow();
  }

  for (let i = 0; i < clouds.length; i++) {
    clouds[i].offset += settings.windSpeed / (i + 1);
    if (clouds[i].offset > W * 1.5) clouds[i].offset = -W * 0.5;
    clouds[i].group.transform("t" + clouds[i].offset + ",0");
  }

  requestAnimationFrame(tick);
}

// --- Set animation ---
function setAnimation(type) {
  currentWeatherType = type;

  animLayer.className = "anim-layer weather-" + type;

  const windMap = { wind: 3, sun: 20 };
  TweenMax.to(settings, 3, {
    windSpeed: windMap[type] || 0.5,
    ease: Power2.easeInOut,
  });

  const rainMap = { rain: 30, thunder: 80 };
  TweenMax.to(settings, 3, {
    rainCount: rainMap[type] || 0,
    ease: Power2.easeInOut,
  });

  TweenMax.to(settings, type === "wind" ? 3 : 1, {
    leafCount: type === "wind" ? 5 : 0,
    ease: type === "wind" ? Power2.easeInOut : Power2.easeOut,
  });

  TweenMax.to(settings, type === "snow" ? 3 : 1, {
    snowCount: type === "snow" ? 40 : 0,
    ease: type === "snow" ? Power2.easeInOut : Power2.easeOut,
  });

  if (type === "sun") {
    TweenMax.to(sunCircle.node, 4, {
      attr: { cx: W / 2, cy: H / 2 },
      ease: Power2.easeInOut,
    });
    TweenMax.to(sunburst.node, 4, {
      scale: 1.5,
      opacity: 0.6,
      x: W / 2,
      y: H / 2,
      ease: Power2.easeInOut,
    });
  } else {
    TweenMax.to(sunCircle.node, 2, {
      attr: { cx: W / 2, cy: -100 },
      ease: Power2.easeInOut,
    });
    TweenMax.to(sunburst.node, 2, {
      scale: 0.4,
      opacity: 0,
      ease: Power2.easeInOut,
    });
  }

  startLightningTimer();
}

// --- API fetch ---
searchBtn.addEventListener("click", async function () {
  const city = cityInput.value.trim();
  if (!city) {
    errorBox.classList.add("show");
    return;
  }

  try {
    const res = await fetch(API_URL(city));
    const data = await res.json();

    if (data.cod === 200) {
      errorBox.classList.remove("show");
      showWeather(data);
    } else {
      weatherCard.classList.remove("show");
      aiBox.classList.remove("show");
      errorBox.classList.add("show");
    }
  } catch (e) {
    errorBox.classList.add("show");
  }
});

cityInput.addEventListener("keydown", function (e) {
  if (e.key === "Enter") searchBtn.click();
});

function showWeather(data) {
  weatherCard.classList.add("show");
  cityInput.value = "";
  document.querySelector("#cityName").innerText = data.name;
  document.querySelector("#countryName").innerText = data.sys.country;
  document.querySelector("#weatherIcon").src =
    `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
  document.querySelector("#temperature").innerText = Math.round(data.main.temp);
  document.querySelector("#description").innerText =
    data.weather[0].description;
  document.querySelector("#humidity").innerText = data.main.humidity + "%";
  document.querySelector("#wind").innerText =
    Math.round(data.wind.speed * 3.6) + " km/h";
  document.querySelector("#feelsLike").innerText =
    Math.round(data.main.feels_like) + "°C";

  const animType = owmIdToAnimType(data.weather[0].id, data.main.temp);
  setAnimation(animType);
  getAICommentary(data);
}

// Expose for console testing
window.setAnimation = setAnimation;

// --- AI Commentary (Groq) ---
async function getAICommentary(data) {
  aiBox.classList.add("show", "loading");
  aiText.innerText = "Generating insight...";

  const prompt = `You are a friendly weather assistant. Write exactly 2-3 short sentences about the weather. Add 1-2 relevant emojis naturally in the text. Give one practical tip. Be warm and concise.

City: ${data.name}, ${data.sys.country}
Temperature: ${Math.round(data.main.temp)}°C
Feels like: ${Math.round(data.main.feels_like)}°C
Condition: ${data.weather[0].description}
Humidity: ${data.main.humidity}%
Wind: ${Math.round(data.wind.speed * 3.6)} km/h

Maximum 3 sentences. No labels or prefixes.`;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 80,
      }),
    });

    const result = await res.json();
    aiText.innerText =
      result.choices?.[0]?.message?.content || "No commentary available.";
    aiBox.classList.remove("loading");
  } catch (e) {
    aiText.innerText = "Could not load AI insight.";
    aiBox.classList.remove("loading");
  }
}
