import re, sys

def patch(path, edits):
    with open(path, 'r', encoding='utf-8') as f:
        s = f.read()
    for old, new in edits:
        c = s.count(old)
        if c != 1:
            print(f"FAIL ({c} matches, expected 1) in {path} for anchor:\n{old!r}")
            sys.exit(1)
        s = s.replace(old, new)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print(f"OK: {path} patched ({len(edits)} edits)")

# ---------------------------------------------------------------------------
# 1) tailwind.config.js -- remap the Tailwind color tokens used all over the
#    app (pink/rose/fuchsia/purple/violet/indigo) to a Gold Premium palette.
#    This is THE big lever: every bg-/text-/border-/from-/via-/to-/ring-/
#    shadow-* class using these families repaints automatically, with zero
#    changes to any screen file, so no button/element ever moves.
# ---------------------------------------------------------------------------
tw_old = """        dark: {
          bg: '#0F172A',
          card: '#1E293B',
          border: '#334155'
        }
      }
    },
  },
  plugins: [],
}"""

tw_new = """        dark: {
          bg: '#0F172A',
          card: '#1E293B',
          border: '#334155'
        },
        // --- Gold Premium theme remap (fix28) ---
        // Repaints every existing pink/rose/fuchsia/purple/violet/indigo
        // utility class app-wide to a warm gold/bronze palette, with no
        // changes to any component markup or layout.
        pink: {
          50: '#fdf8ec', 100: '#faebc0', 200: '#f3d885', 300: '#edc35a',
          400: '#e6ad3f', 500: '#c4860f', 600: '#a66f0c', 700: '#855a0a',
          800: '#614209', 900: '#3d2a07', 950: '#211704',
        },
        fuchsia: {
          50: '#fdf8ec', 100: '#faebc0', 200: '#f3d885', 300: '#edc35a',
          400: '#e6ad3f', 500: '#c4860f', 600: '#a66f0c', 700: '#855a0a',
          800: '#614209', 900: '#3d2a07', 950: '#211704',
        },
        rose: {
          50: '#fdf6ec', 100: '#faeac7', 200: '#f2cf8d', 300: '#e6b05f',
          400: '#d6923f', 500: '#b8761f', 600: '#9c6417', 700: '#7a4f14',
          800: '#59390e', 900: '#392408', 950: '#1f1304',
        },
        purple: {
          50: '#f8f1e6', 100: '#ecddbd', 200: '#d9bc85', 300: '#c49a5a',
          400: '#ad7d3f', 500: '#8f611f', 600: '#754e18', 700: '#583a12',
          800: '#3d280c', 900: '#251807', 950: '#140d04',
        },
        violet: {
          50: '#f8f1e6', 100: '#ecddbd', 200: '#d9bc85', 300: '#c49a5a',
          400: '#ad7d3f', 500: '#8f611f', 600: '#754e18', 700: '#583a12',
          800: '#3d280c', 900: '#251807', 950: '#140d04',
        },
        indigo: {
          50: '#f6f0e8', 100: '#e6d6bd', 200: '#cbab7c', 300: '#ad8657',
          400: '#8f6a3f', 500: '#6b4e28', 600: '#533c1c', 700: '#3c2a13',
          800: '#28190b', 900: '#171006', 950: '#0c0804',
        },
      }
    },
  },
  plugins: [],
}"""

patch('tailwind.config.js', [(tw_old, tw_new)])

# ---------------------------------------------------------------------------
# 2) index.css -- update the CSS custom properties (currently unused by any
#    component but kept consistent) and the one hardcoded pink scrollbar-hover
#    rgba so nothing pink survives anywhere in the stylesheet.
# ---------------------------------------------------------------------------
css_edits = [
    ("""  :root {
    --bg-page: #080309;
    --bg-viewport: #0f0512;
    --bg-card: #19091e;
    --bg-card-subtle: #240e2b;
    --border-color: rgba(236, 72, 153, 0.25);
    --text-primary: #ffffff;
    --text-secondary: #fce7f3;
    --text-muted: #cbd5e1;
  }""",
     """  :root {
    --bg-page: #0a0a0a;
    --bg-viewport: #141208;
    --bg-card: #1a1710;
    --bg-card-subtle: #241f13;
    --border-color: rgba(201, 162, 39, 0.3);
    --text-primary: #f5f1e6;
    --text-secondary: #e8dcb8;
    --text-muted: #a89a77;
  }"""),
    ("""  .theme-pink-monsoon {
    --bg-page: #070208;
    --bg-viewport: #0e0411;
    --bg-card: #18081c;
    --bg-card-subtle: #240c2a;
    --border-color: rgba(244, 114, 182, 0.3);
    --text-primary: #ffffff;
    --text-secondary: #fbcfe8;
    --text-muted: #cbd5e1;
  }""",
     """  .theme-pink-monsoon {
    --bg-page: #0a0a0a;
    --bg-viewport: #141208;
    --bg-card: #1a1710;
    --bg-card-subtle: #241f13;
    --border-color: rgba(201, 162, 39, 0.35);
    --text-primary: #f5f1e6;
    --text-secondary: #e8dcb8;
    --text-muted: #a89a77;
  }"""),
    ("background: rgba(225, 48, 108, 0.6);",
     "background: rgba(196, 134, 15, 0.6);"),
]
patch('src/index.css', css_edits)

# ---------------------------------------------------------------------------
# 3) App.tsx -- the 2 hardcoded hex backgrounds that Tailwind's color-token
#    remap can't reach (arbitrary [#...] values, not named color classes).
# ---------------------------------------------------------------------------
patch('src/App.tsx', [
    ("${themeMode === 'light' ? 'bg-slate-100' : 'bg-[#080209]'}",
     "${themeMode === 'light' ? 'bg-slate-100' : 'bg-[#0a0a0a]'}"),
    ("${themeMode === 'light' ? 'bg-white text-slate-900 border-slate-200' : 'bg-[#0f0412] text-slate-100 border-pink-500/25'}",
     "${themeMode === 'light' ? 'bg-white text-slate-900 border-slate-200' : 'bg-[#141208] text-slate-100 border-pink-500/25'}"),
])

# ---------------------------------------------------------------------------
# 4) ForceUpdateModal.tsx -- 1 hardcoded hex + 3 hardcoded pink rgba glows.
# ---------------------------------------------------------------------------
patch('src/components/ForceUpdateModal.tsx', [
    ('bg-gradient-to-b from-slate-900/95 to-[#0b0312]/95 border border-pink-500/30 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(236,72,153,0.25)]',
     'bg-gradient-to-b from-slate-900/95 to-[#120e06]/95 border border-pink-500/30 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(230,173,63,0.25)]'),
    ('shadow-[0_0_30px_rgba(236,72,153,0.4)] hover:shadow-[0_0_40px_rgba(236,72,153,0.6)]',
     'shadow-[0_0_30px_rgba(230,173,63,0.4)] hover:shadow-[0_0_40px_rgba(230,173,63,0.6)]'),
])

# ---------------------------------------------------------------------------
# 5) AdminAppUpdate.tsx -- 2 hardcoded hex + 1 hardcoded pink rgba glow.
# ---------------------------------------------------------------------------
patch('src/components/Admin/AdminAppUpdate.tsx', [
    ('bg-gradient-to-r from-slate-900 via-slate-900 to-[#16061e] border border-pink-500/30',
     'bg-gradient-to-r from-slate-900 via-slate-900 to-[#1f1810] border border-pink-500/30'),
    ('bg-gradient-to-r from-slate-900 via-[#190623] to-slate-900 border-2 border-pink-500/50 rounded-3xl p-5 md:p-6 shadow-[0_0_40px_rgba(236,72,153,0.3)]',
     'bg-gradient-to-r from-slate-900 via-[#241c0e] to-slate-900 border-2 border-pink-500/50 rounded-3xl p-5 md:p-6 shadow-[0_0_40px_rgba(230,173,63,0.3)]'),
])

# ---------------------------------------------------------------------------
# 6) AdminScreen.tsx -- 1 hardcoded hex.
# ---------------------------------------------------------------------------
patch('src/screens/AdminScreen.tsx', [
    ('bg-[#09030a] text-slate-100 font-sans pb-28 select-none relative',
     'bg-[#0d0b05] text-slate-100 font-sans pb-28 select-none relative'),
])

# ---------------------------------------------------------------------------
# 7) LoadingScreen.tsx -- 1 hardcoded hex.
# ---------------------------------------------------------------------------
patch('src/screens/LoadingScreen.tsx', [
    ('<main className="min-h-screen w-full bg-[#0f0412] flex flex-col items-center justify-center text-center p-6">',
     '<main className="min-h-screen w-full bg-[#141208] flex flex-col items-center justify-center text-center p-6">'),
])

# ---------------------------------------------------------------------------
# 8) RainBackground.tsx -- 5 hardcoded rgba rain-drop colors.
# ---------------------------------------------------------------------------
patch('src/components/RainBackground.tsx', [
    ("""      const colors = [
        'rgba(244, 114, 182, ', // Pink-400
        'rgba(236, 72, 153, ',  // Pink-500
        'rgba(251, 113, 133, ', // Rose-400
        'rgba(192, 132, 252, ', // Purple-400
        'rgba(224, 231, 255, '  // Soft water white-cyan
      ];""",
     """      const colors = [
        'rgba(237, 197, 90, ',  // Gold-300
        'rgba(196, 134, 15, ',  // Gold-500
        'rgba(214, 146, 63, ',  // Rose-400
        'rgba(173, 125, 63, ',  // Purple-400 (copper)
        'rgba(245, 241, 230, ' // Soft warm ivory
      ];"""),
])

print("\\nAll fix28 edits applied successfully.")
