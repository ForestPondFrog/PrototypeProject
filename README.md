# PregnancyHealth

A static, responsive pregnancy wellness prototype. The Today dashboard links to one guided pelvic floor exercise, daily goals, reminder settings and five progress levels. There is no build step, account or server database.

## Run and test

From the repository root run `python -m http.server 3000 --bind 127.0.0.1` and visit http://127.0.0.1:3000/. Serve the files over HTTP because browser security rules can block SVG icons on file URLs.

For the optional Chromium checks, install the Python Playwright package and Chromium with `python -m pip install playwright` and `python -m playwright install chromium`. While the server runs, execute `python tests/smoke.py` in another terminal. The test uses a virtual clock and an isolated browser profile.

## Clinical review before publication

The routine cites [MedlinePlus, Kegel exercises – self-care](https://medlineplus.gov/ency/patientinstructions/000141.htm). The prototype uses 10 repetitions with 3 seconds each for contraction and release, and a default goal of three sessions per day. The source could not be retrieved from the development environment. Verify the link, timing, technique and applicability during pregnancy with a qualified maternity or pelvic health clinician before public use.

The timer cannot detect contractions. XP reflects reaching the end of the timer. Levels do not change the routine. Goals and reminder times are preferences, not personalized treatment.

## Storage and reminders

Preferences and daily counts stay in localStorage on the current origin. Other pages served from the same origin can access this data. Clearing site data resets progress. No analytics or third-party runtime services are included.

Reminders use local time. In-app alerts require the page to be running. Optional browser notifications require permission and a compatible secure context. Browsers may suspend background tabs. Calendar export creates independent recurring events with alerts that depend on calendar settings. Remove old events in the calendar before importing a changed schedule.

## GitHub Pages

After review, push the site files to the main branch. Under repository Settings → Pages choose **Deploy from a branch**, select **main** and **/(root)**, then save. Relative paths support the repository subdirectory. The included .nojekyll file allows direct static serving.

Local assets include DM Sans and Lora under the SIL Open Font License, Lucide icons with their license, and an AI-generated illustration. See the license files in assets.
