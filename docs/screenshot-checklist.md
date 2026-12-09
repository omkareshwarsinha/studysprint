# Real-browser screenshot and verification checklist

This checklist separates checks already run in automated JSDOM tests from checks that require a connected real browser. Do not mark an item complete unless it was observed.

## Required viewports

- Android phone, narrow viewport, e.g. 390 × 844.
- Small phone, e.g. 320 × 568.
- Tablet, e.g. 768 × 1024.
- Laptop/desktop, e.g. 1440 × 900.

## Functional checks

1. **Add:** real date, non-blank subject, positive minutes, confidence 1–5, optional topic.
2. Reject blank subject, impossible dates, negative minutes, zero, invalid number, confidence outside 1–5.
3. **History:** newest first, multiple sessions per day, persistence after reload and browser reopening.
4. **Edit:** change every field; confirm id/createdAt preservation, statistic/chart/progress/alert recalculation.
5. **Delete:** dismiss confirmation and accept confirmation; verify all outputs.
6. **Filter:** subject, inclusive from/to, search, combined filters, clear, no matches, invalid range.
7. **Goal:** set positive weekly hours; completed, remaining, progress, target reached, no negative remaining, no division by zero.
8. **Science inactivity:** Science three calendar days inactive; add, edit, delete, or move Science; verify alert changes. Also test case-insensitive `science`.
9. **Weekly target shortfall:** verify actual last-seven-days total; verify shortfall in hours; verify target reached; verify future-dated and out-of-window sessions don't count.
10. **Rolling dates:** today + six previous; exclude day eight; exclude future; month/year; leap day; multiple sessions; no double counting.
11. **Weakest subject:** actual per-subject lowest confidence; average shown separately; tie report; no unrecorded subject; no records.
12. **Empty database** and malformed local storage.
13. **Safe rendering:** subject/topic containing `<script>`, `<img onerror=…>`, quotes, Unicode; no HTML execution.
14. **Offline:** load once; disconnect; reload; add/edit/delete local records; reconnect. Confirm all cached assets load and no external requests are required.
15. **PWA:** manifest valid; icons; install; standalone; service-worker scope under `/studysprint/` on GitHub Pages; repository-subpath assets.
16. **Console/network:** no critical errors; no external requests; no secrets.
17. **Accessibility:** keyboard, labels, focus, contrast, tap targets, screen reader; `prefers-reduced-motion`.
18. **Responsive:** no page horizontal overflow; bottom navigation; charts; tables/cards; forms.

## Screenshots

Capture genuine `dashboard.png`, `history.png`, `analytics.png`, `goals.png`, `mobile.png`, and `offline.png`. Replace the generated previews only after review. Fictional sample data only.
