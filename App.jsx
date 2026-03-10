import { useState, useRef, useEffect, useCallback } from "react";

// ── Fonts ───────────────────────────────────────────────────────────────────
const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap";
document.head.appendChild(fontLink);

const ACCENT = "#E8FF47";
const BG = "#0D0D0D";
const CARD = "#141414";
const BORDER = "#2A2A2A";

const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${BG}; color: #F0F0F0; font-family: 'DM Sans', sans-serif; }
  ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #1a1a1a; }
  ::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
  @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
  @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:.4; } }
  @keyframes popIn { 0% { transform:scale(0.85); opacity:0; } 100% { transform:scale(1); opacity:1; } }
  .fade-up { animation: fadeUp 0.35s ease forwards; }
  .pop-in { animation: popIn 0.3s ease forwards; }
  .typing-dot { display:inline-block; width:6px; height:6px; border-radius:50%; background:#888; animation: pulse 1.2s infinite; }
  .typing-dot:nth-child(2){animation-delay:.2s;} .typing-dot:nth-child(3){animation-delay:.4s;}
  input:focus, textarea:focus { outline: none; }
  button { cursor: pointer; font-family: 'DM Sans', sans-serif; }
`;
const styleEl = document.createElement("style");
styleEl.textContent = css;
document.head.appendChild(styleEl);

// ── API Key ─────────────────────────────────────────────────────────────────
// Your Anthropic API key is read from the environment variable set in Vercel.
// Never paste your key directly here.
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || "";

// ── Storage: uses localStorage for real browser persistence ─────────────────
const store = {
  get(key) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
  },
  set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  },
};

// ── Static plan data ────────────────────────────────────────────────────────
const PLAN_WORKOUTS = [
  { day: "Monday", name: "Push — Chest & Shoulders", exercises: [
    { name: "Barbell Bench Press", sets: 4, reps: "6-8", muscle: "Chest" },
    { name: "Incline DB Press", sets: 3, reps: "8-10", muscle: "Upper Chest" },
    { name: "OHP", sets: 4, reps: "6-8", muscle: "Shoulders" },
    { name: "Lateral Raises", sets: 4, reps: "12-15", muscle: "Side Delts" },
    { name: "Tricep Pushdowns", sets: 3, reps: "10-12", muscle: "Triceps" },
  ]},
  { day: "Wednesday", name: "Pull — Back & Biceps", exercises: [
    { name: "Weighted Pull-ups", sets: 4, reps: "6-8", muscle: "Lats" },
    { name: "Barbell Row", sets: 4, reps: "6-8", muscle: "Back" },
    { name: "Cable Row", sets: 3, reps: "10-12", muscle: "Mid Back" },
    { name: "Face Pulls", sets: 3, reps: "15-20", muscle: "Rear Delts" },
    { name: "Barbell Curls", sets: 3, reps: "8-10", muscle: "Biceps" },
  ]},
  { day: "Friday", name: "Legs — Quads & Hamstrings", exercises: [
    { name: "Barbell Squat", sets: 4, reps: "6-8", muscle: "Quads" },
    { name: "Romanian Deadlift", sets: 4, reps: "8-10", muscle: "Hamstrings" },
    { name: "Leg Press", sets: 3, reps: "10-12", muscle: "Quads" },
    { name: "Leg Curl", sets: 3, reps: "10-12", muscle: "Hamstrings" },
    { name: "Calf Raises", sets: 4, reps: "15-20", muscle: "Calves" },
  ]},
];

// ── Helpers ─────────────────────────────────────────────────────────────────
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

const MacroBar = ({ label, val, max, color }) => (
  <div style={{ marginBottom: 8 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#888", marginBottom: 4 }}>
      <span>{label}</span><span style={{ color: "#ccc" }}>{val}g</span>
    </div>
    <div style={{ height: 4, background: "#222", borderRadius: 2 }}>
      <div style={{ height: "100%", width: `${Math.min(100, (val / max) * 100)}%`, background: color, borderRadius: 2, transition: "width 0.6s ease" }} />
    </div>
  </div>
);

const MiniChart = ({ data, dataKey, color }) => {
  const vals = data.map(d => d[dataKey]).filter(v => v != null);
  if (vals.length < 2) return <div style={{ fontSize: 11, color: "#444", padding: "20px 0" }}>Not enough data yet — keep logging!</div>;
  const minV = Math.min(...vals) - 2;
  const maxV = Math.max(...vals) + 2;
  const W = 280, H = 60;
  const pts = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * W;
    const y = H - ((v - minV) / (maxV - minV)) * H;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {vals.map((v, i) => {
        const x = (i / (vals.length - 1)) * W;
        const y = H - ((v - minV) / (maxV - minV)) * H;
        return <circle key={i} cx={x} cy={y} r="3" fill={color} />;
      })}
    </svg>
  );
};

const Tag = ({ children, color = ACCENT }) => (
  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1, color, background: color + "18", padding: "2px 7px", borderRadius: 4 }}>{children}</span>
);

// ── No API Key screen ───────────────────────────────────────────────────────
const NoKeyScreen = () => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: BG, padding: 24 }}>
    <div style={{ maxWidth: 400, textAlign: "center" }}>
      <div style={{ fontFamily: "'Bebas Neue'", fontSize: 32, letterSpacing: 3, color: ACCENT, marginBottom: 16 }}>IRON COACH</div>
      <div style={{ background: CARD, border: `1px solid #ff444433`, borderRadius: 12, padding: 24 }}>
        <div style={{ fontSize: 24, marginBottom: 12 }}>🔑</div>
        <div style={{ fontSize: 14, color: "#ccc", marginBottom: 8 }}>API key not configured</div>
        <div style={{ fontSize: 12, color: "#666", lineHeight: 1.7 }}>
          Add your Anthropic API key as <span style={{ fontFamily: "'DM Mono'", color: ACCENT, fontSize: 11 }}>VITE_ANTHROPIC_API_KEY</span> in your Vercel environment variables, then redeploy.
        </div>
      </div>
    </div>
  </div>
);

// ── Training Screen ─────────────────────────────────────────────────────────
const TrainingScreen = ({ logs }) => {
  const [active, setActive] = useState(0);
  const w = PLAN_WORKOUTS[active];
  const today = todayStr();
  const todayLog = logs.find(l => l.date === today && l.type === "workout");

  return (
    <div className="fade-up">
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {PLAN_WORKOUTS.map((pw, i) => (
          <button key={i} onClick={() => setActive(i)} style={{
            padding: "6px 14px", borderRadius: 6, border: `1px solid ${i === active ? ACCENT : BORDER}`,
            background: i === active ? ACCENT : "transparent", color: i === active ? "#000" : "#888",
            fontSize: 12, fontWeight: 600, transition: "all 0.2s",
          }}>{pw.day}</button>
        ))}
      </div>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "'Bebas Neue'", fontSize: 26, letterSpacing: 2, color: ACCENT }}>{w.name}</div>
        <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>{w.exercises.length} exercises · Hypertrophy focus</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
        {w.exercises.map((ex, i) => (
          <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{ex.name}</div>
              <div style={{ fontSize: 11, color: "#555", marginTop: 2 }}>{ex.muscle}</div>
            </div>
            <div style={{ fontFamily: "'DM Mono'", fontSize: 13, color: ACCENT }}>{ex.sets} × {ex.reps}</div>
          </div>
        ))}
      </div>

      {todayLog && (
        <div className="pop-in" style={{ background: "#0A1800", border: `1px solid #2A4A00`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <Tag>TODAY'S SESSION LOGGED</Tag>
            <span style={{ fontSize: 11, color: "#555" }}>{todayLog.time || ""}</span>
          </div>
          <div style={{ fontSize: 13, color: "#bbb", lineHeight: 1.6 }}>{todayLog.summary}</div>
          {todayLog.exercises?.map((ex, i) => (
            <div key={i} style={{ fontSize: 12, color: "#666", marginTop: 4 }}>• {ex}</div>
          ))}
        </div>
      )}

      {logs.filter(l => l.type === "workout" && l.date !== today).slice(-3).reverse().map((l, i) => (
        <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "10px 14px", marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{l.workoutName || "Workout"}</span>
            <span style={{ fontSize: 11, color: "#555" }}>{fmtDate(l.date)}</span>
          </div>
          <div style={{ fontSize: 12, color: "#666" }}>{l.summary}</div>
        </div>
      ))}

      <div style={{ padding: "12px 14px", background: "#0F1A00", border: `1px solid #2A3A00`, borderRadius: 10 }}>
        <div style={{ fontSize: 11, color: ACCENT, fontWeight: 600, marginBottom: 6 }}>💡 LOG VIA AI COACH</div>
        <div style={{ fontSize: 12, color: "#777", lineHeight: 1.6 }}>Tell the AI Coach what you trained — e.g. "Just did push day: bench 100kg 4×6, OHP 70kg 4×8" — and it logs it here instantly.</div>
      </div>
    </div>
  );
};

// ── Nutrition Screen ────────────────────────────────────────────────────────
const NutritionScreen = ({ logs }) => {
  const today = todayStr();
  const todayMeals = logs.filter(l => l.type === "meal" && l.date === today);
  const recentMeals = logs.filter(l => l.type === "meal" && l.date !== today).slice(-6).reverse();

  const totals = todayMeals.reduce((acc, m) => ({
    p: acc.p + (m.macros?.p || 0),
    c: acc.c + (m.macros?.c || 0),
    f: acc.f + (m.macros?.f || 0),
    cal: acc.cal + (m.macros?.cal || 0),
  }), { p: 0, c: 0, f: 0, cal: 0 });

  return (
    <div className="fade-up">
      <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: "'Bebas Neue'", fontSize: 30, color: ACCENT, lineHeight: 1 }}>{totals.cal || "—"}</div>
            <div style={{ fontSize: 11, color: "#555" }}>kcal logged today</div>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            {[["P", totals.p, "#4ade80"], ["C", totals.c, "#60a5fa"], ["F", totals.f, "#f97316"]].map(([l, v, c]) => (
              <div key={l} style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "'DM Mono'", fontSize: 15, color: c }}>{v || 0}g</div>
                <div style={{ fontSize: 10, color: "#555" }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
        <MacroBar label="Protein" val={totals.p} max={210} color="#4ade80" />
        <MacroBar label="Carbs" val={totals.c} max={300} color="#60a5fa" />
        <MacroBar label="Fats" val={totals.f} max={90} color="#f97316" />
      </div>

      {todayMeals.length === 0 ? (
        <div style={{ background: "#0a0a0a", border: `1px dashed ${BORDER}`, borderRadius: 10, padding: 20, textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontSize: 13, color: "#444" }}>No meals logged today</div>
          <div style={{ fontSize: 11, color: "#333", marginTop: 4 }}>Tell the AI Coach what you've eaten</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#555", fontWeight: 600, letterSpacing: 1 }}>TODAY</div>
          {todayMeals.map((meal, i) => (
            <div key={i} className="pop-in" style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{meal.mealName || "Meal"}</span>
                {meal.macros?.cal && <span style={{ fontFamily: "'DM Mono'", fontSize: 12, color: ACCENT }}>{meal.macros.cal} kcal</span>}
              </div>
              <div style={{ fontSize: 12, color: "#666", lineHeight: 1.5 }}>{meal.description}</div>
              {meal.macros && (
                <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                  {[["P", meal.macros.p, "#4ade80"], ["C", meal.macros.c, "#60a5fa"], ["F", meal.macros.f, "#f97316"]].map(([l, v, c]) => (
                    v ? <span key={l} style={{ fontSize: 11, color: c }}>{l}: {v}g</span> : null
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {recentMeals.length > 0 && (
        <>
          <div style={{ fontSize: 11, color: "#555", fontWeight: 600, letterSpacing: 1, marginBottom: 8 }}>RECENT</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recentMeals.map((meal, i) => (
              <div key={i} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{meal.mealName || "Meal"}</span>
                  <span style={{ fontSize: 11, color: "#444" }}>{fmtDate(meal.date)}</span>
                </div>
                <div style={{ fontSize: 12, color: "#555", marginTop: 3 }}>{meal.description}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ marginTop: 14, padding: "12px 14px", background: "#0F1A00", border: `1px solid #2A3A00`, borderRadius: 10 }}>
        <div style={{ fontSize: 11, color: ACCENT, fontWeight: 600, marginBottom: 6 }}>💡 LOG VIA AI COACH</div>
        <div style={{ fontSize: 12, color: "#777", lineHeight: 1.6 }}>Tell the AI Coach what you ate — e.g. "Had 4 eggs, oats and a banana for breakfast" — and it'll estimate macros and log it here.</div>
      </div>
    </div>
  );
};

// ── Progress Screen ─────────────────────────────────────────────────────────
const ProgressScreen = ({ logs }) => {
  const workoutLogs = logs.filter(l => l.type === "workout" && l.lifts);
  const liftKeys = ["bench", "squat", "deadlift", "ohp"];
  const liftLabels = { bench: "Bench Press", squat: "Back Squat", deadlift: "Deadlift", ohp: "OHP" };
  const liftColors = { bench: "#60a5fa", squat: "#a78bfa", deadlift: "#f97316", ohp: "#4ade80" };
  const chartData = workoutLogs.slice(-8).map(l => ({ label: fmtDate(l.date), ...l.lifts }));
  const weightLogs = logs.filter(l => l.type === "weight" && l.weight);
  const weightData = weightLogs.slice(-8).map(l => ({ label: fmtDate(l.date), weight: l.weight }));
  const latestLifts = workoutLogs.length ? workoutLogs[workoutLogs.length - 1].lifts : null;
  const firstLifts = workoutLogs.length ? workoutLogs[0].lifts : null;

  if (workoutLogs.length === 0 && weightLogs.length === 0) {
    return (
      <div className="fade-up">
        <div style={{ background: "#0a0a0a", border: `1px dashed ${BORDER}`, borderRadius: 12, padding: 32, textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
          <div style={{ fontSize: 14, color: "#555", marginBottom: 10 }}>No progress data yet</div>
          <div style={{ fontSize: 12, color: "#333", lineHeight: 1.8 }}>
            Start logging in the AI Coach tab:<br />
            <span style={{ color: "#555" }}>"Bench 102.5kg 4×6, Squat 130kg 4×5"</span><br />
            <span style={{ color: "#555" }}>"My weight today is 83.5kg"</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-up">
      {latestLifts && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>
          {liftKeys.filter(k => latestLifts[k]).map(k => (
            <div key={k} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 12 }}>
              <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>{liftLabels[k]}</div>
              <div style={{ fontFamily: "'DM Mono'", fontSize: 19, color: liftColors[k] }}>{latestLifts[k]}<span style={{ fontSize: 11 }}>kg</span></div>
              {firstLifts?.[k] && firstLifts[k] !== latestLifts[k] && (
                <div style={{ fontSize: 11, color: "#3a3", marginTop: 2 }}>+{(latestLifts[k] - firstLifts[k]).toFixed(1)}kg</div>
              )}
            </div>
          ))}
        </div>
      )}
      {weightData.length >= 2 && (
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Bodyweight</div>
            <div style={{ fontFamily: "'DM Mono'", fontSize: 13, color: ACCENT }}>{weightData[weightData.length - 1].weight}kg</div>
          </div>
          <MiniChart data={weightData} dataKey="weight" color={ACCENT} />
        </div>
      )}
      {liftKeys.filter(k => chartData.some(d => d[k])).map(k => (
        <div key={k} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{liftLabels[k]}</div>
            {latestLifts?.[k] && <div style={{ fontFamily: "'DM Mono'", fontSize: 13, color: liftColors[k] }}>{latestLifts[k]}kg</div>}
          </div>
          <MiniChart data={chartData} dataKey={k} color={liftColors[k]} />
        </div>
      ))}
    </div>
  );
};

// ── AI Coach Screen ─────────────────────────────────────────────────────────
const CoachScreen = ({ logs, onLog }) => {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! I'm your Iron Coach. Tell me what you trained today or what you've eaten — I'll log it automatically and give you feedback. You can also ask me anything about training or nutrition. 💪" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const SYSTEM = `You are an elite strength & hypertrophy coach AI. The user's goal is building muscle and strength on a PPL split (Push/Pull/Legs, 3 days/week). Their diet targets ~2300 kcal and ~208g protein daily.

When the user tells you about a workout or meal, you MUST:
1. Respond naturally as a coach with brief feedback/encouragement (2-4 sentences)
2. At the END of your response, output a JSON log block in EXACTLY this format:

For workouts:
<LOG>{"type":"workout","workoutName":"Push Day","summary":"Brief 1-line summary","exercises":["Bench 100kg 4x6","OHP 70kg 4x8"],"lifts":{"bench":100,"squat":null,"deadlift":null,"ohp":70}}</LOG>

For meals:
<LOG>{"type":"meal","mealName":"Breakfast","description":"4 eggs, oats, banana","macros":{"p":38,"c":65,"f":14,"cal":538}}</LOG>

For bodyweight mentions:
<LOG>{"type":"weight","weight":83.5}</LOG>

Rules:
- lifts object must always have keys bench, squat, deadlift, ohp — use null for any not mentioned
- Estimate macros from foods described; be reasonable
- If user is only asking a question (not logging anything), do NOT include a <LOG> block
- Keep coaching responses under 150 words
- Be encouraging but direct`;

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim() };
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": API_KEY,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM,
          messages: newHistory.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const raw = data.content?.find(b => b.type === "text")?.text || "Sorry, something went wrong.";
      const logMatch = raw.match(/<LOG>([\s\S]*?)<\/LOG>/);
      const displayText = raw.replace(/<LOG>[\s\S]*?<\/LOG>/g, "").trim();
      if (logMatch) {
        try {
          const logData = JSON.parse(logMatch[1]);
          logData.date = todayStr();
          logData.time = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
          onLog(logData);
        } catch (e) { console.warn("Log parse error", e); }
      }
      setMessages(prev => [...prev, { role: "assistant", content: displayText, logged: !!logMatch }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Connection error. Please try again." }]);
    }
    setLoading(false);
  };

  const suggestions = [
    "Bench 105kg 4×6, OHP 72.5kg 4×8",
    "Had chicken rice and broccoli for lunch",
    "My weight today is 83.8kg",
    "How do I break a bench plateau?",
  ];

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 12 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.role === "assistant" && (
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: ACCENT, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, marginRight: 8, flexShrink: 0, marginTop: 2 }}>⚡</div>
            )}
            <div style={{ maxWidth: "80%" }}>
              <div style={{
                padding: "10px 14px",
                borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                background: m.role === "user" ? ACCENT : CARD,
                color: m.role === "user" ? "#000" : "#ddd",
                fontSize: 13, lineHeight: 1.65,
                border: m.role === "assistant" ? `1px solid ${BORDER}` : "none",
              }}>{m.content}</div>
              {m.logged && (
                <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 5 }}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={ACCENT} strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                  <span style={{ fontSize: 10, color: ACCENT }}>Logged to your tracker</span>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: ACCENT, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>⚡</div>
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: "14px 14px 14px 4px", padding: "10px 14px", display: "flex", gap: 4, alignItems: "center" }}>
              <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      {messages.length <= 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingBottom: 10 }}>
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => setInput(s)} style={{
              fontSize: 11, padding: "5px 10px", borderRadius: 16,
              border: `1px solid ${BORDER}`, background: "transparent", color: "#666", transition: "all 0.15s",
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = ACCENT; e.currentTarget.style.color = ACCENT; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = "#666"; }}
            >{s}</button>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, paddingTop: 10, borderTop: `1px solid ${BORDER}` }}>
        <input
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && !e.shiftKey && send()}
          placeholder="Log a workout, meal, or ask anything…"
          style={{
            flex: 1, background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
            padding: "10px 14px", color: "#f0f0f0", fontSize: 13, transition: "border-color 0.2s",
          }}
          onFocus={e => e.target.style.borderColor = ACCENT}
          onBlur={e => e.target.style.borderColor = BORDER}
        />
        <button onClick={send} disabled={loading || !input.trim()} style={{
          width: 40, height: 40, borderRadius: 10,
          background: input.trim() ? ACCENT : "#1a1a1a",
          border: "none", display: "flex", alignItems: "center", justifyContent: "center",
          transition: "background 0.2s", flexShrink: 0,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={input.trim() ? "#000" : "#444"} strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </button>
      </div>
    </div>
  );
};

// ── Nav ─────────────────────────────────────────────────────────────────────
const NAV = ["Training", "Nutrition", "Progress", "AI Coach"];
const ICONS = {
  Training: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6.5 6.5h11M6.5 17.5h11M4 12h16"/><circle cx="4" cy="6.5" r="2"/><circle cx="20" cy="6.5" r="2"/><circle cx="4" cy="17.5" r="2"/><circle cx="20" cy="17.5" r="2"/></svg>,
  Nutrition: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7z"/><circle cx="12" cy="9" r="2.5"/></svg>,
  Progress: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  "AI Coach": <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
};

// ── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("AI Coach");
  const [logs, setLogs] = useState(() => store.get("ironcoach-logs") || []);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  if (!API_KEY) return <NoKeyScreen />;

  const onLog = useCallback((entry) => {
    setLogs(prev => {
      const next = [...prev, entry];
      store.set("ironcoach-logs", next);
      return next;
    });
  }, []);

  const todayWorkouts = logs.filter(l => l.type === "workout" && l.date === todayStr()).length;
  const todayMeals = logs.filter(l => l.type === "meal" && l.date === todayStr()).length;

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: BG }}>
      <div style={{ padding: "18px 18px 0", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
          <div>
            <div style={{ fontFamily: "'Bebas Neue'", fontSize: 24, letterSpacing: 3, color: ACCENT }}>IRON COACH</div>
            <div style={{ fontSize: 11, color: "#444", marginTop: 1 }}>{today}</div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {todayWorkouts > 0 && (
              <div style={{ background: "#0F1A00", border: `1px solid #2A3A00`, borderRadius: 7, padding: "4px 9px", fontSize: 10, color: ACCENT, fontFamily: "'DM Mono'" }}>
                🏋️ {todayWorkouts} session
              </div>
            )}
            {todayMeals > 0 && (
              <div style={{ background: "#0F1A00", border: `1px solid #2A3A00`, borderRadius: 7, padding: "4px 9px", fontSize: 10, color: ACCENT, fontFamily: "'DM Mono'" }}>
                🍽️ {todayMeals} meals
              </div>
            )}
            {todayWorkouts === 0 && todayMeals === 0 && (
              <div style={{ background: "#1a1a1a", border: `1px solid ${BORDER}`, borderRadius: 7, padding: "4px 9px", fontSize: 10, color: "#444", fontFamily: "'DM Mono'" }}>
                Nothing logged yet
              </div>
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: 4, background: CARD, borderRadius: 10, padding: 4, border: `1px solid ${BORDER}` }}>
          {NAV.map(n => (
            <button key={n} onClick={() => setTab(n)} style={{
              flex: 1, padding: "7px 4px", borderRadius: 7, border: "none",
              background: tab === n ? ACCENT : "transparent",
              color: tab === n ? "#000" : "#555",
              fontSize: 10, fontWeight: 600, display: "flex", flexDirection: "column",
              alignItems: "center", gap: 3, transition: "all 0.2s",
            }}>
              <span style={{ color: tab === n ? "#000" : "#444" }}>{ICONS[n]}</span>
              <span>{n}</span>
            </button>
          ))}
        </div>
      </div>
      <div key={tab} style={{ flex: 1, overflowY: "auto", padding: "18px 18px", display: "flex", flexDirection: "column" }}>
        {tab === "Training" && <TrainingScreen logs={logs} />}
        {tab === "Nutrition" && <NutritionScreen logs={logs} />}
        {tab === "Progress" && <ProgressScreen logs={logs} />}
        {tab === "AI Coach" && <CoachScreen logs={logs} onLog={onLog} />}
      </div>
    </div>
  );
}
