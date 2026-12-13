import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { Flame, Trophy, Zap, Plus, Trash2, Copy, Skull, Award, RotateCcw, Users, X, Shield, Dices, BellRing, Volume2, VolumeX } from "lucide-react";

const ROOM = "PREP60-ROOM";
const PLAYERS = ["dhanush", "pragadee"];
const URL_ = import.meta.env.VITE_SUPABASE_URL?.trim(), KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const cloud = URL_ && KEY_ ? createClient(URL_, KEY_) : null;

const mk = (a) => a.map((label, i) => ({ id: "t" + i, label }));
const HEALTH = [{ id: "skin", label: "Skincare Routine (AM/PM)" }, { id: "fit", label: "Workout / Physical Fitness" }];
const DEFAULTS = {
  dhanush: [...mk(["Problem Solving", "Aptitude", "Networking", "Linux", "OverTheWire Bandit Games", "TryHackMe Challenges", "Cisco Learning"]), ...HEALTH],
  pragadee: [...mk(["Aptitude", "Problem Solving", "OverTheWire Bandit Games", "Linux", "Cisco Learning", "Tech Panda Class"]), ...HEALTH],
};
const BADGES = [[7, "Warm-up"], [15, "Cyber Grind"], [30, "Halfway Beast"], [45, "Unstoppable"], [60, "Placement Ready"]];
const LOSER_DARES = ["Thorthavan next time snacks vaangi tharanum 🍿", "Call la oru Linux command ah comedy ah explain pannanum 🐧", "Innaiku night extra oru aptitude set mudikanum 🧠", "Live call la oru Bandit level mudikanum 🔐"];
const TAUNTS = ["Dei, Cisco module mudichitiya illa Netflix paakura? Streak poga poguthu! 👀", "Naan Bandit Level 14 la pattaya kilappitten, nee innum Level 0 la thaan iruka 😎", "Machan, leaderboard la nee keezha, naan mela. Kaathu thaan kidakka poren 🔥", "Aptitude pannama thoongaadha da, placement la bayangara scene aagidum 💀", "Linux command ellam marandhutiya? Sudo kuduthu kooda un mela nambikkai illa 🐧", "Un streak ku RIP podalaama? Naan ready 🪦", "Enna da tasks ellam pending? Padikkara plan irukka illa vera plan ah? 🤨"];
const wheel = (who) => ["Oru voice note la DNS ah movie villain mari explain pannu 🎬", "Video call la 20 pushups edu, nadaka koodathu 💪", `WhatsApp/Discord bio ah "${who} thaan en cyber guru" nu 24 hrs vei 👑`, "Next 1 hour English la mattum pesanum, Tamil pesina fine 🇬🇧", "TCP handshake ah biryani analogy la explain pannu 🍗", "OSI layers ah gaana song mari voice note la paadu 🎤", "Naalaikku snacks nee thaan vaanganum, no excuses 🍿"];
const ICON = { taunt: "⚡", alarm: "🚨", dare: "🎡", reset: "🔄" };

const dstr = (d) => d.toLocaleDateString("en-CA");
const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return d; };

// ---- retro terminal sounds (WebAudio, no files needed)
let ctx, muted = false;
const beep = (f, d = 0.1, type = "square", delay = 0, v = 0.05) => {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d);
  } catch { /* audio blocked */ }
};
const sfx = {
  tick: () => beep(880, 0.07),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => beep(f, 0.18, "square", i * 0.1)),
  overtake: () => [330, 440, 554, 660].forEach((f, i) => beep(f, 0.14, "sawtooth", i * 0.08)),
  alarm: () => Array.from({ length: 8 }, (_, i) => beep(i % 2 ? 880 : 620, 0.15, "sawtooth", i * 0.18, 0.08)),
};

// Points are derived from saved checkmarks, so both players always compute identical numbers.
// Task pts get a combo multiplier (+10% per streak day, max x1.5). Every 7-day streak earns a shield
// which is spent automatically on the next missed day (it saves the streak; the -25 penalty still applies).
function calc(member, rows, start, today) {
  const n = member.tasks.length, by = Object.fromEntries(rows.map((r) => [r.day, r]));
  let pts = 0, streak = 0, best = 0, shields = 0; const cells = [];
  for (let i = 0; i < 60; i++) {
    const date = dstr(addDays(start, i));
    const done = member.tasks.filter((t) => by[date]?.done?.[t.id]).length, pct = n ? done / n : 0;
    if (date > today) { cells.push({ date, pct: 0, state: "future" }); continue; }
    pts += Math.round(done * 10 * (1 + 0.1 * Math.min(streak, 5)));
    let state = done ? "partial" : date < today ? "miss" : "empty";
    if (n && done === n) { pts += 30; streak++; best = Math.max(best, streak); state = "full"; if (streak % 7 === 0) shields++; }
    else if (date < today) { pts -= 25; if (shields > 0) { shields--; state = "shield"; } else streak = 0; }
    cells.push({ date, pct, state });
  }
  return { pts, streak, best, shields, cells, by, mult: 1 + 0.1 * Math.min(streak, 5) };
}

export default function App() {
  const [identity, setIdentity] = useState(() => { try { const p = localStorage.getItem("prep60-player"); return PLAYERS.includes(p) ? p : ""; } catch { return ""; } });
  const choose = (p) => { setIdentity(p); try { localStorage.setItem("prep60-player", p); } catch { /* ignore */ } };
  let body;
  if (!cloud) body = <Center><p className="text-red-400">Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and restart npm run dev. (Local-only mode has been removed.)</p></Center>;
  else if (!identity) body = (
    <Center>
      <h1 className="text-3xl font-bold text-emerald-400">&gt; PREP60_</h1>
      <p className="text-slate-400 text-sm">Room {ROOM}. Who are you?</p>
      {PLAYERS.map((p) => <button key={p} onClick={() => choose(p)} className="w-full rounded bg-emerald-500 py-2 font-bold capitalize text-slate-900 hover:bg-emerald-400">Continue as {p}</button>)}
    </Center>
  );
  else body = <Room key={identity} identity={identity} onSwitch={() => choose(PLAYERS.find((p) => p !== identity))} />;
  return <div className="min-h-screen bg-[#0f172a] text-slate-100 font-mono">{body}</div>;
}
const Center = ({ children }) => <div className="min-h-screen grid place-items-center p-4"><div className="w-96 max-w-full space-y-4">{children}</div></div>;

function Room({ identity, onSwitch }) {
  const friendId = PLAYERS.find((p) => p !== identity);
  const [room, setRoom] = useState(null);
  const [today, setToday] = useState(dstr(new Date()));
  const [pick, setPick] = useState(null);
  const [link, setLink] = useState("connecting");
  const [pres, setPres] = useState({});
  const [toast, setToast] = useState(null);
  const [shake, setShake] = useState(false);
  const [err, setErr] = useState("");
  const [picker, setPicker] = useState(false);
  const [spin, setSpin] = useState(null);
  const [soundOn, setSoundOn] = useState(true);
  const prevLead = useRef(null);
  const startRef = useRef(null);

  const fail = (e) => { console.error(e); setErr(e?.message || "Sync failed"); };
  const load = useCallback(async () => {
    const res = await Promise.all([
      cloud.from("prep60_rooms").select("start_date").eq("room_code", ROOM).single(),
      cloud.from("prep60_members").select("player_id,name,tasks").eq("room_code", ROOM),
      cloud.from("prep60_days").select("player_id,day,done,notes").eq("room_code", ROOM),
      cloud.from("prep60_taunts").select("id,sender_id,sender_name,recipient_id,message,kind,created_at").eq("room_code", ROOM).order("created_at", { ascending: false }).limit(60),
    ]);
    const bad = res.find((r) => r.error); if (bad) throw bad.error;
    const [r, m, d, t] = res;
    if (startRef.current && startRef.current !== r.data.start_date) {
      setPick(null); prevLead.current = null; sfx.alarm();
      setToast({ kind: "reset", sender_name: "dhanush", message: "Challenge reset! Day 1 la irunthu thirumba start 🔄" }); setTimeout(() => setToast(null), 8000);
    }
    startRef.current = r.data.start_date;
    setRoom({
      start_date: r.data.start_date,
      members: PLAYERS.map((id) => ({ user_id: id, name: id, tasks: m.data.find((x) => x.player_id === id)?.tasks || DEFAULTS[id] })),
      days: d.data.map((x) => ({ ...x, user_id: x.player_id })),
      taunts: t.data,
    });
    setErr("");
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const a = await cloud.from("prep60_rooms").upsert({ room_code: ROOM, start_date: dstr(new Date()) }, { onConflict: "room_code", ignoreDuplicates: true });
      if (a.error) throw a.error;
      const b = await cloud.from("prep60_members").upsert(PLAYERS.map((p) => ({ room_code: ROOM, player_id: p, name: p, tasks: DEFAULTS[p] })), { onConflict: "room_code,player_id", ignoreDuplicates: true });
      if (b.error) throw b.error;
      await load();
    })().catch(fail);

    const ch = cloud.channel(`prep60-${ROOM}`, { config: { presence: { key: identity } } });
    const reload = () => load().catch(fail);
    ["prep60_members", "prep60_days", "prep60_rooms"].forEach((table) => ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `room_code=eq.${ROOM}` }, reload));
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "prep60_taunts", filter: `room_code=eq.${ROOM}` }, (p) => {
      const t = p.new;
      if (t.recipient_id === identity) {
        setToast(t); setTimeout(() => setToast(null), 8000);
        if (t.kind === "alarm") { sfx.alarm(); setShake(true); setTimeout(() => setShake(false), 900); } else sfx.overtake();
      }
      reload();
    });
    ch.on("presence", { event: "sync" }, () => {
      const s = ch.presenceState();
      setPres(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v[v.length - 1]?.active !== false])));
    });
    const announce = () => ch.track({ active: !document.hidden });
    ch.subscribe((st) => {
      if (!live) return;
      if (st === "SUBSCRIBED") { setLink("live"); announce(); load().catch(fail); }
      else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(st)) setLink("offline");
    });
    document.addEventListener("visibilitychange", announce);
    const refresh = () => { if (!document.hidden) reload(); };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", reload); window.addEventListener("focus", refresh);
    const poll = setInterval(refresh, 15000);
    const tick = setInterval(() => setToday(dstr(new Date())), 20000); // midnight rollover
    return () => { live = false; clearInterval(tick); clearInterval(poll); document.removeEventListener("visibilitychange", announce); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("online", reload); window.removeEventListener("focus", refresh); cloud.removeChannel(ch); };
  }, [identity, load]);

  const members = room?.members || PLAYERS.map((id) => ({ user_id: id, name: id, tasks: DEFAULTS[id] }));
  const me = members.find((m) => m.user_id === identity), friend = members.find((m) => m.user_id === friendId);
  const stat = (m) => calc(m, (room?.days || []).filter((r) => r.user_id === m.user_id), room?.start_date || today, today);
  const mine = stat(me), theirs = stat(friend);
  const lead = mine.pts - theirs.pts;

  useEffect(() => {
    if (!room) return;
    if (prevLead.current !== null && prevLead.current <= 0 && lead > 0) {
      sfx.overtake(); confetti({ particleCount: 120, spread: 70, origin: { y: 0.3 }, colors: ["#fbbf24", "#34d399"] });
    }
    prevLead.current = lead;
  }, [lead, room]);

  if (!room) return <Center><p className="text-slate-400">{err || "Connecting to PREP60-ROOM…"}</p></Center>;

  const viewDate = pick || today, isToday = viewDate === today;
  const idxOf = (d) => Math.round((new Date(d) - new Date(room.start_date)) / 864e5);
  const dayNum = Math.min(60, Math.max(1, idxOf(today) + 1));
  const myRow = mine.by[today];
  const myDone = me.tasks.filter((t) => myRow?.done?.[t.id]).length, allDone = me.tasks.length > 0 && myDone === me.tasks.length;
  const friendDone = friend.tasks.filter((t) => theirs.by[today]?.done?.[t.id]).length;
  const friendStatus = !(friendId in pres) ? "offline" : pres[friendId] ? "online" : "idle";

  // Read-modify-write against the LATEST cloud row, so two devices of the same player never overwrite each other.
  const saveDay = async (mutate) => {
    const opt = mutate(myRow?.done || {}, myRow?.notes || {});
    const optRow = { user_id: identity, day: today, ...opt };
    setRoom((c) => ({ ...c, days: myRow ? c.days.map((r) => (r.user_id === identity && r.day === today ? optRow : r)) : [...c.days, optRow] }));
    const cur = await cloud.from("prep60_days").select("done,notes").eq("room_code", ROOM).eq("player_id", identity).eq("day", today).maybeSingle();
    if (cur.error) return fail(cur.error);
    const merged = mutate(cur.data?.done || {}, cur.data?.notes || {});
    const { error } = await cloud.from("prep60_days").upsert({ room_code: ROOM, player_id: identity, day: today, done: merged.done, notes: merged.notes }, { onConflict: "room_code,player_id,day" });
    if (error) fail(error);
  };
  const toggle = (id) => {
    const val = !myRow?.done?.[id];
    if (val) sfx.tick();
    if (val && me.tasks.every((t) => t.id === id || myRow?.done?.[t.id])) { sfx.win(); confetti({ particleCount: 180, spread: 100, colors: ["#34d399", "#fbbf24", "#ffffff"] }); }
    saveDay((d, n) => ({ done: { ...d, [id]: val }, notes: n }));
  };
  const setTasks = async (fn) => {
    setRoom((c) => ({ ...c, members: c.members.map((m) => (m.user_id === identity ? { ...m, tasks: fn(m.tasks) } : m)) }));
    const cur = await cloud.from("prep60_members").select("tasks").eq("room_code", ROOM).eq("player_id", identity).maybeSingle();
    if (cur.error) return fail(cur.error);
    const { error } = await cloud.from("prep60_members").upsert({ room_code: ROOM, player_id: identity, name: identity, tasks: fn(cur.data?.tasks || DEFAULTS[identity]) }, { onConflict: "room_code,player_id" });
    if (error) fail(error);
  };
  const send = async (kind, message) => {
    const { error } = await cloud.from("prep60_taunts").insert({ room_code: ROOM, sender_id: identity, sender_name: identity, recipient_id: friendId, message, kind });
    if (error) return fail(error);
    setPicker(false); sfx.tick();
  };

  const dareSentToday = room.taunts.some((t) => t.kind === "dare" && t.sender_id === identity && dstr(new Date(t.created_at)) === today);
  const spinWheel = () => {
    const opts = wheel(identity); let i = 0, pickText = opts[0];
    setSpin(opts[0]);
    const iv = setInterval(() => {
      pickText = opts[Math.floor(Math.random() * opts.length)]; setSpin(pickText); beep(300 + Math.random() * 600, 0.05);
      if (++i > 14) { clearInterval(iv); setSpin(null); send("dare", pickText); }
    }, 90);
  };

  const resetChallenge = async () => {
    if (!window.confirm("Challenge ah Day 1 ku reset pannanuma? Rendu perukkum ticks, notes, points, streaks, shields ellam delete aagum. Task lists mattum irukkum.")) return;
    const res = await Promise.all([cloud.from("prep60_days").delete().eq("room_code", ROOM), cloud.from("prep60_taunts").delete().eq("room_code", ROOM)]);
    const bad = res.find((r) => r.error); if (bad) return fail(bad.error);
    const u = await cloud.from("prep60_rooms").update({ start_date: today }).eq("room_code", ROOM);
    if (u.error) return fail(u.error);
    await load();
  };
  const share = Math.min(95, Math.max(5, 50 + (lead / Math.max(100, Math.abs(mine.pts) + Math.abs(theirs.pts))) * 50));
  const loser = lead !== 0 ? (lead < 0 ? me : friend) : null;
  const dareForMe = room.taunts.find((t) => t.kind === "dare" && t.recipient_id === identity);
  const panelProps = { today, viewDate, onPick: (d) => setPick(d === today ? null : d) };

  return (
    <motion.div animate={shake ? { x: [0, -18, 18, -14, 14, -7, 7, 0], rotate: [0, -1, 1, -1, 1, 0] } : { x: 0, rotate: 0 }} transition={{ duration: 0.8 }} className="max-w-7xl mx-auto p-6 space-y-5">
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded shadow-xl font-bold ${toast.kind === "alarm" ? "bg-red-600 animate-pulse" : toast.kind === "dare" ? "bg-fuchsia-700" : "bg-red-700"}`}>
            {ICON[toast.kind] || "⚡"} {toast.kind === "alarm" ? `${toast.sender_name} alarm adichitaan! Innum oru task kooda mudikala da, ezhunthiru! 🚨` : `${toast.sender_name}${toast.kind === "dare" ? " dare wheel suthitaan. Un dare: " : ": "}${toast.message}`}
          </motion.div>
        )}
      </AnimatePresence>
      {picker && <TauntPicker to={friend.name} onClose={() => setPicker(false)} onSend={(m) => send("taunt", m)} />}

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-emerald-400">&gt; PREP60_</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
          <span className={`rounded-full border px-2 py-1 text-xs ${link === "live" ? "border-emerald-500/50 text-emerald-300" : "border-amber-500/50 text-amber-300"}`}>{link === "live" ? "● Live sync" : link === "offline" ? "Reconnecting…" : "Connecting…"}</span>
          <button onClick={() => { muted = soundOn; setSoundOn(!soundOn); }} title="Sound">{soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
          <button onClick={() => navigator.clipboard.writeText(ROOM)} className="flex items-center gap-1 hover:text-emerald-400"><Copy size={14} /> {ROOM}</button>
          <span>Playing as <b className="text-slate-200">{identity}</b></span>
          <button onClick={onSwitch} className="flex items-center gap-1 hover:text-emerald-400"><Users size={14} /> Switch</button>
          {identity === "dhanush" && <button onClick={resetChallenge} className="flex items-center gap-1 text-red-400 hover:text-red-300"><RotateCcw size={14} /> Reset challenge</button>}
        </div>
      </header>
      {err && <p role="alert" className="rounded border border-amber-500/40 bg-amber-950/40 px-4 py-2 text-sm text-amber-200">Sync problem: {err}. Did you run the latest schema.sql in Supabase?</p>}

      <div className="rounded-lg border border-emerald-500/40 bg-slate-900 p-5">
        <div className="flex items-end justify-between">
          <div className="text-4xl font-bold">Day <span className="text-emerald-400">{dayNum}</span> / 60</div>
          <div className="text-slate-400">{60 - dayNum} days left · resets at midnight</div>
        </div>
        <div className="mt-3 h-2 bg-slate-700 rounded"><div className="h-2 bg-emerald-400 rounded" style={{ width: `${(dayNum / 60) * 100}%` }} /></div>
        <div className="mt-3 flex gap-2 flex-wrap">
          {BADGES.map(([d, n]) => <span key={d} className={`flex items-center gap-1 text-xs px-2 py-1 rounded border ${dayNum >= d ? "border-amber-400 text-amber-400" : "border-slate-700 text-slate-600"}`}><Award size={12} /> Day {d}: {n}</span>)}
        </div>
      </div>

      <div className="rounded-lg bg-slate-900 p-5 border border-slate-700">
        <div className="flex justify-between text-sm mb-2"><b>{me.name} · {mine.pts}</b><b>{theirs.pts} · {friend.name}</b></div>
        <div className="h-4 bg-red-600/70 rounded overflow-hidden"><motion.div animate={{ width: `${share}%` }} className="h-4 bg-emerald-400" /></div>
        <p className="text-center mt-2 text-amber-400">{lead === 0 ? "Dead heat. Somebody blink." : `${lead > 0 ? me.name : friend.name} is leading by ${Math.abs(lead)} pts!`}</p>
        {loser && <p className="text-center mt-1 text-sm text-red-400 flex justify-center gap-1"><Skull size={14} /> Dare for {loser.name}: {LOSER_DARES[dayNum % LOSER_DARES.length]}</p>}
      </div>

      {dareForMe && <div className="rounded-lg border border-fuchsia-500/60 bg-fuchsia-950/30 p-4 text-sm">🎡 <b>{dareForMe.sender_name} kuduthuruka dare:</b> {dareForMe.message}</div>}

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={!allDone || dareSentToday || !!spin} onClick={spinWheel}
          className="flex items-center gap-2 rounded bg-fuchsia-600 px-4 py-2 text-sm font-bold hover:bg-fuchsia-500 disabled:cursor-not-allowed disabled:opacity-40">
          <Dices size={16} /> {spin ? spin : dareSentToday ? "Dare sent today ✔" : allDone ? `Spin Dare Wheel for ${friend.name}` : "Spin Dare Wheel (finish 100% to unlock)"}
        </button>
        {!isToday && <button onClick={() => setPick(null)} className="rounded border border-amber-400 px-3 py-2 text-sm text-amber-400">← Back to today (Day {dayNum})</button>}
        {!isToday && <span className="text-sm text-slate-400">Viewing Day {idxOf(viewDate) + 1} · {viewDate} · read-only</span>}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel {...panelProps} m={me} s={mine} editable={isToday} onToggle={toggle} onNote={(id, v) => saveDay((d, n) => ({ done: d, notes: { ...n, [id]: v } }))} onTasks={setTasks} title="My Checklist" glow={allDone} />
        <Panel {...panelProps} m={friend} s={theirs} title="Friend's Live Progress" status={friendStatus} glow={friend.tasks.length > 0 && friendDone === friend.tasks.length}
          action={<div className="flex gap-2">
            <button disabled={friendDone > 0} title={friendDone > 0 ? "Works only while they have 0 tasks done today" : ""} onClick={() => send("alarm", "ALARM")} className="flex items-center gap-1 text-xs bg-amber-600 px-3 py-1 rounded font-bold hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"><BellRing size={12} /> Ring Alarm</button>
            <button onClick={() => setPicker(true)} className="flex items-center gap-1 text-xs bg-red-600 px-3 py-1 rounded font-bold hover:bg-red-500"><Zap size={12} /> Send Taunt</button>
          </div>} />
      </div>

      <section className="rounded-lg border border-slate-700 bg-slate-900 p-4">
        <h2 className="mb-3 text-sm font-bold text-amber-400">Recent activity</h2>
        {room.taunts.length ? <ul className="space-y-2">{room.taunts.slice(0, 6).map((t) => (
          <li key={t.id} className="flex flex-wrap justify-between gap-2 text-sm">
            <span>{ICON[t.kind] || "⚡"} <b className="text-slate-200">{t.sender_name}</b> → {t.recipient_id}: {t.kind === "alarm" ? "alarm adichaan 🚨" : t.message}</span>
            <time className="text-xs text-slate-500">{new Date(t.created_at).toLocaleString()}</time>
          </li>))}</ul> : <p className="text-sm text-slate-500">Nothing yet. Start some trouble.</p>}
      </section>
    </motion.div>
  );
}

function TauntPicker({ to, onClose, onSend }) {
  const [custom, setCustom] = useState("");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" className="w-full max-w-lg space-y-3 rounded-lg border border-slate-600 bg-slate-900 p-5">
        <div className="flex justify-between"><h2 className="text-xl font-bold text-amber-400">Taunt {to}</h2><button onClick={onClose}><X size={20} /></button></div>
        {TAUNTS.map((t) => <button key={t} onClick={() => onSend(t)} className="w-full rounded border border-slate-700 p-2 text-left text-sm hover:border-amber-400">{t}</button>)}
        <div className="flex gap-2">
          <input value={custom} maxLength={240} onChange={(e) => setCustom(e.target.value)} placeholder="Write your own…" className="flex-1 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400" />
          <button disabled={!custom.trim()} onClick={() => onSend(custom.trim())} className="rounded bg-red-600 px-4 font-bold disabled:opacity-40">Send</button>
        </div>
      </div>
    </div>
  );
}

const STATUS = { online: ["bg-emerald-400", "Online"], idle: ["bg-amber-400", "Idle (tab hidden)"], offline: ["bg-slate-600", "Offline"] };
function cellColor(c) {
  if (c.state === "full") return "#34d399";
  if (c.state === "shield") return "#f59e0b";
  if (c.state === "future") return "#1e293b";
  if (c.pct > 0) return `rgba(52,211,153,${0.25 + 0.5 * c.pct})`;
  return c.state === "empty" ? "#334155" : "#52525b";
}

function Panel({ m, s, today, viewDate, onPick, editable, onToggle, onNote, onTasks, title, action, status, glow }) {
  const [adding, setAdding] = useState("");
  const row = s.by[viewDate], done = row?.done || {}, notes = row?.notes || {};
  const count = m.tasks.filter((t) => done[t.id]).length, pct = m.tasks.length ? Math.round((count / m.tasks.length) * 100) : 0;
  return (
    <div className={`rounded-lg bg-slate-900 border p-5 space-y-4 transition-shadow ${glow ? "border-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.35)]" : "border-slate-700"}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs text-slate-500">{title}</div>
          <div className="flex items-center gap-2 text-xl font-bold capitalize">{m.name}
            {status && <span className="flex items-center gap-1 text-xs font-normal normal-case text-slate-400"><span className={`h-2.5 w-2.5 rounded-full ${STATUS[status][0]} ${status === "online" ? "animate-pulse" : ""}`} />{STATUS[status][1]}</span>}
          </div>
        </div>
        {action}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="text-amber-400 flex items-center gap-1"><Flame size={16} /> {s.streak} current</span>
        <span className="text-amber-400 flex items-center gap-1"><Trophy size={16} /> {s.best} longest</span>
        <span className="text-sky-400 flex items-center gap-1" title="Earn 1 per 7-day streak"><Shield size={16} /> {s.shields} shield{s.shields === 1 ? "" : "s"}</span>
        <span className="text-fuchsia-400" title="+10% per streak day, max x1.5">COMBO x{s.mult.toFixed(1)}</span>
        <span className="text-emerald-400 ml-auto">{s.pts} pts</span>
      </div>
      <div>
        <div className="grid grid-cols-[repeat(15,1fr)] gap-1">
          {s.cells.map((c, i) => (
            <button key={c.date} onClick={() => onPick(c.date)} title={`Day ${i + 1} · ${c.date} · ${Math.round(c.pct * 100)}%`} style={{ background: cellColor(c) }}
              className={`aspect-square rounded-sm ${c.date === today ? "ring-2 ring-amber-400" : ""} ${c.date === viewDate ? "outline outline-2 outline-white" : ""}`} />
          ))}
        </div>
        <p className="mt-1 text-[10px] text-slate-500">Bright = 100% · faded = partial · grey = missed · amber = shield saved · gold ring = today · click a square to view that day</p>
      </div>
      <div className="text-xs text-slate-400">{count}/{m.tasks.length} done ({pct}%){viewDate === today ? " today" : ` on ${viewDate}`}</div>
      <ul className="space-y-2">
        {m.tasks.map((t) => (
          <li key={t.id} className={`rounded border px-3 py-2 ${done[t.id] ? "border-emerald-500/60 bg-emerald-500/10" : "border-slate-700"}`}>
            <div className="flex items-center gap-3">
              <motion.button whileTap={{ scale: 0.8 }} disabled={!editable} onClick={() => onToggle(t.id)}
                className={`w-5 h-5 rounded border grid place-items-center ${done[t.id] ? "bg-emerald-400 border-emerald-400 text-slate-900" : "border-slate-500"}`}>{done[t.id] && "✓"}</motion.button>
              <span className={done[t.id] ? "text-emerald-300" : ""}>{t.label}</span>
              {editable && <button className="ml-auto text-slate-600 hover:text-red-500" onClick={() => onTasks((ts) => ts.filter((x) => x.id !== t.id))}><Trash2 size={14} /></button>}
            </div>
            {editable
              ? <input key={viewDate + t.id + (notes[t.id] || "")} defaultValue={notes[t.id] || ""} onBlur={(e) => e.target.value !== (notes[t.id] || "") && onNote(t.id, e.target.value)}
                  placeholder="Note or link (e.g. Solved Bandit Level 14)" className="mt-1 w-full bg-transparent text-xs text-slate-400 outline-none placeholder:text-slate-700" />
              : notes[t.id] && <p className="mt-1 text-xs text-slate-400 break-all">{notes[t.id]}</p>}
          </li>
        ))}
      </ul>
      {editable && (
        <div className="flex gap-2">
          <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add custom task (kept for all days)" className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1 text-sm" />
          <button onClick={() => { if (adding.trim()) { onTasks((ts) => [...ts, { id: "c" + Date.now(), label: adding.trim() }]); setAdding(""); } }} className="bg-emerald-500 text-slate-900 px-3 rounded"><Plus size={16} /></button>
        </div>
      )}
    </div>
  );
}
