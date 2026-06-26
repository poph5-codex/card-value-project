const state = {
  data: null
};

const fallbackData = {
  source: { name: "内置备用数据", status: "fallback" },
  packLevels: [
    {
      id: "fallback",
      name: "初级",
      cardCount: 2,
      probabilities: {
        oneStar: 0.4055,
        twoStar: 0.252,
        threeStar: 0.182,
        fourStar: 0.0965,
        fiveStar: 0.054,
        goldStar: 0.01
      },
      specialRule: "",
      legacyName: "原1星"
    }
  ],
  newCardProgress: [
    {
      range: "[0,10)",
      firstParticipation: 0.9,
      normalParticipation: 0.85,
      giftPack: 1,
      expectedDays: 1,
      overControlFactor: null,
      payAmount: null,
      increaseRate: 0.02
    }
  ]
};

const el = {
  sourceStatus: document.querySelector("#sourceStatus"),
  form: document.querySelector("#calculatorForm"),
  packSelect: document.querySelector("#packSelect"),
  progressSelect: document.querySelector("#progressSelect"),
  modeSelect: document.querySelector("#modeSelect"),
  packOpen: document.querySelector("#packOpen"),
  days: document.querySelector("#days"),
  pay: document.querySelector("#pay"),
  extraMultiplier: document.querySelector("#extraMultiplier"),
  packOpenValue: document.querySelector("#packOpenValue"),
  daysValue: document.querySelector("#daysValue"),
  payValue: document.querySelector("#payValue"),
  extraMultiplierValue: document.querySelector("#extraMultiplierValue"),
  expectedNewCards: document.querySelector("#expectedNewCards"),
  newCardRate: document.querySelector("#newCardRate"),
  totalCards: document.querySelector("#totalCards"),
  starExpectation: document.querySelector("#starExpectation"),
  goldExpectation: document.querySelector("#goldExpectation"),
  formulaText: document.querySelector("#formulaText"),
  packNote: document.querySelector("#packNote"),
  packTable: document.querySelector("#packTable"),
  progressTable: document.querySelector("#progressTable"),
  searchInput: document.querySelector("#searchInput")
};

function percent(value) {
  return `${(value * 100).toFixed(2)}%`;
}

function fixed(value, digits = 2) {
  return Number(value || 0).toFixed(digits);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

async function loadData() {
  if (window.MODEL_DATA || window.CARD_VALUE_DATA) {
    state.data = window.MODEL_DATA || window.CARD_VALUE_DATA;
    el.sourceStatus.textContent = "已读取本地 model 数据";
    return;
  }

  try {
    const response = await fetch("../data/model.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Data file not available");
    }
    state.data = await response.json();
    el.sourceStatus.textContent = "已读取本地 model 数据";
  } catch (error) {
    state.data = fallbackData;
    el.sourceStatus.textContent = "使用备用数据";
  }
}

function fillSelects() {
  el.packSelect.innerHTML = "";
  state.data.packLevels.forEach((pack) => {
    const option = document.createElement("option");
    option.value = pack.id;
    option.textContent = `${pack.name} / ${pack.cardCount}张`;
    el.packSelect.append(option);
  });

  el.progressSelect.innerHTML = "";
  state.data.newCardProgress.forEach((progress, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = progress.range;
    el.progressSelect.append(option);
  });
}

function selectedPack() {
  return state.data.packLevels.find((pack) => pack.id === el.packSelect.value) ?? state.data.packLevels[0];
}

function selectedProgress() {
  return state.data.newCardProgress[Number(el.progressSelect.value)] ?? state.data.newCardProgress[0];
}

function starExpectation(pack) {
  const p = pack.probabilities;
  return (
    (p.oneStar || 0) * 1 +
    (p.twoStar || 0) * 2 +
    (p.threeStar || 0) * 3 +
    (p.fourStar || 0) * 4 +
    (p.fiveStar || 0) * 5 +
    (p.goldStar || 0) * 5
  );
}

function calculate() {
  const pack = selectedPack();
  const progress = selectedProgress();
  const packOpen = Number(el.packOpen.value);
  const days = Number(el.days.value);
  const pay = Number(el.pay.value);
  const extraMultiplier = Number(el.extraMultiplier.value);
  const baseRate = Number(progress[el.modeSelect.value] || 0);
  const dayBoost = progress.expectedDays && days > progress.expectedDays
    ? 1 + (days - progress.expectedDays) * (progress.increaseRate || 0)
    : 1;
  const payBoost = progress.payAmount && pay >= progress.payAmount
    ? 1 + (progress.overControlFactor || 0)
    : 1;
  const newCardRate = clamp(baseRate * dayBoost * payBoost * extraMultiplier, 0, 1);
  const totalCards = packOpen * pack.cardCount;
  const expectedNewCards = totalCards * newCardRate;
  const goldExpectation = totalCards * (pack.probabilities.goldStar || 0);
  const starAvg = starExpectation(pack);

  return {
    pack,
    progress,
    packOpen,
    days,
    pay,
    extraMultiplier,
    baseRate,
    dayBoost,
    payBoost,
    newCardRate,
    totalCards,
    expectedNewCards,
    goldExpectation,
    starAvg
  };
}

function updateLabels(result) {
  el.packOpenValue.textContent = result.packOpen;
  el.daysValue.textContent = result.days;
  el.payValue.textContent = result.pay;
  el.extraMultiplierValue.textContent = fixed(result.extraMultiplier);
}

function updateResult(result) {
  el.expectedNewCards.textContent = fixed(result.expectedNewCards);
  el.newCardRate.textContent = percent(result.newCardRate);
  el.totalCards.textContent = String(result.totalCards);
  el.starExpectation.textContent = fixed(result.starAvg);
  el.goldExpectation.textContent = fixed(result.goldExpectation);
  el.formulaText.textContent = `${result.packOpen}包 × ${result.pack.cardCount}张 × ${percent(result.baseRate)} × 天数${fixed(result.dayBoost)} × 付费${fixed(result.payBoost)} × 额外${fixed(result.extraMultiplier)}`;
  el.packNote.textContent = result.pack.specialRule
    ? `${result.pack.name}：${result.pack.specialRule}`
    : `${result.pack.name}：无特殊规则。`;
}

function renderPackTable() {
  const query = el.searchInput.value.trim().toLowerCase();
  const rows = state.data.packLevels.filter((pack) => {
    const text = `${pack.name} ${pack.specialRule} ${pack.legacyName}`.toLowerCase();
    return text.includes(query);
  });

  el.packTable.innerHTML = "";
  rows.forEach((pack) => {
    const p = pack.probabilities;
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${pack.name}</td>
      <td>${pack.cardCount}</td>
      <td>${percent(p.oneStar || 0)}</td>
      <td>${percent(p.twoStar || 0)}</td>
      <td>${percent(p.threeStar || 0)}</td>
      <td>${percent(p.fourStar || 0)}</td>
      <td>${percent(p.fiveStar || 0)}</td>
      <td>${percent(p.goldStar || 0)}</td>
      <td>${pack.specialRule || pack.legacyName || "-"}</td>
    `;
    row.addEventListener("click", () => {
      el.packSelect.value = pack.id;
      update();
    });
    el.packTable.append(row);
  });
}

function renderProgressTable() {
  el.progressTable.innerHTML = "";
  state.data.newCardProgress.forEach((progress, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${progress.range}</td>
      <td>${percent(progress.firstParticipation || 0)}</td>
      <td>${percent(progress.normalParticipation || 0)}</td>
      <td>${percent(progress.giftPack || 0)}</td>
      <td>${progress.expectedDays ?? "-"}</td>
      <td>${progress.payAmount ?? "-"}</td>
      <td>${percent(progress.increaseRate || 0)}</td>
    `;
    row.addEventListener("click", () => {
      el.progressSelect.value = String(index);
      update();
    });
    el.progressTable.append(row);
  });
}

function update() {
  const result = calculate();
  updateLabels(result);
  updateResult(result);
  renderPackTable();
}

function bindEvents() {
  el.form.addEventListener("input", update);
  el.form.addEventListener("change", update);
  el.searchInput.addEventListener("input", renderPackTable);
}

async function init() {
  await loadData();
  fillSelects();
  bindEvents();
  renderProgressTable();
  update();
}

init();
