// 사주팔자 · 2027 정미년 신년운세 · 오늘의 운세 엔진
(function () {
  const CHEONGAN = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
  const CHEONGAN_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const JIJI = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
  const JIJI_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];

  // 0:목, 1:화, 2:토, 3:금, 4:수
  const OHAENG_NAMES = ["목(木)", "화(火)", "토(土)", "금(金)", "수(水)"];
  const OHAENG_SHORT = ["목", "화", "토", "금", "수"];
  const GAN_OHAENG = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const JI_OHAENG = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  const GAN_YINYANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0]; // 1:양, 0:음

  // 절기 근사 기준일 (월, 일, 지지 인덱스) - 1월 소한(축=1), 2월 입춘(인=2)...
  const JEOLGI = [
    { m: 1, d: 6, ji: 1 },
    { m: 2, d: 4, ji: 2 },
    { m: 3, d: 6, ji: 3 },
    { m: 4, d: 5, ji: 4 },
    { m: 5, d: 6, ji: 5 },
    { m: 6, d: 6, ji: 6 },
    { m: 7, d: 7, ji: 7 },
    { m: 8, d: 8, ji: 8 },
    { m: 9, d: 8, ji: 9 },
    { m: 10, d: 8, ji: 10 },
    { m: 11, d: 7, ji: 11 },
    { m: 12, d: 7, ji: 0 }
  ];

  // 음력 -> 양력 변환 (window.LUNAR_DATA 기반)
  function lunarToSolar(ly, lm, ld, isLeap) {
    const info = window.LUNAR_DATA && window.LUNAR_DATA[String(ly)];
    if (!info) return null;
    const [startStr, leapMonth, mask] = info;
    let offset = 0;
    let idx = 0;
    for (let m = 1; m <= 12; m++) {
      const daysNormal = mask[idx++] === "1" ? 30 : 29;
      if (m === lm && !isLeap) {
        if (ld > daysNormal) return null;
        offset += ld - 1;
        break;
      }
      offset += daysNormal;
      if (m === leapMonth) {
        const daysLeap = mask[idx++] === "1" ? 30 : 29;
        if (m === lm && isLeap) {
          if (ld > daysLeap) return null;
          offset += ld - 1;
          break;
        }
        offset += daysLeap;
      } else if (m === lm && isLeap) {
        return null; // 해당 월은 윤달이 아님
      }
    }
    const [sy, sm, sd] = startStr.split("-").map(Number);
    const dt = new Date(Date.UTC(sy, sm - 1, sd + offset));
    return {
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate()
    };
  }

  // 율리우스 적일(JDN) -> 일주 인덱스 (0..59)
  function getJDN(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const y2 = y + 4800 - a;
    const m2 = m + 12 * a - 3;
    return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  }

  function getDayGanJi(y, m, d) {
    const jdn = getJDN(y, m, d);
    // 기준: 2000-01-01 (JDN 2451545) = 戊午(무오, gan=4, ji=6 -> 54)
    const idx60 = ((jdn - 2451545 + 54) % 60 + 60) % 60;
    return { gan: idx60 % 10, ji: idx60 % 12 };
  }

  function getYearGanJi(y, m, d) {
    // 입춘(2월 4일) 이전은 전년도
    let sy = y;
    if (m < 2 || (m === 2 && d < 4)) sy -= 1;
    const gan = ((sy - 4) % 10 + 10) % 10;
    const ji = ((sy - 4) % 12 + 12) % 12;
    return { gan, ji, sajuYear: sy };
  }

  function getMonthGanJi(y, m, d, yearGan) {
    // 현재 날짜가 속한 절기 월 지지 찾기
    let monthJi = 0; // 기본 1월 초 = 자월(전년도 12월 대설 이후)
    let sajuMonthOrder = 11; // 인월=1 .. 축월=12 (자월=11)
    let found = false;
    for (let i = JEOLGI.length - 1; i >= 0; i--) {
      const j = JEOLGI[i];
      if (m > j.m || (m === j.m && d >= j.d)) {
        monthJi = j.ji;
        found = true;
        break;
      }
    }
    if (!found) {
      monthJi = 0; // 1월 1~5일은 자월
    }
    // 인월(ji=2) 기준 월 순서 0..11
    const orderFromIn = ((monthJi - 2) % 12 + 12) % 12;
    // 오호둔법: 甲己->丙寅(2), 乙庚->戊寅(4), 丙辛->庚寅(6), 丁壬->壬寅(8), 戊癸->甲寅(0)
    const startGan = ((yearGan % 5) * 2 + 2) % 10;
    const gan = (startGan + orderFromIn) % 10;
    return { gan, ji: monthJi };
  }

  function getHourGanJi(hourJi, dayGan) {
    if (hourJi === null || hourJi === undefined || hourJi < 0) return null;
    // 오자둔법: 甲己->甲子(0), 乙庚->丙子(2), 丙辛->戊子(4), 丁壬->庚子(6), 戊癸->壬子(8)
    const startGan = (dayGan % 5) * 2;
    const gan = (startGan + hourJi) % 10;
    return { gan, ji: hourJi };
  }

  function pillarObj(gj) {
    if (!gj) return null;
    return {
      gan: gj.gan,
      ji: gj.ji,
      ganKo: CHEONGAN[gj.gan],
      jiKo: JIJI[gj.ji],
      ganHj: CHEONGAN_HANJA[gj.gan],
      jiHj: JIJI_HANJA[gj.ji],
      ganOhaeng: GAN_OHAENG[gj.gan],
      jiOhaeng: JI_OHAENG[gj.ji]
    };
  }

  // 십성 관계 계산 (일간 기준 대상 오행/음양)
  // 0:비겁, 1:식상, 2:재성, 3:관성, 4:인성
  function getTenGodGroup(dayGan, targetOhaeng) {
    const myO = GAN_OHAENG[dayGan];
    return ((targetOhaeng - myO) % 5 + 5) % 5;
  }

  const ILGAN_PROFILE = [
    {
      title: "큰 나무 · 갑목(甲木)",
      summary: "곧고 당당한 기개, 한 번 마음먹으면 끝까지 밀고 나가는 개척자 기질입니다.",
      strength: "추진력과 리더십이 뛰어나고 옳다고 믿는 방향에서 흔들리지 않습니다.",
      caution: "고집이 세 보일 수 있어 주변 의견을 한 템포만 더 들으면 복이 커집니다."
    },
    {
      title: "풀과 꽃 · 을목(乙木)",
      summary: "유연하고 적응력이 뛰어나 어떤 환경에서도 자기 자리를 찾아 피어나는 타입입니다.",
      strength: "섬세한 감각과 친화력으로 사람 사이에서 자연스럽게 신뢰를 얻습니다.",
      caution: "남 눈치를 보느라 결정을 미루지 말고 본인 기준을 먼저 세워 두세요."
    },
    {
      title: "태양 · 병화(丙火)",
      summary: "밝고 열정적인 에너지로 주변 분위기까지 환하게 만드는 타고난 무대 체질입니다.",
      strength: "솔직하고 표현력이 풍부해 사람을 끌어당기는 매력이 있습니다.",
      caution: "감정이 빠르게 오르내릴 수 있어 중요한 약속은 하루 묵혔다 확정하면 좋습니다."
    },
    {
      title: "촛불과 별 · 정화(丁火)",
      summary: "겉은 차분해 보여도 속에는 깊은 집중력과 따뜻한 배려를 품은 실속파입니다.",
      strength: "디테일을 읽는 눈과 꾸준한 몰입력이 강해 전문 분야에서 빛납니다.",
      caution: "혼자 속으로 고민을 쌓아 두기보다 믿을 만한 사람과 가볍게 나누세요."
    },
    {
      title: "큰 산 · 무토(戊土)",
      summary: "묵직하고 든든한 신뢰감으로 주변 사람들이 자연스럽게 기대어 오는 중심축입니다.",
      strength: "큰 판을 버티는 뚝심과 포용력이 있어 시간이 갈수록 입지가 단단해집니다.",
      caution: "변화를 늦게 받아들이는 편이라 새 흐름이 보이면 작은 테스트부터 시작해 보세요."
    },
    {
      title: "비옥한 땅 · 기토(己土)",
      summary: "실용적이고 꼼꼼하며 무엇이든 알차게 키워 내는 생활력 강한 현실주의자입니다.",
      strength: "관리 능력과 배려심이 좋아 일과 살림, 인간관계를 균형 있게 챙깁니다.",
      caution: "너무 많은 일을 혼자 떠안기 쉬우니 우선순위를 정해 덜어내는 연습이 좋습니다."
    },
    {
      title: "원석과 칼 · 경금(庚金)",
      summary: "맺고 끊음이 분명하고 결단력이 빨라 문제를 정면으로 돌파하는 실행가입니다.",
      strength: "정의감이 강하고 책임진 일은 깔끔하게 마무리해 인정받습니다.",
      caution: "말이 직설적으로 들릴 수 있으니 한 마디만 부드럽게 감싸면 적이 줄어듭니다."
    },
    {
      title: "보석과 바늘 · 신금(辛金)",
      summary: "예리한 감각과 자존심을 지닌 완성주의자로, 자기만의 기준과 품격이 분명합니다.",
      strength: "품질을 다듬는 눈과 세련된 취향 덕분에 남들과 다른 차별화를 만듭니다.",
      caution: "스스로를 너무 몰아세우기 쉬우니 80% 완성에도 먼저 내보이는 용기를 내 보세요."
    },
    {
      title: "큰 바다 · 임수(壬水)",
      summary: "생각이 깊고 스케일이 크며 상황에 따라 물처럼 유연하게 길을 여는 전략가입니다.",
      strength: "정보 흡수력과 통찰력이 빨라 새로운 시장이나 흐름을 남보다 먼저 읽습니다.",
      caution: "생각이 많아 실행이 분산될 수 있으니 한 번에 두 가지 이상 벌이지 않는 편이 좋습니다."
    },
    {
      title: "단비와 이슬 · 계수(癸水)",
      summary: "맑은 직관력과 섬세한 공감 능력을 가진 지혜로운 조율자입니다.",
      strength: "상대의 마음을 빠르게 읽고 조용히 해법을 찾아내는 힘이 큽니다.",
      caution: "기분과 컨디션에 따라 집중력이 흔들릴 수 있어 루틴을 고정하면 성과가 큽니다."
    }
  ];

  // 2027 정미(丁未)년 운세: 丁=화(1), 未=토(2)
  // 일간 그룹별 2027년 흐름
  const YEAR_2027_BY_GROUP = {
    0: {
      // 목(갑·을) -> 화(식상) + 토(재성) : 식상생재! 2027년 최고 대박 조합
      score: 92,
      keyword: "아이디어가 돈으로 이어지는 식상생재(食傷生財)의 해",
      overall: "2027년 정미년은 그동안 머릿속에 쌓아 둔 기획과 실력이 실제 수입과 성과로 연결되는 해입니다. 가만히 기다리기보다 직접 만들어 내보이고 움직일수록 몫이 커집니다.",
      wealth: "부업·신규 수익원·프로젝트 성사가 활발합니다. 상반기에는 씨를 뿌리고 하반기(8~11월)에 결실이 몰리는 흐름이니 현금 흐름만 꼼꼼히 챙기세요.",
      work: "새로운 시도, 콘텐츠, 영업, 독립 준비에 날개가 달립니다. 기존 방식만 고수하기보다 작은 실험을 빠르게 돌릴수록 기회가 잡힙니다.",
      love: "표현력이 살아나 매력이 돋보이는 시기입니다. 솔로는 모임·지인 소개에서 인연이 열리고, 커플은 함께 여행이나 공통 목표를 세우면 관계가 깊어집니다.",
      health: "활동량이 늘며 컨디션은 좋은 편입니다. 다만 과로와 수면 부족이 쌓이지 않도록 밤 일정을 줄이고, 눈과 목을 자주 쉬게 해 주세요.",
      months: "길한 달: 3월, 6월, 10월 · 조심할 달: 8월(과욕 주의)",
      monthly: [
        { month: 1, score: 76, text: "새해 계획을 정리하기 좋은 달. 서두르기보다 방향을 확정하세요." },
        { month: 2, score: 80, text: "인맥과 정보가 들어오는 달. 미뤄 둔 연락을 먼저 건네 보세요." },
        { month: 3, score: 90, text: "기획과 아이디어가 결실을 맺는 달. 제안·영업에 좋습니다." },
        { month: 4, score: 82, text: "협업과 조율이 중요한 달. 문서와 조건을 꼼꼼히 확인하세요." },
        { month: 5, score: 84, text: "몸과 마음이 활기를 띱니다. 배움·자격 준비에 좋은 시기." },
        { month: 6, score: 89, text: "수익원이 넓어지는 달. 새 부업·프로젝트를 시작하기 좋습니다." },
        { month: 7, score: 79, text: "지출이 늘기 쉬운 달. 큰 결제는 하루 묵혔다 결정하세요." },
        { month: 8, score: 72, text: "과욕을 경계해야 하는 달. 무리한 확장보다 수성에 집중하세요." },
        { month: 9, score: 83, text: "중간 점검의 달. 흐름을 정리하면 다음 기회가 보입니다." },
        { month: 10, score: 91, text: "하반기 최고의 달. 계약·성과 발표·수익 결실에 좋습니다." },
        { month: 11, score: 87, text: "동료와 성과를 나누는 달. 감사 표현이 다음 기회를 부릅니다." },
        { month: 12, score: 85, text: "한 해를 정산하는 달. 내년 씨앗을 미리 심어 두세요." }
      ]
    },
    1: {
      // 화(병·정) -> 화(비겁) + 토(식상)
      score: 82,
      keyword: "동료와 손잡고 내 브랜드를 키우는 확장과 표현의 해",
      overall: "에너지가 넘치고 존재감이 뚜렷해지는 해입니다. 혼자 다 해결하려 하기보다 뜻이 맞는 사람과 협업하거나 역할을 나누면 훨씬 큰 결과를 낼 수 있습니다.",
      wealth: "지출과 투자가 함께 늘기 쉬운 해입니다. 충동 소비나 지인 부탁으로 나가는 돈만 막아도 하반기에 실질적인 수익이 쌓입니다.",
      work: "경쟁이 치열해 보이지만 내 강점을 분명히 드러내면 오히려 주도권을 잡습니다. 말보다 결과물·포트폴리오로 보여 주는 쪽이 유리합니다.",
      love: "자존심 싸움만 피하면 따뜻하고 활기찬 관계가 이어집니다. 상대의 입장을 한 번 더 인정해 주는 말이 큰 복이 됩니다.",
      health: "심혈관과 두통, 과로에 주의할 해입니다. 열이 오르는 음식과 카페인을 줄이고, 유산소 운동과 충분한 수면으로 에너지를 관리하세요.",
      months: "길한 달: 2월, 5월, 9월 · 조심할 달: 7월(말조심·과로)",
      monthly: [
        { month: 1, score: 78, text: "새해 의욕이 앞서는 달. 우선순위를 먼저 정하세요." },
        { month: 2, score: 86, text: "동료와 지인의 도움으로 문이 열리는 달. 협업 제안에 좋습니다." },
        { month: 3, score: 80, text: "표현력이 살아나는 달. 내 생각을 글로 남겨 보세요." },
        { month: 4, score: 79, text: "관계에서 작은 오해가 생기기 쉬워요. 한 번 더 확인하세요." },
        { month: 5, score: 88, text: "존재감이 커지는 달. 발표·모임·새 도전에 좋습니다." },
        { month: 6, score: 81, text: "지출이 늘기 쉬운 달. 예산표를 적어 두면 든든합니다." },
        { month: 7, score: 73, text: "말조심과 과로 주의. 중요한 대화는 천천히, 휴식은 충분히." },
        { month: 8, score: 80, text: "중심을 잡는 달. 배움과 자기계발에 투자해 보세요." },
        { month: 9, score: 87, text: "브랜드가 알려지는 달. 결과물을 세상에 보여 주세요." },
        { month: 10, score: 82, text: "경쟁보다 협력이 이득이 되는 달. 동료와 호흡을 맞추세요." },
        { month: 11, score: 84, text: "뜻밖의 귀인이 나타나는 달. 부탁과 제안을 두려워 마세요." },
        { month: 12, score: 83, text: "따뜻한 마무리의 달. 감사 인사를 나누면 복이 쌓입니다." }
      ]
    },
    2: {
      // 토(무·기) -> 화(인성) + 토(비겁)
      score: 85,
      keyword: "귀인의 도움으로 기반을 다지고 자산을 굳히는 안정의 해",
      overall: "바쁘게만 달리던 흐름에서 벗어나 든든한 지원군과 문서운(계약·자격·부동산)이 따라주는 해입니다. 내실을 다지며 다음 도약을 준비하기에 최적입니다.",
      wealth: "큰 모험보다는 안정적인 저축·장기 계약·기존 자산 점검에서 수익이 납니다. 가족이나 윗사람의 조언이 금전적 실수를 막아 줍니다.",
      work: "새로운 공부, 자격 취득, 시스템 정비에 좋은 운이 들어옵니다. 무리한 이직·확장보다는 지금 맡은 자리의 지분을 키우는 것이 유리합니다.",
      love: "편안하고 믿음직한 인연이 깊어지는 시기입니다. 오랜 친구가 연인으로 발전하거나 가족과 화목한 경사가 생기기 좋습니다.",
      health: "소화기와 체중 관리가 포인트입니다. 식사를 규칙적으로 하고, 오래 앉아 있기보다 걷기를 습관화하면 컨디션이 안정됩니다.",
      months: "길한 달: 4월, 7월, 11월 · 조심할 달: 1월(계약서 꼼꼼히)",
      monthly: [
        { month: 1, score: 74, text: "계약서와 문서를 꼼꼼히 봐야 하는 달. 서명은 한 번 더 확인." },
        { month: 2, score: 80, text: "새 계획을 세우기 좋은 달. 차분히 기반을 다지세요." },
        { month: 3, score: 82, text: "배움과 자격에 좋은 달. 공부한 것이 자산이 됩니다." },
        { month: 4, score: 88, text: "귀인의 도움이 두드러지는 달. 윗사람의 조언을 들으세요." },
        { month: 5, score: 83, text: "가족과 재물 점검에 좋은 달. 집안 살림을 정리해 보세요." },
        { month: 6, score: 81, text: "컨디션을 돌보는 달. 무리한 일정은 덜어내세요." },
        { month: 7, score: 89, text: "문서운과 계약운이 좋은 달. 부동산·장기계약에 유리합니다." },
        { month: 8, score: 82, text: "꾸준함이 힘을 발휘하는 달. 작은 저축을 이어 가세요." },
        { month: 9, score: 80, text: "변화가 보이기 시작하는 달. 작은 시도부터 해 보세요." },
        { month: 10, score: 84, text: "재정을 결산하는 달. 고정 지출을 점검하면 여유가 생깁니다." },
        { month: 11, score: 88, text: "기반이 단단해지는 달. 자격·승인·계약 결실에 좋습니다." },
        { month: 12, score: 86, text: "한 해를 알차게 마무리하는 달. 내년 큰 그림을 그려 보세요." }
      ]
    },
    3: {
      // 금(경·신) -> 화(관성) + 토(인성) : 화생토 토생금(살인상생)
      score: 88,
      keyword: "부담을 기회로 바꾸고 이름과 직위가 올라가는 승진·명예의 해",
      overall: "초반에는 할 일이 많아지고 책임이 무겁게 느껴질 수 있지만, 2027년의 흙(未) 기운이 그 압박을 실력과 인정으로 바꿔 주는 살인상생(殺印相生)의 해입니다.",
      wealth: "고정 수입과 보너스, 계약 단가가 올라가는 흐름입니다. 단, 체면 때문에 쓰는 돈은 줄이고 실속 위주로 관리하세요.",
      work: "직장인은 승진·중책 발탁, 사업자는 대외 신뢰도와 단골 고객이 늘어납니다. 까다로운 과제일수록 피하지 말고 맡으면 큰 평가로 돌아옵니다.",
      love: "진중하고 책임감 있는 태도가 상대에게 큰 신뢰를 줍니다. 결혼이나 진지한 약속을 논의하기 좋은 해입니다.",
      health: "호흡기와 피부, 대장이 예민해질 수 있습니다. 물을 자주 마시고 수면 시간을 일정하게 지키는 것이 가장 좋은 보약입니다.",
      months: "길한 달: 5월, 8월, 12월 · 조심할 달: 4월(건강·수면 관리)",
      monthly: [
        { month: 1, score: 80, text: "새해 목표가 또렷해지는 달. 책임질 일을 정리하세요." },
        { month: 2, score: 83, text: "승진과 평가에 유리한 달. 성과를 기록으로 남기세요." },
        { month: 3, score: 84, text: "인정받는 달. 까다로운 과제를 피하지 말고 맡아 보세요." },
        { month: 4, score: 74, text: "건강과 수면 관리가 필요한 달. 일정을 조금 비우세요." },
        { month: 5, score: 90, text: "명예와 직위가 오르는 달. 대외 발표·면접에 좋습니다." },
        { month: 6, score: 82, text: "재물이 늘기 쉬운 달. 체면 소비를 줄이면 실속이 큽니다." },
        { month: 7, score: 79, text: "마찰이 생기기 쉬운 달. 말을 부드럽게 감싸 주세요." },
        { month: 8, score: 89, text: "단골과 신뢰가 쌓이는 달. 거래처와 관계를 넓히세요." },
        { month: 9, score: 83, text: "저축과 투자 점검의 달. 실속 위주로 관리하세요." },
        { month: 10, score: 84, text: "리더십을 발휘하는 달. 후배에게 기회를 나눠 주세요." },
        { month: 11, score: 82, text: "내실을 다지는 달. 마무리 작업에 집중하세요." },
        { month: 12, score: 90, text: "한 해의 결실을 거두는 달. 계약·보너스운이 좋습니다." }
      ]
    },
    4: {
      // 수(임·계) -> 화(재성) + 토(관성) : 재생관
      score: 86,
      keyword: "목표와 재물운이 또렷해지는 현실 성취의 해",
      overall: "막연하던 계획이 구체적인 숫자와 일정으로 잡히는 해입니다. 일과 돈의 흐름이 현실적으로 맞물려 바쁘지만 보람이 큽니다.",
      wealth: "재물운이 강하게 들어오는 대신 관리와 세금·지출 규칙을 세워야 남는 돈이 큽니다. 매출 목표를 월 단위로 쪼개어 관리해 보세요.",
      work: "성과 중심의 평가에서 유리한 위치에 섭니다. 윗선이나 거래처의 요구를 정확히 맞추면 장기 거래로 이어집니다.",
      love: "현실적인 조건과 가치관이 잘 맞는 상대를 만나기 쉽습니다. 바쁘다는 이유로 연락이 뜸해지지 않도록 짧은 안부라도 챙기세요.",
      health: "신장·방광·허리와 냉증에 신경 쓰세요. 따뜻한 물을 자주 마시고 하체를 따뜻하게, 무리한 야근과 밤샘은 피하는 편이 좋습니다.",
      months: "길한 달: 6월, 9월, 11월 · 조심할 달: 3월(피로 누적)",
      monthly: [
        { month: 1, score: 79, text: "목표를 숫자로 잡기 좋은 달. 계획표를 만들어 보세요." },
        { month: 2, score: 82, text: "정보가 들어오는 달. 소식을 꼼꼼히 살피세요." },
        { month: 3, score: 73, text: "피로가 쌓이기 쉬운 달. 수면과 휴식을 먼저 챙기세요." },
        { month: 4, score: 83, text: "거래처와 윗선의 호흡이 맞는 달. 요구를 정확히 맞추세요." },
        { month: 5, score: 84, text: "수입의 씨앗을 심는 달. 새 계약을 준비해 보세요." },
        { month: 6, score: 89, text: "재물운이 밝은 달. 매출 목표를 월 단위로 관리하세요." },
        { month: 7, score: 80, text: "지출이 늘기 쉬운 달. 세금과 고정비를 점검하세요." },
        { month: 8, score: 82, text: "관계를 다지는 달. 짧은 안부라도 전해 보세요." },
        { month: 9, score: 88, text: "성과가 숫자로 드러나는 달. 실적을 정리해 보고하세요." },
        { month: 10, score: 81, text: "균형이 필요한 달. 일과 휴식의 비율을 조절하세요." },
        { month: 11, score: 87, text: "장기 거래가 이어지는 달. 신뢰를 쌓기 좋습니다." },
        { month: 12, score: 85, text: "한 해를 정산하는 달. 내년 재무 계획을 세우세요." }
      ]
    }
  };

  const LUCKY_BY_OHAENG = [
    { color: "초록 · 청록", num: "3, 8", dir: "동쪽", item: "나무 소품·식물" },
    { color: "붉은색 · 주황", num: "2, 7", dir: "남쪽", item: "따뜻한 조명·향초" },
    { color: "노랑 · 베이지", num: "5, 0", dir: "중앙", item: "도자기·가죽 지갑" },
    { color: "흰색 · 실버", num: "4, 9", dir: "서쪽", item: "금속 시계·액세서리" },
    { color: "네이비 · 블랙", num: "1, 6", dir: "북쪽", item: "물 한 잔·유리컵" }
  ];

  function analyzeSaju({ calendarType, year, month, day, isLeap, hourJi, gender }) {
    let solar = { year, month, day };
    let lunarInfo = null;
    if (calendarType === "lunar") {
      const conv = lunarToSolar(year, month, day, !!isLeap);
      if (!conv) {
        return { error: "입력하신 음력 날짜(또는 윤달)를 다시 확인해 주세요." };
      }
      solar = conv;
      lunarInfo = { year, month, day, isLeap: !!isLeap };
    }

    const yGJ = getYearGanJi(solar.year, solar.month, solar.day);
    const mGJ = getMonthGanJi(solar.year, solar.month, solar.day, yGJ.gan);
    const dGJ = getDayGanJi(solar.year, solar.month, solar.day);
    const hGJ = getHourGanJi(hourJi, dGJ.gan);

    const pillars = {
      year: pillarObj(yGJ),
      month: pillarObj(mGJ),
      day: pillarObj(dGJ),
      hour: pillarObj(hGJ)
    };

    // 오행 집계
    const counts = [0, 0, 0, 0, 0];
    [pillars.year, pillars.month, pillars.day, pillars.hour].forEach((p) => {
      if (!p) return;
      counts[p.ganOhaeng] += 1;
      counts[p.jiOhaeng] += 1;
    });
    const totalChars = counts.reduce((a, b) => a + b, 0);

    // 부족한 오행 / 가장 강한 오행
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < 5; i++) {
      if (counts[i] < counts[minIdx]) minIdx = i;
      if (counts[i] > counts[maxIdx]) maxIdx = i;
    }

    const dayOhaeng = GAN_OHAENG[dGJ.gan];
    const profile = ILGAN_PROFILE[dGJ.gan];
    const y2027 = YEAR_2027_BY_GROUP[dayOhaeng];
    const lucky = LUCKY_BY_OHAENG[minIdx];

    // 오늘의 운세 (현재 한국 시간 기준 일진과 내 일간 조합)
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 3600 * 1000);
    const ty = kst.getUTCFullYear();
    const tm = kst.getUTCMonth() + 1;
    const td = kst.getUTCDate();
    const todayGJ = getDayGanJi(ty, tm, td);
    const todayTenGod = getTenGodGroup(dGJ.gan, GAN_OHAENG[todayGJ.gan]);
    const todayMessages = [
      {
        title: "추진력과 결단이 빛나는 날",
        msg: "내 페이스를 지키며 밀고 나가면 좋습니다. 미뤄 둔 일 하나를 오전 중에 처리해 보세요.",
        advice: "혼자 밀어붙이기보다 동료와 역할을 나누면 효율이 두 배가 됩니다. 작은 경쟁심은 약이 되지만 자존심 싸움은 오늘은 삼가세요.",
        score: 84
      },
      {
        title: "표현과 아이디어가 살아나는 날",
        msg: "가벼운 대화나 메모에서 좋은 힌트가 나옵니다. 먼저 연락하면 반가운 답이 와요.",
        advice: "떠오른 아이디어를 메모하고 하나만 골라 바로 실행해 보세요. 표현·발표·연락에 좋은 날이니 미뤄 둔 답장을 보내면 반가운 소식이 옵니다.",
        score: 88
      },
      {
        title: "재물과 실속이 따르는 날",
        msg: "숫자나 비용을 정리하기 좋은 날입니다. 작은 할인이나 알짜 정보를 놓치지 마세요.",
        advice: "돈이 오가는 일, 견적·정산·쇼핑 비교에 유리한 날입니다. 충동 결제만 피하면 알짜 이득을 챙기기 좋습니다.",
        score: 90
      },
      {
        title: "책임감과 집중력이 높아지는 날",
        msg: "약속 시간을 잘 지키고 깔끔하게 마무리하면 주변의 신뢰가 한층 올라갑니다.",
        advice: "약속과 마감을 지키는 것이 운을 키웁니다. 윗사람의 말을 끝까지 듣고 정리해 보고하면 신뢰를 얻습니다.",
        score: 82
      },
      {
        title: "배움과 휴식으로 기운을 채우는 날",
        msg: "서두르기보다 한 발 물러서서 큰 그림을 점검하면 뜻밖의 좋은 조언을 듣습니다.",
        advice: "배움과 정리에 집중하기 좋은 날입니다. 서두르지 말고 한 번 더 검토하면 실수를 줄이고 귀한 조언을 얻습니다.",
        score: 86
      }
    ];

    return {
      solar,
      lunarInfo,
      gender: gender === "F" ? "여성" : "남성",
      zodiac: ZODIAC[yGJ.ji],
      pillars,
      ohaeng: {
        counts,
        total: totalChars,
        names: OHAENG_NAMES,
        shorts: OHAENG_SHORT,
        strongest: OHAENG_NAMES[maxIdx],
        weakest: OHAENG_NAMES[minIdx]
      },
      profile,
      year2027: {
        ...y2027,
        lucky
      },
      today: {
        dateStr: `${ty}년 ${tm}월 ${td}일`,
        ganji: `${CHEONGAN[todayGJ.gan]}${JIJI[todayGJ.ji]}일(${CHEONGAN_HANJA[todayGJ.gan]}${JIJI_HANJA[todayGJ.ji]}日)`,
        ...todayMessages[todayTenGod]
      }
    };
  }

  window.SajuEngine = {
    analyzeSaju,
    OHAENG_NAMES
  };
})();
