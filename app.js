/* =========================================================
   한국관광공사 국문 관광정보 서비스 (TourAPI - KorService2)
   Vanilla JavaScript + LocalStorage (외부 라이브러리/DB 미사용)
   ========================================================= */

/**
 * [배포 전 필수 설정]
 * 공공데이터포털(data.go.kr) 마이페이지의 "일반 인증키(Decoding)"를 아래에 입력하세요.
 * (공개 저장소에 올라간 키는 노출되므로 해커톤 종료 후 재발급을 권장합니다.)
 */
const DEFAULT_SERVICE_KEY = "2d42cc4f1126629132cf0068bbea8557d27e45d8cc9e5256255308d5f3555a63";

const API_BASE_URL = "https://apis.data.go.kr/B551011/KorService2";
const STORAGE_KEYS = {
  SAVED_PLACES: "tour_hackathon_places_v1",
  API_KEY: "tour_hackathon_service_key_v1",
  THEME: "tour_hackathon_theme_v1",
};

const CONTENT_TYPE_LABELS = {
  "12": "관광지",
  "14": "문화시설",
  "15": "축제/공연/행사",
  "25": "여행코스",
  "28": "레포츠",
  "32": "숙박",
  "38": "쇼핑",
  "39": "음식점",
};

// 이미지가 없을 때 표시할 인라인 SVG 플레이스홀더 (외부 URL 의존 없음)
const FALLBACK_IMAGE =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
      <rect width="480" height="300" fill="#e2e8f0"/>
      <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="18" font-weight="bold">이미지 준비 중</text>
      <text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">TourAPI 제공 이미지 없음</text>
    </svg>`
  );

/* =========================================================
   애플리케이션 상태
   ========================================================= */
const state = {
  serviceKey: DEFAULT_SERVICE_KEY || loadStoredApiKey(),
  currentTab: "search", // "search" | "saved-all" | "saved-unvisited" | "saved-visited"
  searchResults: [],
  totalCount: 0,
  pageNo: 1,
  numOfRows: 12,
  lastQuery: {
    areaCode: "",
    contentTypeId: "",
    arrange: "O",
    keyword: "",
  },
  savedPlaces: loadSavedPlaces(), // { [contentid]: PlaceRecord }
  detailCache: new Map(), // contentid -> detailCommon2 item
  isSpinning: false,
  rouletteWinner: null,
  activeModalItem: null,
};

/* =========================================================
   DOM 참조
   ========================================================= */
const els = {
  apiKeyPanel: document.getElementById("api-key-panel"),
  apiKeyToggleBtn: document.getElementById("api-key-toggle-btn"),
  apiKeyForm: document.getElementById("api-key-form"),
  apiKeyInput: document.getElementById("api-key-input"),
  apiKeyClearBtn: document.getElementById("api-key-clear-btn"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),

  searchForm: document.getElementById("search-form"),
  areaSelect: document.getElementById("area-select"),
  typeSelect: document.getElementById("type-select"),
  arrangeSelect: document.getElementById("arrange-select"),
  keywordInput: document.getElementById("keyword-input"),
  searchBtn: document.getElementById("search-btn"),

  roulettePoolCount: document.getElementById("roulette-pool-count"),
  rouletteModeInputs: document.querySelectorAll('input[name="roulette-mode"]'),
  excludeVisitedCheckbox: document.getElementById("exclude-visited-checkbox"),
  rouletteDisplay: document.getElementById("roulette-display"),
  spinRouletteBtn: document.getElementById("spin-roulette-btn"),
  rouletteResult: document.getElementById("roulette-result"),
  winnerImg: document.getElementById("winner-img"),
  winnerTitle: document.getElementById("winner-title"),
  winnerAddr: document.getElementById("winner-addr"),
  winnerDetailBtn: document.getElementById("winner-detail-btn"),
  winnerSaveBtn: document.getElementById("winner-save-btn"),
  winnerVisitBtn: document.getElementById("winner-visit-btn"),
  winnerMapLink: document.getElementById("winner-map-link"),

  statTotal: document.getElementById("stat-total"),
  statUnvisited: document.getElementById("stat-unvisited"),
  statVisited: document.getElementById("stat-visited"),
  statPercent: document.getElementById("stat-percent"),
  visitProgressBar: document.getElementById("visit-progress-bar"),
  goSavedTabBtn: document.getElementById("go-saved-tab-btn"),
  clearSavedBtn: document.getElementById("clear-saved-btn"),

  tabs: document.querySelectorAll(".tab"),
  tabCountSearch: document.getElementById("tab-count-search"),
  tabCountSaved: document.getElementById("tab-count-saved"),
  tabCountUnvisited: document.getElementById("tab-count-unvisited"),
  tabCountVisited: document.getElementById("tab-count-visited"),
  resultMeta: document.getElementById("result-meta"),

  statusBanner: document.getElementById("status-banner"),
  loadingIndicator: document.getElementById("loading-indicator"),
  cardGrid: document.getElementById("card-grid"),
  emptyState: document.getElementById("empty-state"),
  emptyStateMessage: document.getElementById("empty-state-message"),
  emptyStateSub: document.getElementById("empty-state-sub"),

  pagination: document.getElementById("pagination"),
  prevPageBtn: document.getElementById("prev-page-btn"),
  nextPageBtn: document.getElementById("next-page-btn"),
  pageInfo: document.getElementById("page-info"),

  detailModal: document.getElementById("detail-modal"),
  modalTitle: document.getElementById("modal-title"),
  modalCloseBtn: document.getElementById("modal-close-btn"),
  modalImg: document.getElementById("modal-img"),
  modalSaveBtn: document.getElementById("modal-save-btn"),
  modalVisitBtn: document.getElementById("modal-visit-btn"),
  modalKakaoLink: document.getElementById("modal-kakao-link"),
  modalNaverLink: document.getElementById("modal-naver-link"),
  modalAddr: document.getElementById("modal-addr"),
  modalTel: document.getElementById("modal-tel"),
  modalVisitedAt: document.getElementById("modal-visited-at"),
  modalOverview: document.getElementById("modal-overview"),
  modalMemoInput: document.getElementById("modal-memo-input"),
  modalMemoSaveBtn: document.getElementById("modal-memo-save-btn"),
  modalMemoStatus: document.getElementById("modal-memo-status"),
};

/* =========================================================
   LocalStorage 유틸리티
   ========================================================= */
function loadSavedPlaces() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVED_PLACES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function persistSavedPlaces() {
  try {
    localStorage.setItem(STORAGE_KEYS.SAVED_PLACES, JSON.stringify(state.savedPlaces));
  } catch (err) {
    showError("브라우저 저장 공간(localStorage)에 기록을 저장하지 못했습니다.");
    console.error(err);
  }
}

function loadStoredApiKey() {
  try {
    return localStorage.getItem(STORAGE_KEYS.API_KEY) || "";
  } catch {
    return "";
  }
}

function saveStoredApiKey(key) {
  try {
    if (key) {
      localStorage.setItem(STORAGE_KEYS.API_KEY, key);
    } else {
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
    }
  } catch (err) {
    console.error(err);
  }
}

/* =========================================================
   TourAPI 호출 로직 (XML 오류 응답 및 빈 결과 방어 포함)
   ========================================================= */
function normalizeHttpsUrl(url) {
  if (!url) return "";
  return String(url).trim().replace(/^http:\/\//i, "https://");
}

function normalizeTourItem(raw) {
  return {
    contentid: String(raw.contentid || ""),
    contenttypeid: String(raw.contenttypeid || ""),
    title: raw.title || "이름 없음",
    addr1: raw.addr1 || "주소 정보 없음",
    addr2: raw.addr2 || "",
    tel: raw.tel || "",
    firstimage: normalizeHttpsUrl(raw.firstimage || raw.firstimage2),
    mapx: raw.mapx ? String(raw.mapx) : "",
    mapy: raw.mapy ? String(raw.mapy) : "",
  };
}

function buildKakaoMapUrl(item) {
  if (!item.mapy || !item.mapx) return "";
  const safeTitle = item.title.replace(/,/g, " ");
  return `https://map.kakao.com/link/to/${encodeURIComponent(safeTitle)},${item.mapy},${item.mapx}`;
}

function buildNaverMapUrl(item) {
  return `https://map.naver.com/p/search/${encodeURIComponent(item.title)}`;
}

async function requestTourApi(endpoint, extraParams = {}) {
  let key = (state.serviceKey || "").replace(/\s+/g, "");
  if (!key) {
    els.apiKeyPanel.hidden = false;
    throw new Error(
      "TourAPI 인증키가 설정되지 않았습니다. 상단 'API 키 설정'에 Decoding 키를 입력하거나 app.js의 DEFAULT_SERVICE_KEY를 채워주세요."
    );
  }

  // Encoding 키(%2B 등)를 넣은 경우 URLSearchParams 이중 인코딩 방지
  if (/%[0-9A-Fa-f]{2}/.test(key)) {
    try {
      key = decodeURIComponent(key);
    } catch {
      // 디코딩 불가 시 원본 유지
    }
  }

  const params = new URLSearchParams({
    serviceKey: key,
    MobileOS: "ETC",
    MobileApp: "TourRouletteApp",
    _type: "json",
    ...extraParams,
  });

  const url = `${API_BASE_URL}/${endpoint}?${params.toString()}`;
  const response = await fetch(url);
  const text = await response.text();

  // HTTP 오류와 함께 XML 에러 메시지가 내려오는 경우 원인을 먼저 추출
  if (text.trim().startsWith("<")) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, "application/xml");
    const authMsg =
      xmlDoc.querySelector("returnAuthMsg")?.textContent ||
      xmlDoc.querySelector("errMsg")?.textContent ||
      `API 인증 또는 요청 파라미터 오류 (HTTP ${response.status})`;
    console.error("[TourAPI XML 오류]", {
      endpoint,
      status: response.status,
      url: url.replace(encodeURIComponent(key), "***"),
      authMsg,
    });
    els.apiKeyPanel.hidden = false;
    throw new Error(
      `TourAPI 오류: ${authMsg} (일반 인증키가 정확한지 확인하세요.)`
    );
  }

  if (!response.ok) {
    console.error("[TourAPI HTTP 오류]", {
      endpoint,
      status: response.status,
      body: text.slice(0, 300),
    });
    throw new Error(`API 서버 오류 (HTTP ${response.status})`);
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("TourAPI 응답을 JSON으로 파싱할 수 없습니다.");
  }

  const header = json?.response?.header || json;
  if (header && header.resultCode && header.resultCode !== "0000") {
    throw new Error(`TourAPI 오류 [${header.resultCode}]: ${header.resultMsg || "요청 실패"}`);
  }

  return json?.response?.body || {};
}

async function fetchTourList(pageNo = 1) {
  clearError();
  setLoading(true);

  const { areaCode, contentTypeId, arrange, keyword } = state.lastQuery;
  const trimmedKeyword = keyword.trim();
  const endpoint = trimmedKeyword ? "searchKeyword2" : "areaBasedList2";

  const params = {
    numOfRows: String(state.numOfRows),
    pageNo: String(pageNo),
    arrange: arrange || "O",
  };

  if (areaCode) params.areaCode = areaCode;
  if (contentTypeId) params.contentTypeId = contentTypeId;
  if (trimmedKeyword) params.keyword = trimmedKeyword;

  try {
    const body = await requestTourApi(endpoint, params);
    const rawItem = body?.items?.item;
    const list = Array.isArray(rawItem) ? rawItem : rawItem ? [rawItem] : [];

    state.searchResults = list.map(normalizeTourItem);
    state.totalCount = Number(body?.totalCount || 0);
    state.pageNo = Number(body?.pageNo || pageNo);

    renderAll();
  } catch (err) {
    state.searchResults = [];
    state.totalCount = 0;
    showError(err.message || "관광 데이터를 불러오는 중 오류가 발생했습니다.");
    renderAll();
  } finally {
    setLoading(false);
  }
}

async function fetchTourDetail(contentid) {
  if (state.detailCache.has(contentid)) {
    return state.detailCache.get(contentid);
  }

  const body = await requestTourApi("detailCommon2", {
    contentId: contentid,
  });

  const rawItem = body?.items?.item;
  const detail = Array.isArray(rawItem) ? rawItem[0] : rawItem || null;
  if (detail) {
    state.detailCache.set(contentid, detail);
  }
  return detail;
}

/* =========================================================
   저장(가볼 곳) · 방문 완료 체크 · 한 줄 메모 관리
   ========================================================= */
function isSaved(contentid) {
  return Boolean(state.savedPlaces[contentid]);
}

function isVisited(contentid) {
  return Boolean(state.savedPlaces[contentid]?.visited);
}

function toggleSavePlace(item) {
  const id = item.contentid;
  if (state.savedPlaces[id]) {
    delete state.savedPlaces[id];
  } else {
    state.savedPlaces[id] = {
      ...item,
      savedAt: new Date().toLocaleDateString("ko-KR"),
      visited: false,
      visitedAt: null,
      memo: "",
    };
  }
  persistSavedPlaces();
  renderAll();
  syncWinnerAndModalUI();
}

function toggleVisitedPlace(item) {
  const id = item.contentid;
  const today = new Date().toLocaleDateString("ko-KR");

  if (!state.savedPlaces[id]) {
    // 저장하지 않은 장소도 바로 방문 완료로 체크 가능
    state.savedPlaces[id] = {
      ...item,
      savedAt: today,
      visited: true,
      visitedAt: today,
      memo: "",
    };
  } else {
    const nextVisited = !state.savedPlaces[id].visited;
    state.savedPlaces[id].visited = nextVisited;
    state.savedPlaces[id].visitedAt = nextVisited ? today : null;
  }

  persistSavedPlaces();
  renderAll();
  syncWinnerAndModalUI();
}

function saveMemoForPlace(item, memoText) {
  const id = item.contentid;
  const trimmed = memoText.trim();

  if (!trimmed && !state.savedPlaces[id]) {
    return false;
  }

  if (!state.savedPlaces[id]) {
    state.savedPlaces[id] = {
      ...item,
      savedAt: new Date().toLocaleDateString("ko-KR"),
      visited: false,
      visitedAt: null,
      memo: trimmed,
    };
  } else {
    state.savedPlaces[id].memo = trimmed;
  }

  persistSavedPlaces();
  renderAll();
  syncWinnerAndModalUI();
  return true;
}

/* =========================================================
   랜덤 룰렛 추천 로직
   ========================================================= */
function getSelectedRouletteMode() {
  const checked = document.querySelector('input[name="roulette-mode"]:checked');
  return checked ? checked.value : "search";
}

function getRouletteCandidates() {
  const mode = getSelectedRouletteMode();
  const excludeVisited = els.excludeVisitedCheckbox.checked;
  const baseList =
    mode === "saved" ? Object.values(state.savedPlaces) : state.searchResults;

  if (!excludeVisited) return baseList;
  return baseList.filter((item) => !isVisited(item.contentid));
}

function updateRoulettePoolBadge() {
  const mode = getSelectedRouletteMode();
  if (mode === "saved") {
    const excludeVisited = els.excludeVisitedCheckbox.checked;
    const savedList = Object.values(state.savedPlaces);
    const count = excludeVisited
      ? savedList.filter((item) => !isVisited(item.contentid)).length
      : savedList.length;
    els.roulettePoolCount.textContent = `후보 ${count}곳`;
    return;
  }

  // 검색 결과 모드: 전체 건수 표시
  els.roulettePoolCount.textContent =
    state.totalCount > 0
      ? `전체 ${state.totalCount.toLocaleString("ko-KR")}곳`
      : "후보 0곳";
}

function spinRoulette() {
  if (state.isSpinning) return;

  const candidates = getRouletteCandidates();
  if (candidates.length === 0) {
    els.rouletteDisplay.classList.remove("is-spinning", "is-winner");
    els.rouletteDisplay.textContent =
      "추첨 가능한 후보가 없습니다. 검색하거나 '방문 완료 제외'를 해제해 보세요.";
    els.rouletteResult.hidden = true;
    return;
  }

  state.isSpinning = true;
  els.spinRouletteBtn.disabled = true;
  els.rouletteResult.hidden = true;
  els.rouletteDisplay.classList.remove("is-winner");
  els.rouletteDisplay.classList.add("is-spinning");

  // 후보가 1곳뿐이면 짧게 연출 후 바로 선정
  const totalSteps = candidates.length === 1 ? 6 : 22;
  let step = 0;
  let delay = 55;
  let picked = candidates[0];

  function tick() {
    picked = candidates[Math.floor(Math.random() * candidates.length)];
    els.rouletteDisplay.textContent = picked.title;
    step += 1;

    if (step < totalSteps) {
      delay = Math.round(delay * 1.12);
      setTimeout(tick, delay);
    } else {
      state.isSpinning = false;
      state.rouletteWinner = picked;
      els.spinRouletteBtn.disabled = false;
      els.rouletteDisplay.classList.remove("is-spinning");
      els.rouletteDisplay.classList.add("is-winner");
      els.rouletteDisplay.textContent = `🎉 당첨: ${picked.title}`;
      renderRouletteWinner(picked);
    }
  }

  tick();
}

function renderRouletteWinner(item) {
  if (!item) {
    els.rouletteResult.hidden = true;
    return;
  }

  els.winnerImg.onerror = () => {
    els.winnerImg.onerror = null;
    els.winnerImg.src = FALLBACK_IMAGE;
  };
  els.winnerImg.src = item.firstimage || FALLBACK_IMAGE;
  els.winnerImg.alt = item.title;
  els.winnerTitle.textContent = item.title;
  els.winnerAddr.textContent = item.addr1;

  const saved = isSaved(item.contentid);
  const visited = isVisited(item.contentid);

  els.winnerSaveBtn.textContent = saved ? "★ 여행장 저장됨" : "☆ 가볼 곳 담기";
  els.winnerSaveBtn.classList.toggle("is-active", saved);

  els.winnerVisitBtn.textContent = visited ? "✅ 방문 완료됨" : "방문 완료 체크";
  els.winnerVisitBtn.classList.toggle("is-active", visited);

  const kakaoUrl = buildKakaoMapUrl(item);
  if (kakaoUrl) {
    els.winnerMapLink.href = kakaoUrl;
    els.winnerMapLink.hidden = false;
  } else {
    els.winnerMapLink.hidden = true;
  }

  els.winnerDetailBtn.onclick = () => openDetailModal(item);
  els.winnerSaveBtn.onclick = () => toggleSavePlace(item);
  els.winnerVisitBtn.onclick = () => toggleVisitedPlace(item);

  els.rouletteResult.hidden = false;
}

/* =========================================================
   상세 모달 로직
   ========================================================= */
function stripHtmlTags(htmlString) {
  if (!htmlString) return "";
  const doc = new DOMParser().parseFromString(htmlString, "text/html");
  return (doc.body.textContent || "").trim();
}

async function openDetailModal(item) {
  state.activeModalItem = item;
  els.detailModal.hidden = false;
  document.body.style.overflow = "hidden";

  els.modalTitle.textContent = item.title;
  els.modalImg.onerror = () => {
    els.modalImg.onerror = null;
    els.modalImg.src = FALLBACK_IMAGE;
  };
  els.modalImg.src = item.firstimage || FALLBACK_IMAGE;
  els.modalImg.alt = item.title;

  els.modalAddr.textContent = [item.addr1, item.addr2].filter(Boolean).join(" ") || "-";
  els.modalTel.textContent = item.tel || "제공된 연락처 없음";
  els.modalOverview.textContent = "상세 설명을 불러오는 중입니다...";
  els.modalMemoStatus.textContent = "";

  const kakaoUrl = buildKakaoMapUrl(item);
  if (kakaoUrl) {
    els.modalKakaoLink.href = kakaoUrl;
    els.modalKakaoLink.hidden = false;
  } else {
    els.modalKakaoLink.hidden = true;
  }
  els.modalNaverLink.href = buildNaverMapUrl(item);

  syncModalPlaceState(item);

  try {
    const detail = await fetchTourDetail(item.contentid);
    if (!state.activeModalItem || state.activeModalItem.contentid !== item.contentid) {
      return;
    }

    if (detail) {
      const overviewText = stripHtmlTags(detail.overview);
      els.modalOverview.textContent = overviewText || "등록된 상세 소개가 없습니다.";
      if (detail.tel) {
        els.modalTel.textContent = stripHtmlTags(detail.tel);
      }
      if (detail.addr1) {
        els.modalAddr.textContent = [detail.addr1, detail.addr2].filter(Boolean).join(" ");
      }
    } else {
      els.modalOverview.textContent = "등록된 상세 소개가 없습니다.";
    }
  } catch (err) {
    els.modalOverview.textContent = `상세 정보를 불러오지 못했습니다. (${err.message})`;
  }
}

function syncModalPlaceState(item) {
  if (!item) return;
  const record = state.savedPlaces[item.contentid];
  const saved = Boolean(record);
  const visited = Boolean(record?.visited);

  els.modalSaveBtn.textContent = saved ? "★ 여행장 저장됨" : "☆ 가볼 곳 담기";
  els.modalSaveBtn.classList.toggle("is-active", saved);

  els.modalVisitBtn.textContent = visited ? "✅ 방문 완료됨" : "방문 완료 체크";
  els.modalVisitBtn.classList.toggle("is-active", visited);

  els.modalVisitedAt.textContent = visited
    ? `방문 완료 (${record.visitedAt || "날짜 기록됨"})`
    : "아직 방문하지 않음";

  els.modalMemoInput.value = record?.memo || "";
}

function closeDetailModal() {
  state.activeModalItem = null;
  els.detailModal.hidden = true;
  document.body.style.overflow = "";
}

function syncWinnerAndModalUI() {
  if (state.rouletteWinner && !els.rouletteResult.hidden) {
    renderRouletteWinner(state.rouletteWinner);
  }
  if (state.activeModalItem && !els.detailModal.hidden) {
    syncModalPlaceState(state.activeModalItem);
  }
}

/* =========================================================
   렌더링 함수
   ========================================================= */
function getVisibleListForCurrentTab() {
  const savedArray = Object.values(state.savedPlaces);

  switch (state.currentTab) {
    case "saved-all":
      return savedArray;
    case "saved-unvisited":
      return savedArray.filter((item) => !item.visited);
    case "saved-visited":
      return savedArray.filter((item) => item.visited);
    case "search":
    default:
      return state.searchResults;
  }
}

function createPlaceCard(item) {
  const savedRecord = state.savedPlaces[item.contentid];
  const saved = Boolean(savedRecord);
  const visited = Boolean(savedRecord?.visited);

  const card = document.createElement("article");
  card.className = `card${visited ? " is-visited" : ""}`;

  // 이미지 영역
  const media = document.createElement("div");
  media.className = "card-media";
  media.addEventListener("click", () => openDetailModal(item));

  const img = document.createElement("img");
  img.className = "card-img";
  img.onerror = () => {
    img.onerror = null;
    img.src = FALLBACK_IMAGE;
  };
  img.src = item.firstimage || FALLBACK_IMAGE;
  img.alt = item.title;
  img.loading = "lazy";
  media.appendChild(img);

  const badgeGroup = document.createElement("div");
  badgeGroup.className = "card-badge-group";

  const typeLabel = CONTENT_TYPE_LABELS[item.contenttypeid];
  if (typeLabel) {
    const typeBadge = document.createElement("span");
    typeBadge.className = "badge badge-type";
    typeBadge.textContent = typeLabel;
    badgeGroup.appendChild(typeBadge);
  }

  if (visited) {
    const visitBadge = document.createElement("span");
    visitBadge.className = "badge badge-visited";
    visitBadge.textContent = savedRecord.visitedAt
      ? `✓ 방문 완료 (${savedRecord.visitedAt})`
      : "✓ 방문 완료";
    badgeGroup.appendChild(visitBadge);
  }

  media.appendChild(badgeGroup);
  card.appendChild(media);

  // 본문 영역
  const body = document.createElement("div");
  body.className = "card-body";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = item.title;
  title.addEventListener("click", () => openDetailModal(item));
  body.appendChild(title);

  const addr = document.createElement("p");
  addr.className = "card-addr";
  addr.textContent = item.addr1;
  body.appendChild(addr);

  if (savedRecord?.memo) {
    const memoPreview = document.createElement("p");
    memoPreview.className = "card-memo-preview";
    memoPreview.textContent = `📝 ${savedRecord.memo}`;
    body.appendChild(memoPreview);
  }

  // 액션 버튼 영역
  const actions = document.createElement("div");
  actions.className = "card-actions";

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = `btn btn-sm btn-outline${saved ? " is-active" : ""}`;
  saveBtn.textContent = saved ? "★ 저장됨" : "☆ 담기";
  saveBtn.addEventListener("click", () => toggleSavePlace(item));

  const visitBtn = document.createElement("button");
  visitBtn.type = "button";
  visitBtn.className = `btn btn-sm btn-success${visited ? " is-active" : ""}`;
  visitBtn.textContent = visited ? "✅ 방문 완료" : "방문 체크";
  visitBtn.addEventListener("click", () => toggleVisitedPlace(item));

  actions.appendChild(saveBtn);
  actions.appendChild(visitBtn);
  body.appendChild(actions);
  card.appendChild(body);

  return card;
}

function renderStatsAndTabs() {
  const savedList = Object.values(state.savedPlaces);
  const totalSaved = savedList.length;
  const visitedCount = savedList.filter((item) => item.visited).length;
  const unvisitedCount = totalSaved - visitedCount;
  const percent = totalSaved > 0 ? Math.round((visitedCount / totalSaved) * 100) : 0;

  els.statTotal.textContent = String(totalSaved);
  els.statUnvisited.textContent = String(unvisitedCount);
  els.statVisited.textContent = String(visitedCount);
  els.statPercent.textContent = `${percent}%`;
  els.visitProgressBar.value = percent;

  els.tabCountSearch.textContent = String(state.searchResults.length);
  els.tabCountSaved.textContent = String(totalSaved);
  els.tabCountUnvisited.textContent = String(unvisitedCount);
  els.tabCountVisited.textContent = String(visitedCount);

  els.tabs.forEach((tabBtn) => {
    const active = tabBtn.dataset.tab === state.currentTab;
    tabBtn.classList.toggle("is-active", active);
    tabBtn.setAttribute("aria-selected", String(active));
  });

  updateRoulettePoolBadge();
}

function renderPagination() {
  if (state.currentTab !== "search" || state.totalCount <= state.numOfRows) {
    els.pagination.hidden = true;
    return;
  }

  const totalPages = Math.max(1, Math.ceil(state.totalCount / state.numOfRows));
  els.pageInfo.textContent = `${state.pageNo} / ${totalPages} 페이지`;
  els.prevPageBtn.disabled = state.pageNo <= 1;
  els.nextPageBtn.disabled = state.pageNo >= totalPages;
  els.pagination.hidden = false;
}

function renderCards() {
  const items = getVisibleListForCurrentTab();
  els.cardGrid.innerHTML = "";

  if (state.currentTab === "search") {
    els.resultMeta.textContent =
      state.totalCount > 0
        ? `총 ${state.totalCount.toLocaleString("ko-KR")}건 중 ${items.length}건 표시`
        : "";
  } else {
    els.resultMeta.textContent = `저장된 항목 ${items.length}곳`;
  }

  if (items.length === 0) {
    els.emptyState.hidden = false;
    if (state.currentTab === "search") {
      els.emptyStateMessage.textContent = "검색된 관광지가 없습니다.";
      els.emptyStateSub.textContent = "필터 조건을 바꾸거나 다른 키워드로 다시 검색해 보세요.";
    } else if (state.currentTab === "saved-unvisited") {
      els.emptyStateMessage.textContent = "가볼 곳(미방문) 목록이 비어 있습니다.";
      els.emptyStateSub.textContent = "검색 결과에서 마음에 드는 장소를 담아보세요.";
    } else if (state.currentTab === "saved-visited") {
      els.emptyStateMessage.textContent = "아직 방문 완료한 장소가 없습니다.";
      els.emptyStateSub.textContent = "다녀온 여행지 카드의 '방문 체크' 버튼을 눌러 기록해 보세요.";
    } else {
      els.emptyStateMessage.textContent = "저장된 여행지가 없습니다.";
      els.emptyStateSub.textContent = "카드에서 '담기' 또는 '방문 체크'를 누르면 이곳에 모입니다.";
    }
    return;
  }

  els.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.appendChild(createPlaceCard(item)));
  els.cardGrid.appendChild(fragment);
}

function renderAll() {
  renderStatsAndTabs();
  renderCards();
  renderPagination();
}

function setLoading(isLoading) {
  els.loadingIndicator.hidden = !isLoading;
  els.searchBtn.disabled = isLoading;
  if (isLoading) {
    els.emptyState.hidden = true;
  }
}

function showError(message) {
  els.statusBanner.textContent = message;
  els.statusBanner.hidden = false;
}

function clearError() {
  els.statusBanner.textContent = "";
  els.statusBanner.hidden = true;
}

/* =========================================================
   다크모드 초기화 및 전환
   ========================================================= */
function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  els.themeToggleBtn.textContent = isDark ? "☀️ 라이트모드" : "🌙 다크모드";
}

function initTheme() {
  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "light";
  } catch {
    savedTheme = "light";
  }
  applyTheme(savedTheme);
}

/* =========================================================
   이벤트 바인딩 및 앱 시작
   ========================================================= */
function bindEvents() {
  // API 키 설정 패널
  els.apiKeyToggleBtn.addEventListener("click", () => {
    els.apiKeyPanel.hidden = !els.apiKeyPanel.hidden;
    if (!els.apiKeyPanel.hidden) {
      els.apiKeyInput.value = state.serviceKey;
      els.apiKeyInput.focus();
    }
  });

  els.apiKeyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const inputKey = els.apiKeyInput.value.trim();
    state.serviceKey = inputKey;
    saveStoredApiKey(inputKey);
    els.apiKeyPanel.hidden = true;
    state.currentTab = "search";
    fetchTourList(1);
  });

  els.apiKeyClearBtn.addEventListener("click", () => {
    els.apiKeyInput.value = "";
    state.serviceKey = DEFAULT_SERVICE_KEY;
    saveStoredApiKey("");
  });

  // 다크모드 전환
  els.themeToggleBtn.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, nextTheme);
    } catch {
      // 저장 불가 환경 무시
    }
  });

  // 검색 실행
  els.searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    state.lastQuery = {
      areaCode: els.areaSelect.value,
      contentTypeId: els.typeSelect.value,
      arrange: els.arrangeSelect.value,
      keyword: els.keywordInput.value,
    };
    state.currentTab = "search";
    fetchTourList(1);
  });

  // 룰렛 제어
  els.rouletteModeInputs.forEach((radio) => {
    radio.addEventListener("change", updateRoulettePoolBadge);
  });
  els.excludeVisitedCheckbox.addEventListener("change", updateRoulettePoolBadge);
  els.spinRouletteBtn.addEventListener("click", spinRoulette);

  // 방문 현황 빠른 버튼
  els.goSavedTabBtn.addEventListener("click", () => {
    state.currentTab = "saved-all";
    renderAll();
    els.cardGrid.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.clearSavedBtn.addEventListener("click", () => {
    if (Object.keys(state.savedPlaces).length === 0) return;
    if (confirm("저장한 여행지와 방문 완료 기록을 모두 삭제할까요?")) {
      state.savedPlaces = {};
      persistSavedPlaces();
      renderAll();
      syncWinnerAndModalUI();
    }
  });

  // 탭 전환
  els.tabs.forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      state.currentTab = tabBtn.dataset.tab;
      renderAll();
    });
  });

  // 페이지네이션
  els.prevPageBtn.addEventListener("click", () => {
    if (state.pageNo > 1) {
      fetchTourList(state.pageNo - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  els.nextPageBtn.addEventListener("click", () => {
    const totalPages = Math.ceil(state.totalCount / state.numOfRows);
    if (state.pageNo < totalPages) {
      fetchTourList(state.pageNo + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  // 모달 닫기 및 내부 액션
  els.modalCloseBtn.addEventListener("click", closeDetailModal);
  els.detailModal.addEventListener("click", (e) => {
    if (e.target === els.detailModal) {
      closeDetailModal();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.detailModal.hidden) {
      closeDetailModal();
    }
  });

  els.modalSaveBtn.addEventListener("click", () => {
    if (state.activeModalItem) toggleSavePlace(state.activeModalItem);
  });

  els.modalVisitBtn.addEventListener("click", () => {
    if (state.activeModalItem) toggleVisitedPlace(state.activeModalItem);
  });

  els.modalMemoSaveBtn.addEventListener("click", () => {
    if (!state.activeModalItem) return;
    const saved = saveMemoForPlace(state.activeModalItem, els.modalMemoInput.value);
    els.modalMemoStatus.textContent = saved ? "저장되었습니다!" : "메모 내용을 입력해 주세요.";
    setTimeout(() => {
      els.modalMemoStatus.textContent = "";
    }, 2000);
  });
}

function init() {
  initTheme();
  bindEvents();
  renderAll();

  if (state.serviceKey) {
    fetchTourList(1);
  } else {
    els.apiKeyPanel.hidden = false;
    showError(
      "TourAPI 일반 인증키(Decoding)를 입력하면 관광지 데이터를 바로 불러옵니다. (배포 시 app.js 상단의 DEFAULT_SERVICE_KEY에 입력하세요.)"
    );
  }
}

init();
