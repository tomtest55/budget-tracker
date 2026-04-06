import { useState, useEffect } from "react";

const CATEGORIES = ["Bar", "Kaffee", "Gift", "Resto", "Food & Drink", "Transport", "Shopping", "Entertainment", "Health", "Utilities", "Travel", "Other"];
const PAYMENT_SOURCES = ["Cash $$$", "Credit Card", "Visa Debit"];
const BUDGET_LIMIT = 3500;
const CAT_ICONS = {
  "Bar": "▣", "Kaffee": "▤", "Gift": "★", "Resto": "▥",
  "Food & Drink": "♦", "Transport": "►", "Shopping": "$",
  "Entertainment": "★", "Health": "+", "Utilities": "≈",
  "Travel": "↑", "Other": "■"
};
const PF = "'Press Start 2P', monospace";

function getMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()+1}`;
}

function getMonthLabel() {
  const d = new Date();
  const month = d.toLocaleDateString("en-US", { month: "long" }).toUpperCase();
  const day = d.getDate();
  const year = d.getFullYear();
  return month + " " + day + " " + year;
}

export default function BudgetTracker() {
  const [transactions, setTransactions] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [amountStr, setAmountStr] = useState("0");
  const [category, setCategory] = useState("Bar");
  const [source, setSource] = useState("Cash");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [scanline, setScanline] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [startDate, setStartDate] = useState(null);
  const [flash, setFlash] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportText, setExportText] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const result = await window.storage.get("budget-transactions");
        if (result) setTransactions(JSON.parse(result.value));
        const sd = await window.storage.get("budget-start-date");
        if (sd) setStartDate(sd.value);
        else { const today = new Date().toISOString(); setStartDate(today); window.storage.set("budget-start-date", today); }
      } catch {}
      setLoaded(true);
    };
    load();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    window.storage.set("budget-transactions", JSON.stringify(transactions)).catch(() => {});
  }, [transactions, loaded]);

  useEffect(() => {
    const interval = setInterval(() => setScanline(s => (s + 2) % 110), 30);
    return () => clearInterval(interval);
  }, []);

  const triggerFlash = () => {
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
  };

  const pressKey = (k) => {
    triggerFlash();
    setAmountStr(prev => {
      if (k === "⌫") return prev.length <= 1 ? "0" : prev.slice(0, -1);
      if (k === ".") return prev.includes(".") ? prev : prev + ".";
      if (prev === "0") return k;
      if (prev.includes(".") && prev.split(".")[1].length >= 2) return prev;
      return prev + k;
    });
  };

  const openAdd = () => {
    setAmountStr("0");
    setCategory("Bar");
    setSource("Cash $$$");
    setShowAdd(true);
  };

  const addTransaction = () => {
    const amt = parseFloat(amountStr);
    if (!amt || amt <= 0) return;
    triggerFlash();
    setTransactions(prev => [{
      id: Date.now(), amount: amt, category, source,
      date: new Date().toLocaleDateString()
    }, ...prev]);
    setTimeout(() => setShowAdd(false), 200);
  };

  const resetMonth = () => {
    triggerFlash();
    const today = new Date().toISOString();
    setStartDate(today);
    window.storage.set("budget-start-date", today);
    setTransactions([]);
    setShowReset(false);
  };

  const deleteTransaction = (id) => setTransactions(prev => prev.filter(t => t.id !== id));
  const undoLast = () => setTransactions(prev => prev.slice(1));

  const totalSpent = transactions.reduce((s, t) => s + t.amount, 0);
  const remaining = BUDGET_LIMIT - totalSpent;
  const pct = Math.min((totalSpent / BUDGET_LIMIT) * 100, 100);
  const barColor = pct < 60 ? "#00ff41" : pct < 85 ? "#ffaa00" : "#ff2244";
  const cycleDay = startDate ? Math.min(Math.floor((new Date() - new Date(startDate)) / (1000*60*60*24)) + 1, 30) : 1;

  const byCategory = CATEGORIES.map(cat => ({
    cat, total: transactions.filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0)
  })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

  const bySource = PAYMENT_SOURCES.map(src => ({
    src, total: transactions.filter(t => t.source === src).reduce((s, t) => s + t.amount, 0)
  }));

  const exportSummary = () => {
    const summaryRows = [
      ["BUDGET.EXE — " + getMonthLabel()],
      [],
      ["SUMMARY",""],
      ["Total Spent", totalSpent.toFixed(2)],
      ["Budget", "3500.00"],
      ["Remaining", remaining.toFixed(2)],
      [],
      ["BY CATEGORY","Amount"],
      ...CATEGORIES.map(cat => {
        const t = transactions.filter(x => x.category === cat).reduce((s,x) => s + x.amount, 0);
        return t > 0 ? [cat, t.toFixed(2)] : null;
      }).filter(Boolean),
      [],
      ["BY SOURCE","Amount"],
      ...PAYMENT_SOURCES.map(src => {
        const t = transactions.filter(x => x.source === src).reduce((s,x) => s + x.amount, 0);
        return [src, t.toFixed(2)];
      }),
      [],
      ["TRANSACTIONS"],
      ["Date","Category","Source","Amount"],
      ...transactions.map(t => [t.date, t.category, t.source, t.amount.toFixed(2)])
    ];
    const text = summaryRows.map(r => r.join("\t")).join("\n");
    setExportText(text);
    setShowExport(true);
    triggerFlash();
  };

  const numPadKeys = ["1","2","3","4","5","6","7","8","9",".","0","⌫"];

  return (
    <div style={{ background:"#000", fontFamily:PF, color:"#00ff41", position:"fixed", top:0, left:0, right:0, bottom:0, overflowY:"auto" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes flash { 0%{opacity:1} 50%{opacity:0.3} 100%{opacity:1} }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #00ff41; }
        select { -webkit-appearance: none; }
      `}</style>

      {flash && <div style={{ position:"fixed", inset:0, background:"rgba(0,255,65,0.12)", zIndex:9999, pointerEvents:"none", animation:"flash 0.18s ease" }} />}
      <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:999, background:`linear-gradient(transparent ${scanline}%, rgba(0,255,65,0.03) ${scanline}%, rgba(0,255,65,0.03) ${scanline+2}%, transparent ${scanline+2}%)` }} />
      <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:998, backgroundImage:"repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)" }} />

      <div style={{ paddingBottom:70 }}>
        <div style={{ padding:"14px 16px 10px", borderBottom:"2px solid #00ff41" }}>
          <div style={{ textAlign:"center", fontSize:14, letterSpacing:3, textShadow:"0 0 10px #00ff41, 0 0 20px #00ff41", marginBottom:6 }}>💾 BUDGET.EXE</div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:4 }}>
            <div style={{ fontSize:9, color:"#00cc33", letterSpacing:1 }}>{getMonthLabel()}</div>
            <div style={{ fontSize:9, color:"#00cc33", letterSpacing:1 }}>DAY {cycleDay}/30</div>
            <button onClick={() => setShowReset(true)} style={{ background:"transparent", border:"1px solid #ff2244", color:"#ff2244", fontFamily:PF, fontSize:8, padding:"5px 8px", cursor:"pointer", letterSpacing:1 }}>↺ RESET</button>
          </div>
        </div>

        <div style={{ margin:"12px 12px 0", border:"2px solid #00ff41", padding:10, boxShadow:"0 0 10px rgba(0,255,65,0.2)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, fontSize:10 }}>
            <span>SPENT</span>
            <span style={{ color:barColor, textShadow:`0 0 6px ${barColor}` }}>${totalSpent.toFixed(2)}</span>
            <span>/ $3,500</span>
          </div>
          <div style={{ height:14, background:"#001a00", border:"1px solid #006620", overflow:"hidden", position:"relative" }}>
            <div style={{ height:"100%", width:`${pct}%`, background:barColor, boxShadow:`0 0 8px ${barColor}`, transition:"width 0.5s" }}>
              <div style={{ position:"absolute", top:0, right:0, width:3, height:"100%", background:"#fff", opacity:0.8 }} />
            </div>
          </div>
          <div style={{ marginTop:8, textAlign:"center", fontSize:10, color: remaining < 0 ? "#ff2244" : barColor, textShadow:`0 0 8px ${remaining < 0 ? "#ff2244" : barColor}` }}>
            {remaining >= 0 ? `▶ $${remaining.toFixed(2)} REMAINING` : `⚠ $${Math.abs(remaining).toFixed(2)} OVER`}
            <span style={{ display:"inline-block", width:7, height:12, background:barColor, animation:"blink 1s step-end infinite", verticalAlign:"middle", marginLeft:4 }} />
          </div>
        </div>

        <div style={{ display:"flex", borderBottom:"2px solid #00ff41", marginTop:12 }}>
          {["dashboard","history"].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex:1, padding:"8px 4px", textAlign:"center", cursor:"pointer", border:"none", background: activeTab===tab ? "#00ff41" : "transparent", color: activeTab===tab ? "#000" : "#00cc33", fontFamily:PF, fontSize:10, letterSpacing:1 }}>
              {tab === "dashboard" ? "◼ STATS" : "◼ HISTORY"}
            </button>
          ))}
        </div>

        {activeTab === "dashboard" && (
          <div style={{ padding:"10px 12px" }}>
            {byCategory.length === 0
              ? <div style={{ fontSize:10, color:"#00cc33", textAlign:"center", padding:16 }}>NO DATA YET — HIT + TO ADD</div>
              : byCategory.map(({cat,total}) => (
                <div key={cat} style={{ display:"flex", alignItems:"center", marginBottom:10, gap:8, fontSize:9 }}>
                  <span>{CAT_ICONS[cat]}</span>
                  <span style={{ width:100 }}>{cat.toUpperCase().slice(0,10)}</span>
                  <div style={{ flex:1, height:9, background:"#001a00", border:"1px solid #003300" }}>
                    <div style={{ height:"100%", width:`${(total/BUDGET_LIMIT)*100}%`, background:"#00ff41", boxShadow:"0 0 4px #00ff41" }} />
                  </div>
                  <span style={{ width:65, textAlign:"right" }}>${total.toFixed(0)}</span>
                </div>
              ))
            }
            <div style={{ height:24 }} />
            {bySource.map(({src,total}) => (
              <div key={src} style={{ display:"flex", justifyContent:"space-between", fontSize:10, marginBottom:10 }}>
                <span>{src.toUpperCase()}</span>
                <span>${total.toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === "history" && (
          <div style={{ padding:"10px 12px" }}>
            <button onClick={exportSummary} style={{ width:"100%", padding:"16px 0", marginBottom:16, background:"#00ff41", color:"#000", border:"none", fontFamily:PF, fontSize:12, cursor:"pointer", boxShadow:"4px 4px 0 #006620", letterSpacing:2 }}>▶ EXPORT MONTH</button>
            <div style={{ fontSize:10, letterSpacing:2, marginBottom:12 }}>▶ TRANSACTIONS ({transactions.length})</div>
            {transactions.length === 0
              ? <div style={{ fontSize:10, color:"#00cc33", textAlign:"center", padding:16 }}>NO TRANSACTIONS YET</div>
              : transactions.map(t => (
                <div key={t.id} style={{ borderBottom:"1px solid #002200", padding:"10px 0", display:"flex", alignItems:"center", gap:8, fontSize:10 }}>
                  <span>{CAT_ICONS[t.category]}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ marginBottom:4 }}>{t.category.toUpperCase().slice(0,12)}</div>
                    <div style={{ color:"#00cc33", fontSize:9 }}>{t.source.slice(0,4).toUpperCase()} · {t.date}</div>
                  </div>
                  <span style={{ fontSize:12 }}>${t.amount.toFixed(2)}</span>
                  <button onClick={() => deleteTransaction(t.id)} style={{ background:"transparent", border:"1px solid #330000", color:"#ff2244", fontFamily:PF, fontSize:9, padding:"5px 8px", cursor:"pointer" }}>✕</button>
                </div>
              ))
            }
          </div>
        )}
      </div>

      {transactions.length > 0 && (
        <button onClick={undoLast} style={{ position:"fixed", bottom:76, left:16, width:52, height:52, background:"transparent", color:"#ff2244", border:"3px solid #ff2244", fontSize:9, cursor:"pointer", fontFamily:PF, boxShadow:"0 0 10px rgba(255,34,68,0.4), 4px 4px 0 #660000", display:"flex", alignItems:"center", justifyContent:"center", zIndex:100, letterSpacing:0, textAlign:"center", lineHeight:1.4 }}>↩<br/>UNDO</button>
      )}
      <button onClick={openAdd} style={{ position:"fixed", bottom:76, right:16, width:52, height:52, background:"#00ff41", color:"#000", border:"3px solid #00ff41", fontSize:22, cursor:"pointer", fontFamily:PF, boxShadow:"0 0 16px #00ff41, 4px 4px 0 #006620", display:"flex", alignItems:"center", justifyContent:"center", zIndex:100 }}>+</button>

      <div style={{ position:"fixed", bottom:0, left:0, right:0, background:"#000", borderTop:"2px solid #00ff41", display:"flex", zIndex:100 }}>
        {[["◼","STATS","dashboard"],["＋","ADD",null],["◼","LOG","history"]].map(([icon,label,tab]) => (
          <button key={label} onClick={() => tab ? setActiveTab(tab) : openAdd()} style={{ flex:1, padding:"10px 4px", textAlign:"center", cursor:"pointer", border:"none", background:"transparent", fontFamily:PF, fontSize:9, letterSpacing:1, color: tab && activeTab===tab ? "#00ff41" : "#00cc33" }}>{icon}<br/>{label}</button>
        ))}
      </div>

      {showAdd && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:200, display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
          <div style={{ background:"#000", border:"2px solid #00ff41", borderBottom:"none", padding:"8px 10px", boxShadow:"0 0 30px rgba(0,255,65,0.4)" }}>
            <div style={{ textAlign:"center", marginBottom:6 }}>
              <div style={{ fontSize:36, color:"#00ff41", textShadow:"0 0 10px #00ff41", letterSpacing:2, border:"2px solid #00ff41", padding:"6px 12px", background:"#001a00", ...(flash ? {background:"#003300"} : {}) }}>
                ${amountStr}
                <span style={{ display:"inline-block", width:8, height:18, background:"#00ff41", animation:"blink 1s step-end infinite", verticalAlign:"middle", marginLeft:4 }} />
              </div>
            </div>
            <div style={{ display:"flex", gap:6, marginBottom:6 }}>
              <button onClick={() => setCategory(c => { const i = CATEGORIES.indexOf(c); return CATEGORIES[(i+1)%CATEGORIES.length]; })} style={{ flex:1, background:"#001a00", border:"2px solid #00ff41", color:"#00ff41", fontFamily:PF, fontSize:14, padding:"10px 4px", cursor:"pointer", textAlign:"center", lineHeight:1.8 }}>
                ◄ CAT ►<br/>{CAT_ICONS[category]} {category.toUpperCase().slice(0,11)}
              </button>
              <button onClick={() => setSource(s => { const i = PAYMENT_SOURCES.indexOf(s); return PAYMENT_SOURCES[(i+1)%PAYMENT_SOURCES.length]; })} style={{ flex:1, background:"#001a00", border:"2px solid #00ff41", color:"#00ff41", fontFamily:PF, fontSize:14, padding:"10px 4px", cursor:"pointer", textAlign:"center", lineHeight:1.8 }}>
                ◄ SRC ►<br/>{source.toUpperCase().slice(0,11)}
              </button>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:4, marginBottom:6 }}>
              {numPadKeys.map(k => (
                <button key={k} onClick={() => pressKey(k)} style={{ padding:"10px 0", background: k==="⌫" ? "#1a0000" : "#001a00", border:`2px solid ${k==="⌫" ? "#ff2244" : "#00ff41"}`, color: k==="⌫" ? "#ff2244" : "#00ff41", fontFamily:PF, fontSize:20, cursor:"pointer" }}>{k}</button>
              ))}
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={() => setShowAdd(false)} style={{ flex:1, padding:10, background:"transparent", color:"#00cc33", border:"2px solid #00cc33", fontFamily:PF, fontSize:12, cursor:"pointer" }}>✕ CANCEL</button>
              <button onClick={addTransaction} style={{ flex:2, padding:10, background:"#00ff41", color:"#000", border:"none", fontFamily:PF, fontSize:12, cursor:"pointer", boxShadow:"3px 3px 0 #006620" }}>▶ INSERT COIN</button>
            </div>
          </div>
        </div>
      )}

      {showReset && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.92)", zIndex:300, display:"flex", alignItems:"center", justifyContent:"center", padding:"0 20px" }}>
          <div style={{ background:"#000", border:"2px solid #ff2244", padding:20, boxShadow:"0 0 30px rgba(255,34,68,0.4)", width:"100%", maxWidth:380 }}>
            <div style={{ fontSize:8, color:"#ff2244", textAlign:"center", marginBottom:12, letterSpacing:2 }}>⚠ RESET MONTH?</div>
            <div style={{ fontSize:6, color:"#00cc33", textAlign:"center", marginBottom:20, lineHeight:2 }}>THIS WILL DELETE ALL<br/>TRANSACTIONS FOR<br/>{getMonthLabel()}</div>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={() => setShowReset(false)} style={{ flex:1, padding:10, background:"transparent", color:"#00cc33", border:"2px solid #00cc33", fontFamily:PF, fontSize:12, cursor:"pointer" }}>CANCEL</button>
              <button onClick={resetMonth} style={{ flex:1, padding:10, background:"#ff2244", color:"#000", border:"none", fontFamily:PF, fontSize:7, cursor:"pointer", boxShadow:"3px 3px 0 #660000" }}>CONFIRM</button>
            </div>
          </div>
        </div>
      )}

      {showExport && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.95)", zIndex:300, display:"flex", flexDirection:"column", padding:16 }}>
          <div style={{ fontSize:10, color:"#00ff41", textAlign:"center", marginBottom:12, letterSpacing:2 }}>▶ EXPORT SUMMARY</div>
          <div style={{ flex:1, overflowY:"auto", background:"#001a00", border:"2px solid #00ff41", padding:12, marginBottom:12 }}>
            <pre style={{ fontFamily:PF, fontSize:8, color:"#00ff41", lineHeight:2, margin:0, whiteSpace:"pre-wrap", wordBreak:"break-word" }}>{exportText}</pre>
          </div>
          <button onClick={() => {
            navigator.clipboard.writeText(exportText).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {
              const el = document.createElement("textarea"); el.value = exportText; el.style.position = "fixed"; el.style.opacity = "0";
              document.body.appendChild(el); el.focus(); el.select(); document.execCommand("copy"); document.body.removeChild(el);
              setCopied(true); setTimeout(() => setCopied(false), 2000);
            });
          }} style={{ width:"100%", padding:14, marginBottom:8, background: copied ? "#006620" : "#00ff41", color:"#000", border:"none", fontFamily:PF, fontSize:12, cursor:"pointer", boxShadow:"3px 3px 0 #006620", letterSpacing:2 }}>{copied ? "✓ COPIED!" : "▶ COPY TO CLIPBOARD"}</button>
          <button onClick={() => setShowExport(false)} style={{ width:"100%", padding:14, background:"transparent", color:"#00cc33", border:"2px solid #00cc33", fontFamily:PF, fontSize:10, cursor:"pointer", letterSpacing:2 }}>✕ CLOSE</button>
        </div>
      )}
    </div>
  );
}
