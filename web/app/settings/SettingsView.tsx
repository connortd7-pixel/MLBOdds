"use client";

import { THEMES, useTheme } from "../components/theme";
import { BOOKMAKERS, bookLabel } from "../lib/books";

const BOOK_LIST = (() => {
  const names = BOOKMAKERS.map(bookLabel);
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
})();

export default function SettingsView() {
  const [theme, setTheme] = useTheme();

  return (
    <main className="page settings">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Appearance</h2>
        </div>
        <div className="panel settings-list" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <label key={t.value} className="settings-row">
              <input
                type="radio"
                name="theme"
                value={t.value}
                checked={theme === t.value}
                onChange={() => setTheme(t.value)}
              />
              <span className="settings-icon">{t.icon}</span>
              <span className="settings-text">
                <span className="settings-label">{t.label}</span>
                <span className="settings-desc">{t.description}</span>
              </span>
              <svg className="settings-check" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 9.5 7.5 13 14 5.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </label>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">About</h2>
        </div>
        <div className="panel settings-list">
          <div className="settings-row static">
            <span className="settings-text">
              <span className="settings-label">Odds</span>
              <span className="settings-desc">
                {`From The Odds API, fetched daily at 10 AM ET: ${BOOK_LIST}.`}
              </span>
            </span>
          </div>
          <div className="settings-row static">
            <span className="settings-text">
              <span className="settings-label">Scores</span>
              <span className="settings-desc">From MLB&apos;s Stats API, recorded the morning after each game.</span>
            </span>
          </div>
          <div className="settings-row static">
            <span className="settings-text">
              <span className="settings-label">Add to your home screen</span>
              <span className="settings-desc">
                iPhone: Share → Add to Home Screen. Android: menu → Install app. It opens like an app.
              </span>
            </span>
          </div>
          <div className="settings-row static">
            <span className="settings-text">
              <span className="settings-label">Not betting advice</span>
              <span className="settings-desc">Linewatch is for research and entertainment. Past results don&apos;t predict future ones.</span>
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
