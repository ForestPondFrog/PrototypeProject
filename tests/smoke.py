"""Run against a local static server. The virtual clock avoids real-time waits."""
from datetime import datetime, timezone
from shutil import which

from playwright.sync_api import expect, sync_playwright


def check_app(page):
    errors = []
    page.on("pageerror", lambda err: errors.append(err))
    page.clock.install(time=datetime(2026, 1, 1, 8, 58, 30, tzinfo=timezone.utc))
    page.goto("http://127.0.0.1:3000/")
    page.clock.pause_at(datetime(2026, 1, 1, 8, 59, tzinfo=timezone.utc))

    def click(action):
        page.locator(f'[data-action="{action}"]').first.click()

    def contains(selector, text):
        expect(page.locator(selector)).to_contain_text(text)

    for width in [1440, 980, 800, 680, 320, 390]:
        page.set_viewport_size({"width": width, "height": 810})
        assert page.evaluate("document.body.scrollWidth") <= width

    click("reminders")
    with page.expect_download() as download:
        click("calendar")
    calendar = download.value.path().read_text()
    assert calendar.count("BEGIN:VEVENT") == 3
    assert calendar.count("RRULE:FREQ=DAILY") == 3
    for hour in ["09", "13", "17"]:
        assert f"DTSTART:20260101T{hour}0000" in calendar

    submit = page.locator("form button[type=submit]")
    page.locator("input[type=time]").fill("21:00")
    submit.click()
    contains("#times", "earlier")
    page.locator("input[type=time]").fill("09:00")
    submit.click()
    page.reload()
    contains("#schedule", "9:00 AM")
    page.clock.fast_forward(61000)
    expect(page.locator("#notice")).to_be_visible()
    click("practice")
    click("begin")
    contains("#phase", "Squeeze")
    page.clock.fast_forward(3100)
    contains("#phase", "Relax")
    click("pause")
    page.clock.fast_forward(61000)
    contains("#phase", "Paused")
    click("pause")
    page.clock.fast_forward(3100)
    contains("#rep", "Rep 2 of 10")
    click("close")
    contains("#level", "0 / 100")

    click("goal")
    page.locator("select[name=goal]").select_option("1")
    submit.click()
    for i in range(5):
        click("start")
        click("begin")
        for j in range(10):
            contains("#phase", "Squeeze")
            contains("#rep", f"Rep {j+1} of 10")
            page.clock.fast_forward(3000)
            contains("#phase", "Relax")
            page.clock.fast_forward(3000)
        contains("#title", "complete")
        contains("#panel", "goal reached")
        if i == 4:
            contains("#panel", "Level up")
        click("close")
        page.clock.fast_forward(86400000)
        contains("#count", "0 / 1 session")

    page.reload()
    contains("#level", "Sprout")
    click("progress")
    contains("#panel", "100 XP")
    page.keyboard.press("Escape")
    click("reminders")
    page.locator("input[name=enabled]").uncheck()
    submit.click()
    contains("#schedule", "Set reminders")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=which("chromium"))
        check_app(browser.new_page(timezone_id="UTC"))
        browser.close()
        print("PregnancyHealth smoke checks passed.")
