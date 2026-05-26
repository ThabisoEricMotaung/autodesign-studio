path = r"c:/Users/u05059322/OneDrive - University of Pretoria/Acer/My User Documents/Side Projects/AiForm Studio/autodesign-studio/autodesign-studio/components/WorkspaceSidebar.tsx"

with open(path, "r", encoding="utf-8") as f:
    src = f.read()

changes = 0

def patch(old, new, label):
    global src, changes
    if old in src:
        src = src.replace(old, new)
        changes += 1
    else:
        print(f"WARN: {label} not found")

# 1. Desktop sidebar: remove bg-[#0b0d11], add sidebar-surface
patch(
    "bg-[#0b0d11] transition-all duration-200 lg:flex ${",
    "sidebar-surface transition-all duration-200 lg:flex ${",
    "Desktop sidebar bg"
)

# 2. Mobile drawer: remove bg-[#0b0d11], add sidebar-surface
patch(
    "bg-[#0b0d11] transition-transform duration-200 lg:hidden ${",
    "sidebar-surface transition-transform duration-200 lg:hidden ${",
    "Mobile drawer bg"
)

# 3. Logo mark div: add logo-mark-glow
patch(
    '              <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-indigo-500">',
    '              <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-indigo-500 logo-mark-glow">',
    "Logo mark"
)

# 4. Active workspace: add ws-item-active-glow
patch(
    "                  ? 'bg-white/[0.06] text-white'",
    "                  ? 'bg-white/[0.06] text-white ws-item-active-glow'",
    "Active workspace"
)

with open(path, "w", encoding="utf-8") as f:
    f.write(src)

print(f"Done: {changes}/4 changes applied to components/WorkspaceSidebar.tsx")