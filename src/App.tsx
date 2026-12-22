import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, Bot, BookOpen, BrainCircuit, CalendarDays, Check, ChevronRight,
  CircleHelp, Clock3, Command, Database, FilePlus2, Gauge, LayoutDashboard, Menu,
  Search, Settings2, Sparkles, Target, X,
} from "lucide-react";
import { QuestionForm, type QuestionDraft } from "./components/QuestionForm";
import { db } from "./db/database";
import type { ReviewResult, ReviewSession, StudyQuestion } from "./db/schema";

type PageId = "home" | "mistakes" | "coach" | "plan" | "focus" | "stats" | "agent" | "settings";
const navigation: { id: PageId; label: string; icon: typeof LayoutDashboard; group: "학습" | "관리" }[] = [
  { id: "home", label: "홈 / 대시보드", icon: LayoutDashboard, group: "학습" },
  { id: "mistakes", label: "오답노트", icon: BookOpen, group: "학습" },
  { id: "coach", label: "AI 학습 코치", icon: BrainCircuit, group: "학습" },
  { id: "plan", label: "공부 계획 및 일정", icon: CalendarDays, group: "학습" },
  { id: "focus", label: "집중력 관리", icon: Target, group: "관리" },
  { id: "stats", label: "학습 통계", icon: Activity, group: "관리" },
  { id: "agent", label: "AI 에이전트", icon: Bot, group: "관리" },
  { id: "settings", label: "설정 및 데이터 관리", icon: Settings2, group: "관리" },
];
const pageCopy: Record<PageId, { title: string; subtitle: string; eyebrow: string }> = {
  home: { title: "오늘의 학습을\n한눈에 살펴보세요.", subtitle: "작은 기록이 쌓여 나에게 맞는 공부 방법이 됩니다.", eyebrow: "YOUR LEARNING, IN VIEW" },
  mistakes: { title: "틀린 문제를\n성장의 단서로.", subtitle: "문제와 풀이를 기록하고, 다시 볼 오답을 한곳에서 정리하세요.", eyebrow: "REVIEW & REFLECT" },
  coach: { title: "나에게 맞는\n공부 방법을 찾아요.", subtitle: "학습 기록을 바탕으로 습관과 개선 방향을 살펴보는 공간입니다.", eyebrow: "PERSONAL LEARNING COACH" },
  plan: { title: "목표를 오늘의\n실천으로 연결해요.", subtitle: "학습 계획과 일정, 진행 상황을 함께 관리합니다.", eyebrow: "PLAN YOUR PROGRESS" },
  focus: { title: "나만의 집중\n리듬을 알아가요.", subtitle: "집중 시간과 휴식, 공부 중 떠오른 생각을 기록합니다.", eyebrow: "FOCUS & HABITS" },
  stats: { title: "꾸준한 학습의\n흐름을 확인해요.", subtitle: "학습 기록이 쌓이면 변화와 취약점을 살펴볼 수 있습니다.", eyebrow: "LEARNING INSIGHTS" },
  agent: { title: "학습에 필요한 일을\n함께 정리해요.", subtitle: "자연어 명령으로 계획을 세우고 도구를 연결하는 공간입니다.", eyebrow: "STUDY AGENT" },
  settings: { title: "학습 데이터와\n환경을 관리해요.", subtitle: "기기 저장 상태와 데이터 보호 방법을 확인합니다.", eyebrow: "PREFERENCES & DATA" },
};

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "long" }).format(date);
}
function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "날짜 미정" : new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric" }).format(date);
}

export default function App() {
  const [page, setPage] = useState<PageId>("home");
  const [questions, setQuestions] = useState<StudyQuestion[]>([]);
  const [reviews, setReviews] = useState<ReviewSession[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<StudyQuestion>();
  const [searchTerm, setSearchTerm] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");
  const [pageError, setPageError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function refreshData() {
    const [questionRows, reviewRows] = await Promise.all([db.questions.toArray(), db.reviews.toArray()]);
    setQuestions([...questionRows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    setReviews(reviewRows);
  }
  useEffect(() => {
    let current = true;
    Promise.all([db.questions.toArray(), db.reviews.toArray()])
      .then(([questionRows, reviewRows]) => {
        if (!current) return;
        setQuestions([...questionRows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
        setReviews(reviewRows);
      })
      .catch(() => { if (current) setPageError("저장된 학습 데이터를 불러오지 못했습니다."); })
      .finally(() => { if (current) setIsLoading(false); });
    return () => { current = false; };
  }, []);

  const dueReviews = useMemo(() => reviews.filter((review) => review.state === "scheduled" && review.dueAt.slice(0, 10) <= new Date().toISOString().slice(0, 10)), [reviews]);
  const subjectRows = useMemo(() => {
    const counts = new Map<string, number>();
    questions.forEach((question) => counts.set(question.subject.trim() || "과목 미지정", (counts.get(question.subject.trim() || "과목 미지정") ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [questions]);
  const filteredQuestions = questions.filter((question) => [question.subject, question.unit, question.question, question.confirmedReason].join(" ").toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase()));
  const copy = pageCopy[page];

  async function handleSave(draft: QuestionDraft) {
    const now = new Date().toISOString();
    setPageError("");
    if (selectedQuestion?.id !== undefined) {
      await db.questions.update(selectedQuestion.id, { ...draft, updatedAt: now });
      setSelectedQuestion({ ...selectedQuestion, ...draft, updatedAt: now });
      setStatusMessage("변경 사항을 저장했습니다.");
    } else {
      const questionId = await db.questions.add({ ...draft, createdAt: now, updatedAt: now });
      if (typeof questionId !== "number") throw new Error("오답 기록 ID를 확인하지 못했습니다.");
      const dueAt = new Date();
      dueAt.setDate(dueAt.getDate() + 1);
      dueAt.setHours(9, 0, 0, 0);
      await db.reviews.add({ questionId, dueAt: dueAt.toISOString(), state: "scheduled" });
      setSelectedQuestion(undefined);
      setStatusMessage("오답 기록과 첫 복습 일정(1일 뒤)을 저장했습니다.");
    }
    await refreshData();
    setFormVersion((version) => version + 1);
  }
  async function handleDelete(question: StudyQuestion) {
    if (question.id === undefined || !window.confirm("이 오답 기록을 삭제할까요?")) return;
    try {
      await db.transaction("rw", db.questions, db.reviews, async () => {
        await db.reviews.where("questionId").equals(question.id!).delete();
        await db.questions.delete(question.id!);
      });
      if (selectedQuestion?.id === question.id) setSelectedQuestion(undefined);
      await refreshData();
      setStatusMessage("오답 기록을 삭제했습니다.");
    } catch { setPageError("삭제하지 못했습니다. 다시 시도해 주세요."); }
  }
  async function handleReviewResult(question: StudyQuestion, result: ReviewResult) {
    if (question.id === undefined) return;
    setPageError("");
    const now = new Date();
    const dueDays: Record<ReviewResult, number> = { again: 1, hard: 3, good: 7, easy: 14 };
    const scheduledReview = reviews
      .filter((review) => review.questionId === question.id && review.state === "scheduled")
      .sort((first, second) => first.dueAt.localeCompare(second.dueAt))[0];

    try {
      await db.transaction("rw", db.reviews, async () => {
        if (scheduledReview?.id !== undefined) {
          await db.reviews.update(scheduledReview.id, {
            state: "completed",
            result,
            completedAt: now.toISOString(),
          });
        }

        const nextDue = new Date(now);
        nextDue.setDate(nextDue.getDate() + dueDays[result]);
        nextDue.setHours(9, 0, 0, 0);
        await db.reviews.add({
          questionId: question.id!,
          dueAt: nextDue.toISOString(),
          state: "scheduled",
        });
      });
      await refreshData();
      setStatusMessage(`복습 결과를 저장했습니다. 다음 복습은 ${dueDays[result]}일 뒤입니다.`);
    } catch {
      setPageError("복습 결과를 저장하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  function startNewQuestion() {
    setSelectedQuestion(undefined);
    setStatusMessage("");
    setFormVersion((version) => version + 1);
  }
  function navigate(next: PageId) {
    setPage(next);
    setMobileNavOpen(false);
    setStatusMessage("");
    setPageError("");
  }

  const groups = ["학습", "관리"] as const;
  return (
    <div className="app-shell">
      <aside className={`sidebar${mobileNavOpen ? " sidebar--open" : ""}`}>
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate("home"); }}>
          <span className="brand__mark"><BookOpen size={19} /></span><span><strong>STUDIO</strong><small>PERSONAL STUDY</small></span>
        </a>
        <div className="sidebar__label">WORKSPACE</div>
        {groups.map((group) => <nav className="nav-group" aria-label={`${group} 메뉴`} key={group}>
          <span className="nav-group__title">{group}</span>
          {navigation.filter((item) => item.group === group).map(({ id, label, icon: Icon }) =>
            <button key={id} className={`nav-item${page === id ? " nav-item--active" : ""}`} type="button" onClick={() => navigate(id)} aria-current={page === id ? "page" : undefined}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>{page === id && <ChevronRight className="nav-item__chevron" size={15} />}
            </button>,
          )}
        </nav>)}
        <div className="sidebar__bottom"><div className="local-badge"><span className="local-badge__icon"><Database size={15} /></span><span><strong>기기 내 저장</strong><small>학습 데이터는 로컬에 보관돼요</small></span><Check size={14} /></div></div>
      </aside>
      {mobileNavOpen && <button className="nav-scrim" aria-label="메뉴 닫기" onClick={() => setMobileNavOpen(false)} />}
      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" type="button" aria-label="메뉴 열기" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>STUDIO</span><ChevronRight size={14} /><strong>{navigation.find((item) => item.id === page)?.label}</strong></div>
          <div className="topbar__right"><span className="today-label">{dateLabel(new Date())}</span><span className="online-indicator"><i /> 로컬 저장</span></div>
        </header>
        <main className="workspace">
          <section className="page-intro">
            <div className="page-intro__copy"><p className="eyebrow">{copy.eyebrow}</p><h1>{copy.title.split("\n").map((line, index) => <span key={line}>{index === 1 ? <em>{line}</em> : line}{index === 0 && <br />}</span>)}</h1><p className="page-intro__sub">{copy.subtitle}</p></div>
            {page === "home" && <div className="date-card"><span className="date-card__icon"><CalendarDays size={18} /></span><span><small>TODAY</small><strong>{dateLabel(new Date())}</strong></span></div>}
          </section>
          {(statusMessage || pageError) && <p className={`page-message${pageError ? " page-message--error" : ""}`} role={pageError ? "alert" : "status"}>{pageError || statusMessage}</p>}
          {page === "home" ? <Dashboard questions={questions} reviews={reviews} dueReviews={dueReviews} subjects={subjectRows} loading={isLoading} onNavigate={navigate} /> : page === "mistakes" ? (
            <section className="mistakes-layout">
              <div className="panel question-browser"><div className="section-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h2>오답 모음</h2></div><span className="count-label">{questions.length}개 기록</span></div>
                <label className="search-box"><Search size={17} /><span className="visually-hidden">오답 검색</span><input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="과목, 단원, 문제 검색" /></label>
                <div className="question-list" aria-live="polite">{isLoading ? <div className="empty-state">기록을 불러오는 중입니다.</div> : filteredQuestions.length === 0 ? <div className="empty-state"><BookOpen size={22} /><strong>{searchTerm ? "검색 결과가 없습니다." : "아직 저장한 오답이 없습니다."}</strong><span>{searchTerm ? "다른 단어로 찾아보세요." : "오른쪽에서 첫 오답을 기록해 보세요."}</span></div> : filteredQuestions.map((question, index) => <article className={`question-row${selectedQuestion?.id === question.id ? " question-row--selected" : ""}`} key={question.id}><button className="question-row__select" type="button" onClick={() => setSelectedQuestion(question)}><span className="question-row__number">{String(index + 1).padStart(2, "0")}</span><span className="question-row__content"><span className="question-row__meta">{question.subject}{question.unit ? ` / ${question.unit}` : ""}</span><span className="question-row__title">{question.question || "제목 없는 문제"}</span><span className="question-row__date">수정 {shortDate(question.updatedAt)}</span></span></button><button className="icon-button" type="button" onClick={() => void handleDelete(question)} aria-label="오답 기록 삭제"><X size={15} /></button></article>)}</div>
                <button className="button button--outline new-question-button" type="button" onClick={startNewQuestion}><FilePlus2 size={17} /> 새 오답 기록</button>
              </div>
              <section className="panel editor-panel" aria-label="문제 입력">
                <QuestionForm key={`${selectedQuestion?.id ?? "new"}-${formVersion}`} initialQuestion={selectedQuestion} onSubmit={handleSave} onCancel={selectedQuestion ? startNewQuestion : undefined} />
                {selectedQuestion?.id !== undefined && (
                  <ReviewPanel question={selectedQuestion} reviews={reviews} onReviewResult={handleReviewResult} />
                )}
              </section>
            </section>
          ) : <FeaturePage page={page} questions={questions} reviews={reviews} />}
        </main>
        <footer className="page-footer"><span>STUDIO · PERSONAL STUDY MANAGER</span><span>학습 기록은 기본적으로 이 기기에 저장됩니다.</span></footer>
      </div>
    </div>
  );
}

function ReviewPanel({ question, reviews, onReviewResult }: { question: StudyQuestion; reviews: ReviewSession[]; onReviewResult: (question: StudyQuestion, result: ReviewResult) => Promise<void> }) {
  const questionReviews = reviews
    .filter((review) => review.questionId === question.id)
    .sort((first, second) => second.dueAt.localeCompare(first.dueAt));
  const scheduled = questionReviews.find((review) => review.state === "scheduled");
  const latest = questionReviews.find((review) => review.state === "completed");
  const resultLabels: Record<ReviewResult, string> = {
    again: "다시 틀림",
    hard: "어려웠음",
    good: "잘 풀림",
    easy: "완벽히 기억",
  };

  return (
    <section className="review-panel-manager" aria-label="복습 일정">
      <div className="review-panel-manager__heading">
        <div>
          <p className="eyebrow">SPACED REVIEW</p>
          <h3>복습 일정</h3>
        </div>
        {scheduled && <span className="status-pill">{shortDate(scheduled.dueAt)} 예정</span>}
      </div>
      {scheduled ? (
        <>
          <p className="review-panel-manager__copy">복습한 정도를 기록하면 다음 복습 간격을 조정합니다.</p>
          <div className="review-result-grid">
            {(Object.keys(resultLabels) as ReviewResult[]).map((result) => (
              <button className="review-result-button" type="button" key={result} onClick={() => void onReviewResult(question, result)}>
                <strong>{resultLabels[result]}</strong>
                <span>{{ again: "1일 뒤", hard: "3일 뒤", good: "7일 뒤", easy: "14일 뒤" }[result]}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="review-panel-manager__copy">예정된 복습이 없습니다. 오답을 저장하면 1일 뒤 복습 일정이 만들어집니다.</p>
      )}
      {latest?.result && <p className="review-latest">최근 복습 결과: <strong>{resultLabels[latest.result]}</strong></p>}
    </section>
  );
}

function Dashboard({ questions, reviews, dueReviews, subjects, loading, onNavigate }: { questions: StudyQuestion[]; reviews: ReviewSession[]; dueReviews: ReviewSession[]; subjects: [string, number][]; loading: boolean; onNavigate: (page: PageId) => void }) {
  const dueQuestionMap = new Map(questions.map((question) => [question.id, question]));
  return <div className="dashboard">
    <section className="metric-grid" aria-label="오늘의 학습 요약">
      <article className="metric-card metric-card--primary"><div className="metric-card__top"><span className="metric-card__icon"><Clock3 size={18} /></span><span className="status-pill status-pill--muted">기록 대기</span></div><p>오늘 공부한 시간</p><strong>— <small>분</small></strong><span className="metric-card__note">학습 시간 기록 기능은 준비 중이에요.</span></article>
      <article className="metric-card"><div className="metric-card__top"><span className="metric-card__icon metric-card__icon--sand"><BookOpen size={18} /></span><span className="status-pill">기기 저장</span></div><p>등록한 오답</p><strong>{loading ? "—" : questions.length}<small> 개</small></strong><span className="metric-card__note">내 학습 기록 기준</span></article>
      <article className="metric-card"><div className="metric-card__top"><span className="metric-card__icon metric-card__icon--blue"><Target size={18} /></span><span className="status-pill status-pill--muted">복습 기록 기준</span></div><p>오늘 복습할 문제</p><strong>{loading ? "—" : dueReviews.length}<small> 개</small></strong><span className="metric-card__note">예정일이 오늘이거나 지난 복습</span></article>
      <article className="metric-card"><div className="metric-card__top"><span className="metric-card__icon metric-card__icon--lavender"><Gauge size={18} /></span><span className="status-pill status-pill--muted">기록 대기</span></div><p>집중 상태</p><strong className="metric-card__text">기록이 없어요</strong><span className="metric-card__note">집중력 기록 기능은 준비 중이에요.</span></article>
    </section>
    <section className="dashboard-grid dashboard-grid--main">
      <article className="panel today-panel"><div className="panel-heading"><div><p className="eyebrow">TODAY’S PLAN</p><h2>오늘의 공부 계획</h2></div><span className="status-pill status-pill--muted">계획 기능 준비 중</span></div><div className="plan-empty"><span className="empty-icon"><CalendarDays size={20} /></span><div><strong>오늘의 계획을 준비하고 있어요</strong><p>공부 계획 기능이 구현되면 과목별 할 일과 진행 상황을 여기서 관리할 수 있어요.</p></div></div><div className="progress-line"><span /><small>실제 계획 데이터 없음</small></div></article>
      <article className="panel subject-panel"><div className="panel-heading"><div><p className="eyebrow">SUBJECT OVERVIEW</p><h2>과목별 학습 현황</h2></div><span className="count-label">오답 기록 기준</span></div>{subjects.length ? <div className="subject-list">{subjects.map(([subject, count], index) => <div className="subject-row" key={subject}><span className={`subject-dot subject-dot--${index % 4}`} /><span className="subject-row__name">{subject}</span><div className="subject-row__bar"><i style={{ width: `${Math.max(12, count / Math.max(...subjects.map((row) => row[1])) * 100)}%` }} /></div><strong>{count}</strong><small>오답</small></div>)}</div> : <div className="subtle-empty"><BookOpen size={19} /><span>{loading ? "학습 데이터를 불러오는 중입니다." : "과목 기록이 아직 없습니다."}</span></div>}<button className="text-link" type="button" onClick={() => onNavigate("mistakes")}>오답노트 열기 <ArrowRight size={15} /></button></article>
    </section>
    <section className="dashboard-grid dashboard-grid--lower">
      <article className="panel review-panel"><div className="panel-heading"><div><p className="eyebrow">SPACED REVIEW</p><h2>오늘 복습할 오답</h2></div><button className="text-link" type="button" onClick={() => onNavigate("mistakes")}>전체 보기 <ArrowRight size={14} /></button></div>{dueReviews.length ? <div className="review-list">{dueReviews.slice(0, 4).map((review) => { const question = dueQuestionMap.get(review.questionId); return <button className="review-item" type="button" key={review.id} onClick={() => onNavigate("mistakes")}><span className="review-item__mark"><BookOpen size={16} /></span><span className="review-item__copy"><strong>{question?.question || "연결된 오답 기록"}</strong><small>{question ? `${question.subject}${question.unit ? ` · ${question.unit}` : ""}` : "문제 정보를 찾을 수 없습니다"}</small></span><ChevronRight size={16} /></button>; })}</div> : <div className="subtle-empty"><Check size={19} /><span>{loading ? "복습 일정을 확인 중입니다." : reviews.length ? "오늘 예정된 복습이 없습니다." : "등록된 복습 일정이 없습니다."}</span></div>}</article>
      <article className="panel insight-panel"><div className="panel-heading"><div><p className="eyebrow">STUDY INSIGHT</p><h2>학습 코치의 한마디</h2></div><span className="insight-spark"><Sparkles size={17} /></span></div><div className="insight-content"><div className="insight-label"><CircleHelp size={15} /> AI 코칭은 아직 연결되지 않았어요</div><p>학습 기록이 쌓이고 코칭 기능이 연결되면, 나의 공부 습관을 바탕으로 한 맞춤 제안을 볼 수 있어요.</p><button className="text-link" type="button" onClick={() => onNavigate("coach")}>코치 기능 살펴보기 <ArrowRight size={14} /></button></div></article>
    </section>
    <section className="panel upcoming-panel"><div className="panel-heading"><div><p className="eyebrow">UPCOMING</p><h2>다가오는 일정</h2></div><button className="text-link" type="button" onClick={() => onNavigate("plan")}>계획 및 일정 <ArrowRight size={14} /></button></div><div className="upcoming-empty"><span className="upcoming-empty__icon"><CalendarDays size={18} /></span><span>{"계획 및 Google Calendar 연동이 준비되면 일정이 이곳에 표시됩니다."}</span><span className="status-pill status-pill--muted">일정 연결 안 됨</span></div></section>
  </div>;
}

function FeaturePage({ page, questions, reviews }: { page: PageId; questions: StudyQuestion[]; reviews: ReviewSession[] }) {
  const featureInfo: Record<Exclude<PageId, "home" | "mistakes">, { icon: typeof Sparkles; title: string; detail: string; bullets: string[] }> = {
    coach: { icon: BrainCircuit, title: "학습 코칭은 다음 개발 단계에서 연결됩니다", detail: "현재 Gemini 연동과 학습 습관 기록이 없어 AI 분석을 제공하지 않습니다.", bullets: ["학습 시간과 집중 기록을 바탕으로 공부 습관 분석", "오답 원인과 복습 기록을 활용한 개선 제안", "AI가 추론한 내용과 사용자가 확인한 내용 구분"] },
    plan: { icon: CalendarDays, title: "계획 및 일정 관리 화면을 준비하고 있습니다", detail: "현재 계획·할 일·시험 일정 저장 기능은 구현되지 않았습니다.", bullets: ["목표와 과목별 공부 계획", "오늘 할 일과 진행 상황", "시험 일정 및 향후 캘린더 연동"] },
    focus: { icon: Target, title: "집중 기록 기능을 준비하고 있습니다", detail: "현재 집중 시간이나 휴식 기록은 저장되지 않습니다.", bullets: ["집중 세션과 휴식 기록", "공부 중 떠오른 생각 메모", "나에게 맞는 집중 리듬 확인"] },
    stats: { icon: Activity, title: "학습 데이터가 쌓이면 통계를 보여드릴게요", detail: "현재 저장된 오답 {questions}개와 복습 일정 {reviews}개만 확인할 수 있습니다. 공부 시간과 성취 통계는 아직 수집하지 않습니다.".replace("{questions}", String(questions.length)).replace("{reviews}", String(reviews.length)), bullets: ["일별·주별 공부 시간", "과목별 복습과 오답 흐름", "취약 개념 및 장기 변화"] },
    agent: { icon: Bot, title: "AI 에이전트 및 외부 서비스 연결은 준비 중입니다", detail: "Gemini와 Google 서비스 권한을 연결하지 않았으며, 이 화면에서 명령을 실행하지 않습니다.", bullets: ["학습 데이터 기반 계획 제안", "사용자 승인 후 도구 실행", "Calendar·Tasks·Gmail 연결 상태 관리"] },
    settings: { icon: Database, title: "학습 데이터는 현재 이 브라우저에 저장됩니다", detail: "IndexedDB에 저장된 오답 {questions}개와 복습 일정 {reviews}개를 사용하고 있습니다.".replace("{questions}", String(questions.length)).replace("{reviews}", String(reviews.length)), bullets: ["데이터는 브라우저와 기기 사이에 자동 동기화되지 않습니다.", "JSON 백업/복원 인터페이스는 아직 제공되지 않습니다.", "README의 1차 MVP에 맞춰 백업 기능을 다음으로 구현해야 합니다."] },
  };
  if (page === "home" || page === "mistakes") return null;
  const info = featureInfo[page];
  const Icon = info.icon;
  return <section className="feature-page"><article className="panel feature-card"><span className="feature-card__icon"><Icon size={22} /></span><div className="feature-card__copy"><span className="status-pill status-pill--muted">기능 준비 중</span><h2>{info.title}</h2><p>{info.detail}</p><ul>{info.bullets.map((bullet) => <li key={bullet}><span><Check size={13} /></span>{bullet}</li>)}</ul></div></article><div className="feature-note"><Command size={15} /><span>현재 제공되는 실제 기능은 오답 기록 저장·검색·수정과 IndexedDB 저장입니다.</span></div></section>;
}
