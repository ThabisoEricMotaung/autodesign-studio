path = r"c:/Users/u05059322/OneDrive - University of Pretoria/Acer/My User Documents/Side Projects/AiForm Studio/autodesign-studio/autodesign-studio/app/globals.css"

css_append = """

/* =================================================================
   CINEMATIC DASHBOARD — Ambient depth & premium polish layer
   ================================================================= */

.dash-bg {
  background-color: #0d0f14;
  background-image:
    radial-gradient(ellipse 55% 45% at 15% -5%,  rgba(99,102,241,0.045) 0%, transparent 65%),
    radial-gradient(ellipse 45% 35% at 88% 90%,  rgba(139,92,246,0.035) 0%, transparent 60%),
    radial-gradient(ellipse 60% 30% at 50% 105%, rgba(6,182,212,0.020)  0%, transparent 65%);
}

.sidebar-surface {
  background-color: #0b0d11;
  background-image: radial-gradient(ellipse 100% 35% at 50% 0%, rgba(99,102,241,0.03) 0%, transparent 70%);
}

.header-blur {
  background: rgba(13,15,20,0.88);
  backdrop-filter: blur(20px) saturate(1.5);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
  box-shadow: 0 1px 0 rgba(255,255,255,0.045);
}

.tabbar-blur {
  background: rgba(13,15,20,0.90);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.tab-indicator-glow {
  background: rgb(99,102,241);
  box-shadow: 0 0 8px 1px rgba(99,102,241,0.55), 0 0 16px 2px rgba(99,102,241,0.25);
  border-radius: 2px 2px 0 0;
}

.stat-card-hero {
  background: linear-gradient(160deg, rgba(99,102,241,0.09) 0%, #111318 55%);
  border-color: rgba(99,102,241,0.22) !important;
  box-shadow:
    0 1px 0 rgba(99,102,241,0.12) inset,
    0 0 0 1px rgba(99,102,241,0.06),
    0 6px 24px rgba(99,102,241,0.10),
    0 2px 6px rgba(0,0,0,0.30);
}
.stat-card-hero:hover {
  border-color: rgba(99,102,241,0.30) !important;
  box-shadow:
    0 1px 0 rgba(99,102,241,0.16) inset,
    0 0 0 1px rgba(99,102,241,0.10),
    0 10px 36px rgba(99,102,241,0.15),
    0 2px 6px rgba(0,0,0,0.30);
}

.stat-card-base {
  box-shadow:
    0 1px 0 rgba(255,255,255,0.03) inset,
    0 4px 16px rgba(0,0,0,0.28),
    0 1px 3px rgba(0,0,0,0.18);
}

.feature-indigo, .feature-violet {
  transition: border-color 220ms ease, background 220ms ease, box-shadow 220ms ease;
}

.feature-indigo:hover {
  border-color: rgba(99,102,241,0.22) !important;
  background: linear-gradient(160deg, rgba(99,102,241,0.07) 0%, #161820 65%) !important;
  box-shadow: 0 4px 24px rgba(99,102,241,0.10), 0 1px 4px rgba(0,0,0,0.28) !important;
}

.feature-violet:hover {
  border-color: rgba(139,92,246,0.22) !important;
  background: linear-gradient(160deg, rgba(139,92,246,0.07) 0%, #161820 65%) !important;
  box-shadow: 0 4px 24px rgba(139,92,246,0.10), 0 1px 4px rgba(0,0,0,0.28) !important;
}

.feature-indigo::before, .feature-violet::before {
  content: '';
  position: absolute;
  inset-inline: 16px;
  top: 0;
  height: 1px;
  border-radius: 9999px;
  opacity: 0;
  transition: opacity 220ms ease;
}

.feature-indigo::before { background: linear-gradient(90deg, transparent, rgba(99,102,241,0.55), transparent); }
.feature-violet::before { background: linear-gradient(90deg, transparent, rgba(139,92,246,0.55), transparent); }
.feature-indigo:hover::before, .feature-violet:hover::before { opacity: 1; }

.panel-surface {
  background: #111318 !important;
  border-color: rgba(255,255,255,0.065) !important;
  box-shadow:
    0 1px 0 rgba(255,255,255,0.03) inset,
    0 4px 20px rgba(0,0,0,0.24),
    0 1px 3px rgba(0,0,0,0.16);
}

@keyframes ai-glow-pulse {
  0%,  100% { opacity: 1;    box-shadow: 0 0 0 0 rgba(99,102,241,0); }
  50%        { opacity: 0.85; box-shadow: 0 0 6px 1px rgba(99,102,241,0.35); }
}

.ai-badge-live { animation: ai-glow-pulse 3s ease-in-out infinite; }

.ws-item-active-glow { box-shadow: inset 0 0 0 0.5px rgba(99,102,241,0.10); }

.btn-indigo-glow {
  background: rgb(99,102,241);
  box-shadow: 0 0 0 1px rgba(99,102,241,0.40), 0 4px 16px rgba(99,102,241,0.28), 0 1px 3px rgba(0,0,0,0.30);
  transition: background 200ms ease, box-shadow 200ms ease, transform 150ms ease;
}
.btn-indigo-glow:hover {
  background: rgb(116,119,246);
  box-shadow: 0 0 0 1px rgba(99,102,241,0.55), 0 6px 24px rgba(99,102,241,0.36), 0 1px 3px rgba(0,0,0,0.30);
  transform: translateY(-1px);
}
.btn-indigo-glow:active { background: rgb(87,90,228); transform: translateY(0); }

.section-dash { display: flex; align-items: center; gap: 7px; }
.section-dash::before {
  content: '';
  flex-shrink: 0;
  width: 2px;
  height: 9px;
  border-radius: 1px;
  background: rgba(99,102,241,0.55);
}

.logo-mark-glow {
  box-shadow: 0 0 10px rgba(99,102,241,0.50), 0 0 20px rgba(99,102,241,0.18);
}
"""

with open(path, "r", encoding="utf-8") as f:
    content = f.read()

if ".dash-bg" in content:
    print("SKIP: cinematic CSS already present")
else:
    with open(path, "a", encoding="utf-8") as f:
        f.write(css_append)
    print("Done: appended cinematic CSS to app/globals.css")
