(function () {
  const yearSel = document.getElementById("birth-year");
  const monthSel = document.getElementById("birth-month");
  const daySel = document.getElementById("birth-day");
  const hourSel = document.getElementById("birth-hour");
  const leapWrap = document.getElementById("leap-wrap");
  const isLeapInput = document.getElementById("is-leap");
  const errEl = document.getElementById("form-error");

  let gender = "M";
  let calendarType = "solar";
  let lastResult = null;

  // 연/월/일 셀렉트 초기화
  for (let y = 2025; y >= 1940; y--) {
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y + "년";
    if (y === 1990) opt.selected = true;
    yearSel.appendChild(opt);
  }
  for (let m = 1; m <= 12; m++) {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m + "월";
    monthSel.appendChild(opt);
  }
  for (let d = 1; d <= 31; d++) {
    const opt = document.createElement("option");
    opt.value = d;
    opt.textContent = d + "일";
    daySel.appendChild(opt);
  }

  function bindSegmented(groupId, onChange) {
    const btns = document.querySelectorAll(`#${groupId} .seg-btn`);
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        btns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        onChange(btn.dataset.val);
      });
    });
  }

  bindSegmented("gender-group", (v) => {
    gender = v;
  });
  bindSegmented("cal-group", (v) => {
    calendarType = v;
    leapWrap.classList.toggle("hidden", v !== "lunar");
  });

  document.getElementById("saju-form").addEventListener("submit", (e) => {
    e.preventDefault();
    errEl.classList.add("hidden");

    const y = Number(yearSel.value);
    const m = Number(monthSel.value);
    const d = Number(daySel.value);
    const hVal = Number(hourSel.value);
    const hourJi = hVal >= 0 ? hVal : null;

    if (calendarType === "solar") {
      const test = new Date(y, m - 1, d);
      if (test.getFullYear() !== y || test.getMonth() !== m - 1 || test.getDate() !== d) {
        errEl.textContent = "존재하지 않는 양력 날짜입니다.";
        errEl.classList.remove("hidden");
        return;
      }
    }

    const res = window.SajuEngine.analyzeSaju({
      calendarType,
      year: y,
      month: m,
      day: d,
      isLeap: isLeapInput.checked,
      hourJi,
      gender
    });

    if (res.error) {
      errEl.textContent = res.error;
      errEl.classList.remove("hidden");
      return;
    }

    lastResult = res;
    renderResult(res);
  });

  function renderResult(res) {
    document.getElementById("input-section").classList.add("hidden");
    document.getElementById("result-section").classList.remove("hidden");

    const lunarTxt = res.lunarInfo
      ? `음력 ${res.lunarInfo.year}.${res.lunarInfo.month}.${res.lunarInfo.day}${res.lunarInfo.isLeap ? "(윤)" : ""} → `
      : "";
    document.getElementById("res-meta").textContent =
      `${lunarTxt}양력 ${res.solar.year}.${res.solar.month}.${res.solar.day} · ${res.gender} · ${res.zodiac}띠`;

    document.getElementById("res-ilgan-title").textContent = res.profile.title;
    document.getElementById("res-ilgan-summary").textContent = res.profile.summary;

    const pGrid = document.getElementById("res-pillars");
    pGrid.innerHTML = "";
    const cols = [
      { label: "시주(時)", p: res.pillars.hour },
      { label: "일주(日)", p: res.pillars.day },
      { label: "월주(月)", p: res.pillars.month },
      { label: "연주(年)", p: res.pillars.year }
    ];
    cols.forEach((c) => {
      const div = document.createElement("div");
      div.className = "pillar-col";
      if (!c.p) {
        div.innerHTML = `
          <div class="pillar-label">${c.label}</div>
          <div class="char-box oh-empty"><span class="char-hj">-</span><span class="char-ko">미상</span></div>
          <div class="char-box oh-empty"><span class="char-hj">-</span><span class="char-ko">미상</span></div>
        `;
      } else {
        div.innerHTML = `
          <div class="pillar-label">${c.label}</div>
          <div class="char-box oh-${c.p.ganOhaeng}"><span class="char-hj">${c.p.ganHj}</span><span class="char-ko">${c.p.ganKo}</span></div>
          <div class="char-box oh-${c.p.jiOhaeng}"><span class="char-hj">${c.p.jiHj}</span><span class="char-ko">${c.p.jiKo}</span></div>
        `;
      }
      pGrid.appendChild(div);
    });

    document.getElementById("res-ohaeng-note").textContent =
      `강: ${res.ohaeng.strongest} · 보완: ${res.ohaeng.weakest}`;
    const barsEl = document.getElementById("res-ohaeng-bars");
    barsEl.innerHTML = "";
    const colors = ["var(--oh-0)", "var(--oh-1)", "var(--oh-2)", "var(--oh-3)", "var(--oh-4)"];
    res.ohaeng.counts.forEach((cnt, idx) => {
      const pct = Math.round((cnt / res.ohaeng.total) * 100);
      const item = document.createElement("div");
      item.className = "bar-item";
      item.innerHTML = `
        <div>${res.ohaeng.shorts[idx]}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${colors[idx]}"></div></div>
        <div>${cnt}개</div>
      `;
      barsEl.appendChild(item);
    });

    // 2027 신년운세
    document.getElementById("y2027-keyword").textContent = res.year2027.keyword;
    document.getElementById("y2027-score").textContent = res.year2027.score + "점";
    document.getElementById("y2027-overall").textContent = res.year2027.overall;
    document.getElementById("y2027-wealth").textContent = res.year2027.wealth;
    document.getElementById("y2027-work").textContent = res.year2027.work;
    document.getElementById("y2027-love").textContent = res.year2027.love;
    document.getElementById("y2027-months").textContent = res.year2027.months;

    const lk = res.year2027.lucky;
    document.getElementById("y2027-lucky").innerHTML = `
      <div class="lucky-item"><span>행운의 색</span><strong>${lk.color}</strong></div>
      <div class="lucky-item"><span>행운의 숫자</span><strong>${lk.num}</strong></div>
      <div class="lucky-item"><span>좋은 방향</span><strong>${lk.dir}</strong></div>
      <div class="lucky-item"><span>개운 소품</span><strong>${lk.item}</strong></div>
    `;

    // 오늘의 운세
    document.getElementById("today-date").textContent = `${res.today.dateStr} · ${res.today.ganji}`;
    document.getElementById("today-title").textContent = res.today.title;
    document.getElementById("today-score").textContent = res.today.score + "점";
    document.getElementById("today-msg").textContent = res.today.msg;
    document.getElementById("res-strength").textContent = "강점: " + res.profile.strength;
    document.getElementById("res-caution").textContent = "조언: " + res.profile.caution;

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // 탭 전환
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tab;
      document.getElementById("tab-y2027").classList.toggle("hidden", target !== "y2027");
      document.getElementById("tab-today").classList.toggle("hidden", target !== "today");
    });
  });

  // 다시 보기
  document.getElementById("reset-btn").addEventListener("click", () => {
    document.getElementById("result-section").classList.add("hidden");
    document.getElementById("input-section").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // 공유
  document.getElementById("share-btn").addEventListener("click", async () => {
    if (!lastResult) return;
    const text = `[2027 정미년 무료 사주]\n나는 '${lastResult.profile.title}'!\n총운 ${lastResult.year2027.score}점 · ${lastResult.year2027.keyword}\n지금 내 사주도 확인해 보세요 👉 ${location.href}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "2027 신년운세 & 무료 사주", text, url: location.href });
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {}
    const toast = document.getElementById("share-toast");
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 2500);
  });
})();
