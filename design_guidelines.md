{
  "brand": {
    "name": "Franchise AI CRM — Tron Glass",
    "attributes": ["premium", "cybertech", "calm-under-pressure", "high-contrast", "data-dense but breathable", "Apple/Google-level polish"],
    "north_star_feel": "Deep-space dark UI with frosted glass layers, cyan/electric-blue energy lines, controlled glitch micro-moments (never chaotic)."
  },
  "design_personality": {
    "primary_style": "Dark-mode glassmorphism + Tron cybertech",
    "secondary_style": "Swiss grid discipline (clean hierarchy) + subtle glitch/scanline accents",
    "do_not_do": [
      "Do not make the whole background transparent—always use deep dark solid base.",
      "Do not use gradients on reading-heavy regions or small UI elements.",
      "Do not overuse glitch; reserve it for hover/transition accents and notifications.",
      "Do not center-align page containers; follow natural left-aligned reading flow."
    ]
  },
  "foundations": {
    "typography": {
      "google_fonts": {
        "heading": "Space Grotesk (600–700)",
        "body": "Figtree (400–600)",
        "mono": "IBM Plex Mono (400–600)"
      },
      "usage": {
        "h1": "Space Grotesk — text-4xl sm:text-5xl lg:text-6xl tracking-tight",
        "h2": "Figtree — text-base md:text-lg text-foreground/80",
        "section_title": "Space Grotesk — text-xl md:text-2xl",
        "body": "Figtree — text-sm md:text-base leading-6",
        "meta": "Figtree — text-xs uppercase tracking-wider text-muted-foreground",
        "code_like": "IBM Plex Mono — text-xs text-foreground/80 (IDs, tokens, sequence steps)"
      },
      "rules": [
        "Use tighter tracking for headings (tracking-tight) and wider tracking for micro-labels (tracking-wider).",
        "Avoid using more than 3 font families.",
        "Numbers/metrics (reports) should use tabular-nums utilities for stability."
      ]
    },
    "color_system": {
      "mode": "dark-default",
      "semantic_tokens_css_vars": {
        "note": "Implement by overriding /app/frontend/src/index.css :root and .dark tokens (shadcn variables). Keep dark as default by applying class='dark' on html/body in app entry.",
        "base": {
          "--background": "220 28% 5%",
          "--foreground": "210 40% 98%",
          "--card": "220 28% 7%",
          "--card-foreground": "210 40% 98%",
          "--popover": "220 28% 6%",
          "--popover-foreground": "210 40% 98%",
          "--muted": "220 18% 14%",
          "--muted-foreground": "215 20% 72%",
          "--border": "220 18% 18%",
          "--input": "220 18% 18%",
          "--ring": "188 92% 52%",
          "--primary": "188 92% 52%",
          "--primary-foreground": "222 47% 8%",
          "--secondary": "220 18% 14%",
          "--secondary-foreground": "210 40% 98%",
          "--accent": "206 92% 56%",
          "--accent-foreground": "222 47% 8%",
          "--destructive": "0 74% 52%",
          "--destructive-foreground": "210 40% 98%",
          "--radius": "0.9rem",
          "--chart-1": "188 92% 52%",
          "--chart-2": "206 92% 56%",
          "--chart-3": "266 92% 70%",
          "--chart-4": "160 84% 44%",
          "--chart-5": "44 92% 60%"
        },
        "extended_custom_vars": {
          "--bg-0": "#060A10",
          "--bg-1": "#0A1020",
          "--bg-2": "#0E1630",
          "--glass": "rgba(255,255,255,0.06)",
          "--glass-strong": "rgba(255,255,255,0.09)",
          "--stroke": "rgba(255,255,255,0.10)",
          "--stroke-strong": "rgba(255,255,255,0.16)",
          "--glow-cyan": "rgba(0, 240, 255, 0.35)",
          "--glow-blue": "rgba(46, 132, 255, 0.28)",
          "--glow-violet": "rgba(170, 120, 255, 0.20)",
          "--shadow-elev": "0 18px 60px rgba(0,0,0,0.55)",
          "--shadow-glass": "0 1px 0 rgba(255,255,255,0.10) inset, 0 18px 60px rgba(0,0,0,0.55)",
          "--noise-opacity": "0.06",
          "--focus": "rgba(0,240,255,0.85)"
        }
      },
      "palette_notes": [
        "Primary accent: electric cyan (for CTAs, selection, ring).",
        "Secondary accent: electric blue (for navigation active states, links).",
        "Tertiary: soft violet (only for notification categories + charts; keep restrained).",
        "Status colors must remain readable on glass backgrounds (use badges with solid/opaque fills)."
      ],
      "contrast_rules": [
        "All body text on glass surfaces must be at least text-foreground/80.",
        "Avoid placing small text directly on noisy/graphic backgrounds—always place in a glass card.",
        "Focus ring must be clearly visible: 2px+ outline using cyan token."
      ]
    },
    "spacing_and_layout": {
      "spacing_scale": "Use Tailwind spacing with an 8pt rhythm: 2, 3, 4, 6, 8, 10, 12, 16.",
      "page_grid": {
        "desktop": "12-col grid; max-w-[1440px]; content gutters px-6 lg:px-10; left nav fixed.",
        "mobile": "Single-column; sticky top app bar with brand switcher + global search.",
        "kanban": "Columns are fixed-width (w-[320px] md:w-[360px]) and horizontally scrollable using ScrollArea."
      },
      "density": {
        "default": "Comfortably dense: cards p-4, sections gap-6, lists space-y-3.",
        "compact_mode_optional": "Offer a toggle to reduce paddings by ~20% for power users (future)."
      }
    },
    "elevation_and_glass": {
      "glass_recipe": {
        "tailwind": "bg-white/5 backdrop-blur-xl border border-white/10 shadow-[0_18px_60px_rgba(0,0,0,0.55)]",
        "inner_highlight": "after:absolute after:inset-0 after:rounded-[inherit] after:pointer-events-none after:[background:radial-gradient(1200px_circle_at_20%_0%,rgba(0,240,255,0.08),transparent_45%)]",
        "hover_glow": "hover:shadow-[0_0_0_1px_rgba(0,240,255,0.25),0_18px_60px_rgba(0,0,0,0.55)]"
      },
      "borders": {
        "default": "border-white/10",
        "active": "border-cyan-300/40",
        "danger": "border-red-400/35"
      },
      "radius": {
        "app": "rounded-2xl",
        "cards": "rounded-xl",
        "chips": "rounded-full",
        "inputs": "rounded-lg"
      }
    }
  },
  "global_styles": {
    "background_treatment": {
      "base": "Use a deep solid base background (#060A10) with a subtle vignette. Add a small accent gradient ONLY as a top-left halo (<=20% viewport).",
      "allowed_gradients": [
        "radial-gradient(900px circle at 12% 8%, rgba(0,240,255,0.10), transparent 55%)",
        "radial-gradient(700px circle at 80% 20%, rgba(46,132,255,0.09), transparent 60%)"
      ],
      "texture": "Add a fixed noise overlay (opacity var --noise-opacity) to prevent flatness; keep it extremely subtle."
    },
    "css_scaffold": {
      "note": "These are guidelines for the main agent to implement in index.css / App.css without using transition: all.",
      "snippets": {
        "noise_overlay": ".bg-noise::before { content: \"\"; position: fixed; inset: 0; pointer-events: none; opacity: var(--noise-opacity); mix-blend-mode: overlay; background-image: url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"160\" height=\"160\"><filter id=\"n\"><feTurbulence type=\"fractalNoise\" baseFrequency=\"0.9\" numOctaves=\"2\" stitchTiles=\"stitch\"/></filter><rect width=\"160\" height=\"160\" filter=\"url(%23n)\" opacity=\"0.35\"/></svg>'); }
",
        "scanlines": ".scanlines::after { content: \"\"; position: absolute; inset: 0; pointer-events:none; opacity: 0.08; background: repeating-linear-gradient(to bottom, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.02) 1px, transparent 3px); }
",
        "glow_focus": ":focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
"
      }
    }
  },
  "components": {
    "component_path": {
      "shadcn_primary": [
        "/app/frontend/src/components/ui/button.jsx",
        "/app/frontend/src/components/ui/card.jsx",
        "/app/frontend/src/components/ui/tabs.jsx",
        "/app/frontend/src/components/ui/scroll-area.jsx",
        "/app/frontend/src/components/ui/dialog.jsx",
        "/app/frontend/src/components/ui/drawer.jsx",
        "/app/frontend/src/components/ui/sheet.jsx",
        "/app/frontend/src/components/ui/dropdown-menu.jsx",
        "/app/frontend/src/components/ui/command.jsx",
        "/app/frontend/src/components/ui/input.jsx",
        "/app/frontend/src/components/ui/textarea.jsx",
        "/app/frontend/src/components/ui/badge.jsx",
        "/app/frontend/src/components/ui/tooltip.jsx",
        "/app/frontend/src/components/ui/sonner.jsx",
        "/app/frontend/src/components/ui/table.jsx",
        "/app/frontend/src/components/ui/resizable.jsx",
        "/app/frontend/src/components/ui/separator.jsx",
        "/app/frontend/src/components/ui/skeleton.jsx",
        "/app/frontend/src/components/ui/calendar.jsx"
      ],
      "recommended_external": {
        "framer_motion": "Micro-interactions + page/column transitions",
        "dnd_kit": "Accessible Kanban drag & drop",
        "recharts": "Reports charts",
        "lucide_react": "Icons (no emojis)"
      }
    },
    "buttons": {
      "style": "Professional + Glass/Neomorphic hybrid: rounded-lg/rounded-xl, subtle elevation, cyan ring on focus, hover glow.",
      "variants": {
        "primary": {
          "tailwind": "bg-cyan-300/90 text-slate-950 hover:bg-cyan-200 active:bg-cyan-300/80 shadow-[0_0_0_1px_rgba(0,240,255,0.25),0_12px_40px_rgba(0,0,0,0.55)]",
          "motion": "hover: translateY(-1px) via transition-[background-color,box-shadow] duration-200; active: scale-[0.99] transition-transform duration-75"
        },
        "secondary": {
          "tailwind": "bg-white/6 text-foreground border border-white/10 hover:border-cyan-300/30 hover:bg-white/8",
          "motion": "transition-[background-color,border-color,box-shadow] duration-200"
        },
        "ghost": {
          "tailwind": "bg-transparent text-foreground/80 hover:text-foreground hover:bg-white/5",
          "motion": "transition-[background-color,color] duration-150"
        },
        "destructive": {
          "tailwind": "bg-red-500/90 text-white hover:bg-red-400"
        }
      },
      "data_testid_rules": "Every button MUST include data-testid like 'kanban-add-lead-button', 'lead-save-notes-button'."
    },
    "inputs": {
      "base_style": "bg-black/20 border-white/10 text-foreground placeholder:text-foreground/35 focus-visible:ring-2 focus-visible:ring-cyan-300/70 focus-visible:border-cyan-300/30",
      "search": "Use Command component for global search / quick actions (⌘K).",
      "textarea": "For AI drafts and notes: use Textarea with monospace toggle for templates."
    },
    "navigation": {
      "left_sidebar": {
        "layout": "Fixed glass sidebar (w-[280px]) with icon+label items, collapsible to icons (w-[72px]).",
        "active_indicator": "Left cyan glow bar + subtle background fill bg-cyan-300/10",
        "components": ["navigation-menu", "tooltip", "separator"],
        "testids": ["primary-nav", "primary-nav-item-dashboard", "primary-nav-item-brands", "primary-nav-item-reports"]
      },
      "topbar": {
        "elements": ["Brand switcher (DropdownMenu)", "Global search (Command)", "Notification bell (Popover)", "User menu (DropdownMenu)"],
        "sticky": "sticky top-0 z-40"
      }
    },
    "kanban_pipeline": {
      "layout": {
        "structure": "Header row (filters, add lead, view toggles) + horizontal ScrollArea containing columns.",
        "column": "Glass column container with title, count badge, WIP limit indicator, quick add.",
        "card": "Lead card glass tile with strong border on hover and stage-colored left edge."
      },
      "performance": [
        "Virtualize columns/cards if needed (react-virtual) once leads > 200 per board.",
        "Use Skeleton for loading lanes and cards.",
        "Avoid heavy shadows on every card; reserve glow for hover/active to keep GPU cheap."
      ],
      "drag_drop": {
        "library": "@dnd-kit/core + @dnd-kit/sortable",
        "a11y": "Provide keyboard sensor (sortableKeyboardCoordinates) and visible drop indicators.",
        "drop_indicator": "Use cyan outline + subtle glitch flicker (200ms) on drop target only."
      },
      "testids": [
        "kanban-board",
        "kanban-column-${stageId}",
        "kanban-lead-card-${leadId}",
        "kanban-lead-card-drag-handle-${leadId}",
        "kanban-column-add-lead-${stageId}"
      ]
    },
    "lead_detail": {
      "page_shell": "Two-pane layout: left (timeline/activity) + right (AI panel) using Resizable panels.",
      "timeline": {
        "component": "ScrollArea + Card rows",
        "items": "Email, SMS, call notes, stage changes with badges and timestamps (tabular-nums)."
      },
      "ai_panel": {
        "tabs": ["Draft Reply", "Next Best Actions", "Sequence Suggestions", "Enrichment"],
        "draft_editor": "Textarea with tone chips + 'Use my voice' toggle. Show 'AI is typing' skeleton shimmer.",
        "cta": "Primary button: 'Insert Draft' + secondary: 'Regenerate' + ghost: 'Copy'."
      },
      "testids": [
        "lead-detail-page",
        "lead-activity-timeline",
        "lead-ai-panel",
        "lead-ai-draft-textarea",
        "lead-ai-insert-draft-button",
        "lead-stage-dropdown"
      ]
    },
    "brand_management": {
      "patterns": "Data table with inline glass cards; brand switcher always visible.",
      "stage_config": "Use Dialog/Sheet for editing pipeline stages; allow drag reorder; stage color picker with presets.",
      "testids": ["brand-management-page", "brand-create-button", "brand-row-${brandId}"]
    },
    "templates_and_sequences": {
      "templates": "Editor layout: left list (ScrollArea) + right editor. Use mono font option; show variable chips like {{first_name}}.",
      "sequence_builder": "Step cards in vertical timeline; each step is a Card with delay, channel, message preview.",
      "components": ["tabs", "card", "textarea", "badge", "select", "switch"],
      "testids": ["sequence-builder", "sequence-step-${stepId}", "template-editor"]
    },
    "reports_analytics": {
      "charts": {
        "library": "recharts",
        "style": "Use muted gridlines, cyan/blue/violet series, tooltip as glass card.",
        "empty_states": "Glass card with guidance + small sparkline skeleton."
      },
      "kpis": "Top KPI strip: 3–5 cards with subtle glow on hover, no gradients behind text.",
      "testids": ["reports-page", "reports-kpi-${kpiId}", "reports-chart-${chartId}"]
    },
    "notifications": {
      "system": "Use Sonner for toasts; additionally a Popover panel for real-time feed.",
      "styles": "Toasts are glass with cyan border for new leads; violet for AI suggestions; amber for warnings.",
      "testids": ["notifications-bell-button", "notifications-feed", "toast-new-lead"]
    }
  },
  "motion_and_microinteractions": {
    "principles": [
      "Motion should communicate state changes: stage move, message sent, AI suggestion ready.",
      "Keep durations short: 120–220ms for hover; 240–360ms for panel transitions.",
      "Avoid constant looping animations except ultra-subtle background shimmer (optional)."
    ],
    "framer_motion_recipe": {
      "install": "npm i framer-motion",
      "usage": [
        "AnimatePresence for dialogs/sheets",
        "Layout animations for Kanban card re-ordering",
        "Small scale/opacity transitions for hover cards"
      ]
    },
    "glitch_effects": {
      "allowed": [
        "Hover-only glitch (text-shadow jitter 120ms) on card title or stage badge",
        "On notification arrival: 1 quick scanline sweep",
        "On drop success: 1 'digital snap' (opacity flicker)"
      ],
      "css_hint": ".glitch-hover:hover { text-shadow: 0 0 10px rgba(0,240,255,0.25); animation: glitch-jitter 180ms steps(2,end); }",
      "reduced_motion": "Wrap glitch animations with prefers-reduced-motion to disable."
    }
  },
  "accessibility": {
    "keyboard": [
      "Kanban drag & drop must be keyboard-operable (dnd-kit keyboard sensor).",
      "All popovers/dialogs must trap focus (shadcn does this).",
      "Provide Skip-to-content link in top-left (visible on focus)."
    ],
    "focus": "Use cyan focus rings; never remove outlines without replacement.",
    "contrast": "Ensure text on glass meets WCAG AA; increase glass opacity behind dense tables.",
    "aria": [
      "Icon-only buttons require aria-label.",
      "Live regions for real-time notifications (aria-live='polite')."
    ]
  },
  "libraries_and_setup": {
    "install_commands": [
      "npm i framer-motion",
      "npm i @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities",
      "npm i recharts"
    ],
    "notes": [
      "Prefer CSS transitions limited to: background-color, border-color, box-shadow, color, opacity.",
      "Do not add transition: all anywhere.",
      "Use ScrollArea for kanban horizontal scrolling to keep wheel gestures smooth."
    ]
  },
  "image_urls": {
    "backgrounds": [
      {
        "url": "https://images.unsplash.com/photo-1647060301891-b71c2d906ffd?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
        "category": "app-shell",
        "description": "Subtle blue holographic texture for optional masked halo layer (use at 8–12% opacity, blurred)."
      },
      {
        "url": "https://images.unsplash.com/photo-1651084491795-0f7ee0e756eb?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
        "category": "app-shell",
        "description": "Dark blue light texture for a small corner glow overlay (keep <20% viewport)."
      }
    ],
    "avatars_people_optional": [
      {
        "url": "https://images.unsplash.com/photo-1645588799116-4f416bf28902?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
        "category": "team",
        "description": "Cybertech headset portrait — use for demo user profile / empty state illustration tile."
      }
    ]
  },
  "instructions_to_main_agent": {
    "defaults": [
      "Set dark mode as default: apply 'dark' class at the root (html/body or App wrapper).",
      "Replace current light-mode tokens in /app/frontend/src/index.css with the semantic tokens above; keep .dark tokens aligned (or make :root already dark and keep .dark identical).",
      "Remove or neutralize centered App header styles in App.css; do not keep align-items/justify-content centering for entire app.",
      "Use shadcn/ui components as primitives; wrap them with glass utility classes rather than rewriting from scratch.",
      "Add data-testid to every interactive/control and key info label per sections above (kebab-case)."
    ],
    "app_shell_structure": [
      "Layout: Sidebar + Topbar + Content area.",
      "Main dashboard default view: Kanban board per brand.",
      "Lead detail: resizable two-pane with timeline and AI panel."
    ],
    "testing_hooks": [
      "Standardize test ids: page roots ('dashboard-page'), primary actions ('lead-create-button'), and dynamic items ('kanban-lead-card-${id}')."
    ]
  },
  "append_general_ui_ux_design_guidelines": "<General UI UX Design Guidelines>  \n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
