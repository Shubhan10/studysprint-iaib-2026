# StudySprint — Smart Study Planner

**Live App:** [https://studysprint-smart-study-planner-1.ai.studio](https://studysprint-smart-study-planner-1.ai.studio)  
**Event:** IAIB 2026 — BUILD (Education)

StudySprint is a zero-auth, browser-based study planner that helps students log daily study sessions, spot neglected or low-confidence subjects, and stay on track toward a weekly study-hours goal. All data is stored locally in the browser (`localStorage`), with no login, no backend server, and no API keys required.

---

## Features

### Mandatory Features (F1–F6)
- **F1 — Add a Study Session (with Validation):** Log Date, Subject (presets + custom subject), Topic/Notes, Minutes studied (`1–1440`), and Confidence rating (`1–5`). Blocks blank fields, zero/negative/non-integer minutes, impossible calendar dates, and future dates with clear inline error messages.
- **F2 — Saved History & Browser Persistence:** Displays all saved records newest-first. Data persists in browser `localStorage` across page refreshes and browser restarts. Pre-loaded with purely fictional sample data anchored dynamically to today's local date.
- **F3 — Edit & Delete with Instant Reactivity:** Edit any session with full validation or delete it with a one-tap **Undo** toast. Dashboard totals, charts, weakest subject, progress bar, and smart alerts update immediately.
- **F4 — Filter & Search:** Live search across Subject and Topic, filter by specific Subject, filter by custom From/To date range (with inline validation), or use quick-range presets (`All Time`, `Last 7 Days`, `Last 30 Days`).
- **F5 — Weekly Goal & Interactive Dashboard:**
  - Editable weekly study-hours target (`0.5–168` hrs).
  - Total hours studied in the **last 7 days** (today + 6 prior calendar days).
  - Interactive **Study Time per Subject** bar chart (`Last 7 Days` and `All Time` views).
  - **Weakest Subject** card based on lowest confidence, with a one-tap **Log Revision** shortcut.
  - Visual progress bar toward the weekly goal.
- **F6 — Dynamic Smart Alerts:**
  - **Inactivity Alert (Date-Based):** Flags any subject not studied for 3+ days (e.g., *"You haven’t studied Science for 3 days. Time to revise it!"*) and clears immediately when a recent session is logged.
  - **Weekly Goal Alert:** Calculates remaining hours needed for the current 7-day window (e.g., *"You’re 7 hours short of this week’s target."*) and switches to a completion message when achieved.
  - **Low-Confidence Nudge:** Highlights subjects with low average confidence (`<= 2/5`).

### Bonus Features
- **Floating Voice Study Mascot (SprintBuddy):** A draggable, animated study buddy that glides across the screen, speaks live status and friendly-strict guidance using the browser's Web Speech API, parses spoken/typed study logs into the pre-filled Log Session form for student approval, quizzes students on recently logged sessions, and runs a **Daily Memory Challenge** based on past logs.
- **Focus Timer:** Built-in Pomodoro (`25m`), Deep Work (`45m`), Quick Sprint (`15m`), and Count-Up Stopwatch with a **Finish & Log Session** button.
- **Study Streak Counter:** Tracks consecutive days with logged study sessions.
- **Exam Countdown Tracker:** Add and track upcoming exams sorted soonest-first.

---

## Tech Stack, AI Tools & Libraries Used

### AI Tools & App Builders
- **Google AI Studio (Build Mode):** Used to generate, iterate on, and host the web application.
- **Gemini:** Used for planning, prompt engineering, QA checklists, and documentation.

### Frontend & UI Libraries
- **React (`^19.0.1`) & React DOM (`^19.0.1`):** UI component architecture.
- **TypeScript (`^7.0.2`):** Static typing across state, analytics, and validation logic.
- **Vite (`^8.3.0`) & `@vitejs/plugin-react` (`^6.1.1`):** Development server and production bundler.
- **Tailwind CSS (`^4.3.3`) & `@tailwindcss/vite` (`^4.3.3`):** Utility-first responsive styling.
- **Recharts (`^3.11.3`):** Responsive interactive subject bar charts.
- **Lucide React (`^0.546.0`):** Crisp UI icons.
- **Motion (`^12.23.24`):** Smooth UI and mascot animations.
- **Google Fonts:** `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono`.
- **Browser APIs:** `localStorage` for offline persistence and the **Web Speech API** (`speechSynthesis` & `SpeechRecognition`) for voice interaction.

*(Note: `package.json` also includes default AI Studio template packages such as `express`, `dotenv`, and `@google/genai`; however, StudySprint runs client-side in the browser with no backend server, login, or API keys.)*

---

## Screenshots

> *(Make sure your image filenames inside the `screenshots/` folder match the names below.)*

| Desktop Dashboard |
| :---: | :---: |
| ![Desktop Dashboard]
(Screenshot (51).png) 
(Screenshot (52).png)
(Screenshot (53).png)
(Screenshot (54).png)
(Screenshot (55).png)
(Screenshot (56).png)
(Screenshot (57).png ) | 

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the development server (runs on http://localhost:3000)
npm run dev

# 3. Build for production
npm run build
