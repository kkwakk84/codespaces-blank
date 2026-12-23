const STORAGE_KEY = "odapnote-problems-v1";

const initialProblems = [
  {
    id: "sample-1",
    category: "행정법",
    question: "행정행위의 하자는 원칙적으로 사정판결의 대상이 될 수 있다.",
    answer: "정답: X\n사정판결은 처분이 위법하지만 취소가 공공복리에 현저히 적합하지 않은 경우에 하는 판결이에요. 무효인 처분에는 적용되지 않습니다.",
    date: "2026-12-21",
    mastered: false,
    createdAt: 1,
  },
  {
    id: "sample-2",
    category: "한국사",
    question: "고려 광종은 노비안검법을 실시하여 국가 재정을 확충하고 왕권을 강화했다.",
    answer: "정답: O\n노비안검법(956)은 억울하게 노비가 된 사람을 양인으로 해방하여 호족의 세력을 약화하고 국가의 조세 기반을 넓혔어요.",
    date: "2026-12-19",
    mastered: false,
    createdAt: 2,
  },
  {
    id: "sample-3",
    category: "영어",
    question: "The committee have reached a final decision after a long discussion.",
    answer: "정답: have → has\ncommittee는 하나의 집단을 나타내는 집합명사이므로 단수 취급합니다.",
    date: "2026-12-17",
    mastered: true,
    createdAt: 3,
  },
];

const listEl = document.querySelector("#problem-list");
const emptyEl = document.querySelector("#empty-state");
const modal = document.querySelector("#modal-backdrop");
const form = document.querySelector("#problem-form");
const toastEl = document.querySelector("#toast");
let storageLoadError = false;
const state = { problems: loadProblems(), view: "all", filter: "all", category: "", query: "", newestFirst: true };
let toastTimer;

function loadProblems() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialProblems));
      return [...initialProblems];
    }
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("저장된 오답 데이터 형식이 올바르지 않습니다.");
    return parsed;
  } catch (error) {
    console.error("오답 기록을 불러오지 못했습니다.", error);
    storageLoadError = true;
    return [];
  }
}

function saveProblems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.problems));
    return true;
  } catch (error) {
    console.error("오답 기록을 저장하지 못했습니다.", error);
    showToast("저장에 실패했어요. 브라우저 저장 공간을 확인해 주세요.");
    return false;
  }
}

function todayString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value) {
  if (!value) return "날짜 미정";
  const [, month, day] = value.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function getVisibleProblems() {
  let problems = [...state.problems];
  if (state.view === "review") problems = problems.filter((problem) => !problem.mastered);
  if (state.view === "mastered") problems = problems.filter((problem) => problem.mastered);
  if (state.filter === "pending") problems = problems.filter((problem) => !problem.mastered);
  if (state.filter === "mastered") problems = problems.filter((problem) => problem.mastered);
  if (state.category) problems = problems.filter((problem) => problem.category === state.category);
  const query = state.query.trim().toLocaleLowerCase("ko");
  if (query) {
    problems = problems.filter((problem) =>
      `${problem.question} ${problem.answer} ${problem.category}`.toLocaleLowerCase("ko").includes(query),
    );
  }
  return problems.sort((a, b) => state.newestFirst ? b.createdAt - a.createdAt : a.createdAt - b.createdAt);
}

function renderStats() {
  const total = state.problems.length;
  const mastered = state.problems.filter((problem) => problem.mastered).length;
  const pending = total - mastered;
  const progress = total ? Math.round((mastered / total) * 100) : 0;
  document.querySelector("#total-count").textContent = total;
  document.querySelector("#pending-count").textContent = pending;
  document.querySelector("#mastered-count").textContent = mastered;
  document.querySelector("#progress-count").textContent = progress;
  document.querySelector("#sidebar-total").textContent = total;
  document.querySelector("#heading-count").textContent = getVisibleProblems().length;
  document.querySelector("#progress-bar").style.width = `${progress}%`;
}

function renderList() {
  const problems = getVisibleProblems();
  listEl.innerHTML = problems.map((problem, index) => `
    <article class="problem-card" data-id="${escapeHtml(problem.id)}">
      <div class="problem-main">
        <div class="problem-number">${String(index + 1).padStart(2, "0")}</div>
        <div class="problem-body">
          <div class="problem-meta">
            <span class="category-tag" data-category="${escapeHtml(problem.category)}">${escapeHtml(problem.category)}</span>
            <span class="problem-date">${escapeHtml(formatDate(problem.date))} 기록</span>
          </div>
          <p class="problem-question">${escapeHtml(problem.question)}</p>
        </div>
      </div>
      <div class="problem-footer">
        <button class="answer-toggle" data-action="answer" aria-expanded="false">⌄ 정답 / 해설 보기</button>
        <div class="card-actions">
          <span class="status-badge ${problem.mastered ? "done" : ""}">${problem.mastered ? "복습 완료" : "복습 대기"}</span>
          <button class="card-action" data-action="toggle">${problem.mastered ? "다시 복습" : "복습 완료"}</button>
          <button class="card-action delete-action" data-action="delete" aria-label="오답 삭제">삭제</button>
        </div>
      </div>
      <div class="answer-panel" hidden><strong>정답 / 해설</strong>${escapeHtml(problem.answer || "아직 해설을 기록하지 않았어요.")}</div>
    </article>
  `).join("");

  emptyEl.hidden = problems.length > 0;
  document.querySelector("#list-footer").textContent = problems.length ? `총 ${problems.length}개의 오답을 보고 있어요` : "";
  document.querySelector("#heading-count").textContent = problems.length;
  if (problems.length) return;

  const filtered = state.filter !== "all" || state.view !== "all" || state.category || state.query;
  document.querySelector("#empty-title").textContent = filtered ? "조건에 맞는 오답이 없어요" : "아직 기록된 오답이 없어요";
  document.querySelector("#empty-copy").textContent = filtered
    ? "검색어나 필터를 바꾸거나 새로운 오답을 기록해 보세요."
    : "첫 번째 오답을 기록하고 나만의 학습 노트를 만들어보세요.";
  document.querySelector("#empty-add").hidden = Boolean(filtered);
}

function render() {
  renderStats();
  renderList();
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function openModal() {
  form.reset();
  document.querySelector("#date-input").value = todayString();
  document.querySelector("#form-error").textContent = "";
  modal.hidden = false;
  document.querySelector("#question-input").focus();
}

function closeModal() {
  modal.hidden = true;
  document.querySelector("#open-modal").focus();
}

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric", month: "long", day: "numeric", weekday: "short",
}).format(new Date());

document.querySelector("#open-modal").addEventListener("click", openModal);
document.querySelector("#empty-add").addEventListener("click", openModal);
document.querySelector("#close-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-modal").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector("#search-input").focus();
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = document.querySelector("#question-input").value.trim();
  if (!question) {
    document.querySelector("#form-error").textContent = "문제를 입력해 주세요.";
    document.querySelector("#question-input").focus();
    return;
  }
  const problem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    category: document.querySelector("#category-input").value,
    question,
    answer: document.querySelector("#answer-input").value.trim(),
    date: document.querySelector("#date-input").value || todayString(),
    mastered: false,
    createdAt: Date.now(),
  };
  state.problems.unshift(problem);
  if (!saveProblems()) {
    state.problems.shift();
    return;
  }
  state.view = "all";
  state.filter = "all";
  state.category = "";
  document.querySelector("#search-input").value = "";
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === "all"));
  document.querySelectorAll(".subject-item").forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".filter-button").forEach((item) => item.classList.toggle("selected", item.dataset.filter === "all"));
  closeModal();
  render();
  if (storageLoadError) showToast("기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
  showToast("오답을 기록했어요. 다시 풀어보며 내 것으로 만들어봐요!");
});

listEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const card = button.closest(".problem-card");
  const problem = state.problems.find((item) => item.id === card.dataset.id);
  if (!problem) return;

  if (button.dataset.action === "answer") {
    const panel = card.querySelector(".answer-panel");
    const expanded = panel.hidden;
    panel.hidden = !expanded;
    button.setAttribute("aria-expanded", String(expanded));
    button.textContent = expanded ? "⌃ 정답 / 해설 접기" : "⌄ 정답 / 해설 보기";
  } else if (button.dataset.action === "toggle") {
    problem.mastered = !problem.mastered;
    if (saveProblems()) {
      render();
      showToast(problem.mastered ? "복습 완료로 표시했어요!" : "복습 대기로 이동했어요.");
    } else {
      problem.mastered = !problem.mastered;
    }
  } else if (button.dataset.action === "delete") {
    if (!window.confirm("이 오답 기록을 삭제할까요?")) return;
    const index = state.problems.indexOf(problem);
    state.problems.splice(index, 1);
    if (saveProblems()) {
      render();
      showToast("오답 기록을 삭제했어요.");
    } else {
      state.problems.splice(index, 0, problem);
    }
  }
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach((item) => item.classList.toggle("selected", item === button));
    render();
  });
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    state.view = button.dataset.view;
    state.filter = "all";
    state.category = "";
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelectorAll(".subject-item").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".filter-button").forEach((item) => item.classList.toggle("selected", item.dataset.filter === "all"));
    document.querySelector("#list-title").textContent = state.view === "review" ? "복습할 문제" : state.view === "mastered" ? "복습 완료" : "나의 오답";
    render();
  });
});

document.querySelectorAll(".subject-item").forEach((button) => {
  button.addEventListener("click", () => {
    state.category = button.dataset.category;
    state.view = "all";
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === "all"));
    document.querySelectorAll(".subject-item").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelector("#list-title").textContent = `${state.category} 오답`;
    render();
  });
});

document.querySelector("#search-input").addEventListener("input", (event) => {
  state.query = event.target.value;
  render();
});

document.querySelector("#sort-button").addEventListener("click", (event) => {
  state.newestFirst = !state.newestFirst;
  event.currentTarget.innerHTML = `${state.newestFirst ? "최근 기록순" : "오래된 순"} <span>⌄</span>`;
  render();
});

render();
