(function () {
  // =========================================================================
  // 🔥 1/15 한정 특가 프로모션 (2027-01-15 23:59:59 KST 마감 → 이후 자동 정가 복귀)
  // =========================================================================
  const PROMO_END_AT = new Date("2027-01-15T23:59:59+09:00").getTime();
  const IS_PROMO_ACTIVE = Date.now() <= PROMO_END_AT;
  // 마감일(1/15)을 D-DAY로 두는 계산: 2026-12-23 기준 D-23
  const PROMO_DDAY = Math.max(0, Math.ceil((PROMO_END_AT - Date.now()) / 86400000) - 1);
  const REGULAR_PRICE = 1900;
  const PROMO_PRICE = 1000;

  // 할인 중일 때만 특가 배너·취소선·특가 문구를 노출 (종료 후엔 원래 문구 그대로)
  function applyPromoUI() {
    if (!IS_PROMO_ACTIVE) return;
    document.body.classList.add("promo-active");
    document.querySelectorAll("[data-promo-dday]").forEach((el) => {
      el.textContent = PROMO_DDAY > 0 ? "D-" + PROMO_DDAY : "D-DAY";
    });
  }
  applyPromoUI();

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

  // =========================================================================
  // 페이앱(PayApp) 결제 설정
  // -------------------------------------------------------------------------
  // payapp-lite.js(v0.1.4) 확인 결과: PayApp.payrequest({...})는 파라미터 객체를
  // 받아 hidden form을 만들어 https://lite.payapp.kr/pay 로 POST합니다.
  // (PayApp.setParam / setDefault 방식도 있으나 객체 인자 방식이 실제 구현과 일치)
  // =========================================================================
  const PAYAPP_CONFIG = {
    userid: "plan7extra",
    shopname: "2027 무료 사주",
    goodname: "2027 신년운세 전체 풀이",
    price: IS_PROMO_ACTIVE ? PROMO_PRICE : REGULAR_PRICE
  };

  // 잠금 해제 상태 저장 키 (localStorage)
  const UNLOCK_STORAGE_KEY = "saju2027_unlocked";

  // -------------------------------------------------------------------------
  // 잠금 해제 상태
  // -------------------------------------------------------------------------
  let unlocked = false;
  try {
    unlocked = localStorage.getItem(UNLOCK_STORAGE_KEY) === "1";
  } catch (e) {
    unlocked = false;
  }

  function applyLockState() {
    const locked = !unlocked;

    document.querySelectorAll(".paid-zone").forEach((zone) => {
      zone.classList.toggle("is-locked", locked);
    });
    document.querySelectorAll(".paid-content").forEach((el) => {
      el.setAttribute("aria-hidden", locked ? "true" : "false");
    });
    document.querySelectorAll("[data-lock-overlay]").forEach((el) => {
      el.classList.toggle("hidden", !locked);
    });

    const badge = document.getElementById("unlocked-badge");
    if (badge) badge.classList.toggle("hidden", locked);

    // 유료 결제(잠금 해제) 상태에서는 하단 광고 슬롯도 숨김
    const adBottom = document.getElementById("ad-bottom");
    if (adBottom) adBottom.classList.toggle("hidden", !locked);
  }

  function unlockAccess() {
    unlocked = true;
    try {
      localStorage.setItem(UNLOCK_STORAGE_KEY, "1");
    } catch (e) {}
    applyLockState();
  }

  // 페이앱 결제 완료 후 returnurl(?paid=1)로 돌아오면 잠금 해제
  // - localStorage에 해제 상태 저장 + UI 해제 + 주소창에서 paid 파라미터 제거
  (function handlePaidReturn() {
    const params = new URLSearchParams(location.search);
    if (params.get("paid") !== "1") return;
    unlockAccess();
    params.delete("paid");
    const rest = params.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
  })();

  // 결제창(팝업)이 returnurl에서 잠금 해제를 저장하면 원래 창도 즉시 해제
  window.addEventListener("storage", (e) => {
    if (e.key === UNLOCK_STORAGE_KEY && e.newValue === "1") {
      unlocked = true;
      applyLockState();
    }
  });

  // returnurl: 현재 페이지 URL 기반 ?paid=1 (예: https://plan7extra.github.io/saju-2027/?paid=1)
  function buildReturnUrl() {
    return location.origin + location.pathname + "?paid=1";
  }

  applyLockState();

  // -------------------------------------------------------------------------
  // 결제 안내 모달
  // -------------------------------------------------------------------------
  const payModal = document.getElementById("pay-modal");
  const payModalTitle = document.getElementById("pay-modal-title");
  const payModalDesc = document.getElementById("pay-modal-desc");

  function showPayModal(title, desc) {
    payModalTitle.textContent = title;
    payModalDesc.textContent = desc;
    payModal.classList.remove("hidden");
  }

  function hidePayModal() {
    payModal.classList.add("hidden");
  }

  document.getElementById("pay-modal-close").addEventListener("click", hidePayModal);
  document.getElementById("pay-modal-backdrop").addEventListener("click", hidePayModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hidePayModal();
  });

  // -------------------------------------------------------------------------
  // 결제 요청 (PayApp JS API · lite v2)
  // -------------------------------------------------------------------------
  function requestPayment() {
    if (unlocked) return;

    // 1) userid 미발급(빈 값) → "연동 준비 중" 안내 모달
    if (!PAYAPP_CONFIG.userid) {
      showPayModal(
        "페이앱 결제 연동 준비 중입니다",
        "페이앱 판매자 계정(userid)이 연결되면 카드·카카오페이·네이버페이로 바로 결제하고 전체 풀이를 열 수 있어요."
      );
      return;
    }

    // 2) userid 발급됨 → PayApp 결제창 호출
    if (typeof PayApp === "undefined") {
      showPayModal("결제 모듈을 불러오는 중입니다", "인터넷 연결을 확인하신 뒤 잠시 후 다시 시도해 주세요.");
      return;
    }

    // GA4: 결제 버튼 클릭 이벤트 (gtag가 없거나 오류가 나도 결제 흐름에는 영향 없음)
    try {
      if (typeof gtag === "function") {
        gtag("event", "begin_checkout", { item_name: PAYAPP_CONFIG.goodname, value: PAYAPP_CONFIG.price, currency: "KRW" });
      }
    } catch (e) {}

    try {
      PayApp.payrequest({
        userid: PAYAPP_CONFIG.userid,
        shopname: PAYAPP_CONFIG.shopname,
        goodname: PAYAPP_CONFIG.goodname,
        price: PAYAPP_CONFIG.price,
        // 안내 문구와 같은 결제수단만 노출 (판매자 설정이 우선)
        openpaytype: "card,kakaopay,naverpay",
        // 결제 완료 시 사용자가 이동할 페이지 (현재 페이지 + ?paid=1)
        returnurl: buildReturnUrl(),
        charset: "utf-8",
        var1: "saju2027_unlock"
      });
    } catch (err) {
      showPayModal("결제창을 열지 못했습니다", "잠시 후 다시 시도해 주세요.");
    }
  }

  document.querySelectorAll("[data-pay-btn]").forEach((btn) => {
    btn.addEventListener("click", requestPayment);
  });

  // -------------------------------------------------------------------------
  // 입력 폼
  // -------------------------------------------------------------------------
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

    // 2027 신년운세 — 무료 요약
    document.getElementById("y2027-keyword").textContent = res.year2027.keyword;
    document.getElementById("y2027-score").textContent = res.year2027.score + "점";
    document.getElementById("y2027-overall").textContent = res.year2027.overall;

    // 2027 신년운세 — 유료 상세 (블러 잠금 영역)
    document.getElementById("y2027-wealth").textContent = res.year2027.wealth;
    document.getElementById("y2027-work").textContent = res.year2027.work;
    document.getElementById("y2027-love").textContent = res.year2027.love;
    document.getElementById("y2027-health").textContent = res.year2027.health;
    document.getElementById("y2027-months-summary").textContent = res.year2027.months;

    const mEl = document.getElementById("y2027-months");
    mEl.innerHTML = "";
    (res.year2027.monthly || []).forEach((m) => {
      const row = document.createElement("div");
      row.className =
        "month-row" + (m.score >= 87 ? " is-good" : m.score <= 75 ? " is-caution" : "");
      row.innerHTML = `
        <span class="month-tag">${m.month}월</span>
        <span class="month-text">${m.text}</span>
        <span class="month-score">${m.score}점</span>
      `;
      mEl.appendChild(row);
    });

    const lk = res.year2027.lucky;
    document.getElementById("y2027-lucky").innerHTML = `
      <div class="lucky-item"><span>행운의 색</span><strong>${lk.color}</strong></div>
      <div class="lucky-item"><span>행운의 숫자</span><strong>${lk.num}</strong></div>
      <div class="lucky-item"><span>좋은 방향</span><strong>${lk.dir}</strong></div>
      <div class="lucky-item"><span>개운 소품</span><strong>${lk.item}</strong></div>
    `;

    // 오늘의 운세 — 무료 (일진 + 핵심 한 줄)
    document.getElementById("today-date").textContent = `${res.today.dateStr} · ${res.today.ganji}`;
    document.getElementById("today-title").textContent = res.today.title;
    document.getElementById("today-score").textContent = res.today.score + "점";

    // 오늘의 운세 — 유료 상세 (블러 잠금 영역)
    document.getElementById("today-msg").textContent = res.today.msg;
    document.getElementById("today-advice").textContent = res.today.advice;
    document.getElementById("res-strength").textContent = "강점: " + res.profile.strength;
    document.getElementById("res-caution").textContent = "조언: " + res.profile.caution;

    applyLockState();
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

  // 외부(PayApp 복귀 처리 등)에서 잠금 해제를 호출할 수 있도록 노출
  window.SajuPay = {
    PAYAPP_CONFIG,
    requestPayment,
    unlockAccess,
    PROMO_END_AT,
    IS_PROMO_ACTIVE,
    PROMO_DDAY
  };
})();
