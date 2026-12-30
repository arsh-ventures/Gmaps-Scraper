<p align="center">
  <img src="images/banner.jpg" alt="Gmaps Scraper: scroll Google Maps, watch the leads arrive one by one, export them to CSV" width="100%">
</p>

<h1 align="center">Gmaps Scraper</h1>

<p align="center">
  <b>Turn a Google Maps search into a clean list of business leads.</b><br>
  You scroll. It collects. You download the CSV.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-3.1.1-006a60" alt="Version 3.1.1">
  <img src="https://img.shields.io/badge/works%20on-Google%20Maps-006a60" alt="Works on Google Maps">
  <img src="https://img.shields.io/badge/API%20key-not%20needed-006a60" alt="No API key needed">
</p>

<p align="center">
  <a href="https://github.com/arsh-ventures/Gmaps-Scraper/raw/main/download/Gmaps-Scraper-v3.1.1.zip"><b>⬇ Download the extension (ZIP)</b></a>
  &nbsp;·&nbsp; <a href="#install">Install</a>
  &nbsp;·&nbsp; <a href="#what-it-collects">What it collects</a>
  &nbsp;·&nbsp; <a href="#features">Features</a>
  &nbsp;·&nbsp; <a href="#questions">Questions</a>
</p>

---

## What it does

Gmaps Scraper is a browser extension. You search for something in Google Maps, such as "dentist in Pune". Then you scroll the results. The extension saves each business as it appears: name, phone number, address, website, email and more.

When you have enough, click one button and get a CSV file. It opens in Excel or Google Sheets.

> **It works on Google Maps only.** It does not work on Bing Maps, Apple Maps or any other map site.

## See it

| Ready to start | Collecting live |
|:---:|:---:|
| ![The empty popup with a Start button](images/1-ready.png) | ![The popup with a LIVE badge and new rows arriving](images/2-live.png) |
| **Finished, ready to export** | **Dark mode** |
| ![The popup after Stop, with the leads saved](images/3-finished.png) | ![The popup in dark mode](images/4-dark-mode.png) |

<sub>These are real pictures of the extension. The businesses in them are made up.</sub>

## What it collects

| Column | What you get | Where it comes from | In the popup | In the CSV |
|---|---|---|:---:|:---:|
| **Name** | The business name | Google Maps | ✓ | ✓ |
| **Phone no.** | The phone number, with country code when Google gives it | Google Maps | ✓ | ✓ |
| **Address** | The full address, not only the street | Google Maps | ✓ | ✓ |
| **Email** | Up to 3 public email addresses | The business's own website | ✓ | ✓ |
| **Website** | The link to the business website | Google Maps | ✓ | ✓ |
| **Category** | The type of business, such as "Bakery" | Google Maps | ✓ | ✓ |
| **Rating** | The star rating | Google Maps | ✓ | ✓ |
| **Reviews** | The number of reviews | Google Maps | ✓ | ✓ |
| **Maps link** | A link that opens the business in Google Maps | Built from the place ID | Click the name | ✓ |

If a business does not publish something, that cell stays empty. The extension never guesses.

## Install

It takes about one minute.

1. **[Download the ZIP](https://github.com/arsh-ventures/Gmaps-Scraper/raw/main/download/Gmaps-Scraper-v3.1.1.zip)** and unzip it.
2. Move the `gmaps-scraper` folder to a safe place, such as `Documents`. **Do not delete this folder later.** The browser runs the extension from it.
3. Open `chrome://extensions` in your browser. In Vivaldi, open `vivaldi://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and select the `gmaps-scraper` folder.
6. Pin the extension, so its icon is always in view.

**You need** Chrome 123 or newer, or a browser built on it, such as Vivaldi, Edge or Brave. The automatic tests run in Chromium.

## Use it

1. Open [Google Maps](https://www.google.com/maps) and search, for example "cafe in Austin".
2. Click the extension icon, then click **Start**.
3. Scroll the results list **with your mouse wheel**. Leads appear in the popup, one by one.
4. Click **Export CSV** when you are done.

**Want 500 or 1,000 leads?** Google Maps shows only about 120 results per search. So search area by area: "cafe downtown Austin", then "cafe east Austin", and so on. All leads go into the same list, and repeats are removed.

## Features

### Collecting

- **Live, one by one.** Each business appears in the popup as you scroll past it, in the same order as in Google Maps.
- **Catches what is already loaded.** If you scroll first and click Start later, the results on the page are still collected.
- **No repeats.** Each business is saved once, even if it shows up in several searches.
- **Many searches, one list.** Start a new search and keep going. Your old leads stay.
- **Keeps working when the popup closes.** Click anywhere you like. Scrolling still collects leads.
- **Count on the icon.** The toolbar icon shows how many leads you have, even with the popup closed.
- **Only the tab you choose.** Start picks up the loaded results of the tab you are in, not old results from other Maps tabs.

### Emails

- **Finds emails for you.** It opens each business website in the background and looks for a public email. If the home page has none, it checks up to two contact or about pages.
- **Does not slow you down.** Leads appear first. Emails fill in after.
- **Picks the right email.** An email on the business's own domain wins over others, such as the web designer's.
- **Reads hidden emails.** It can read emails that Cloudflare hides from simple tools.
- **Filters junk.** It ignores image names, font names and sample emails that only look real.
- **Skips big platforms.** It does not check sites such as Facebook, Yelp or Justdial, because they show their own email, not the business's.
- **Tries again.** If a website is down, you see "Site unreachable". The next Start tries it again.

### Your list

- **Live totals.** See how many leads, phones, emails and websites you have.
- **"NEW" line.** The latest business is always shown above the table.
- **All columns fit.** You never need to scroll sideways.
- **Click to open.** Click a name to open it in Google Maps. Click a website to visit it.
- **Saved automatically.** Your leads are still there after you close the browser.
- **Safe Clear button.** It asks once before it deletes your list.

### Export

- **One-click CSV.** All leads and all nine columns in one file.
- **Works with any language.** Names and addresses in other scripts stay readable in Excel.
- **Safe to open.** Text that could run as an Excel formula is made harmless.

### Design

- **Clean Material look** in teal.
- **Light and dark mode.** It follows your computer's setting.
- **Honest warnings.** If Google stops sending full details, the popup says "Limited data".

## How it works

1. When you scroll, Google Maps downloads the next set of results. That data already holds the name, phone, address, website, category and rating.
2. The extension reads a copy of that data inside your browser. Each value comes from its own fixed place, so a phone number cannot land in the address column.
3. As each card shows up on your screen, its row is added to your list.
4. If the data is missing, the extension reads the text on the card instead.
5. For businesses with a website, it visits the site and looks for a public email, up to 10 sites at a time.

No Google API, no API key, no account and no cost.

## Privacy

- Your leads stay in your browser. There is no server, no tracking and no sign-up.
- The extension contacts only the business websites in your list, to look for emails. Those sites see a normal visit from your internet address, without your cookies.
- The browser says the extension can "read and change data on all websites". It needs this only to look for emails, because a business website can be on any domain.

## Limits

- **About 120 results per search.** This is Google's limit, not ours.
- **Not every business has an email.** Many have no website, or do not show an email on it. Some sites load it in a way the extension cannot see.
- **Check emails before you use them.** If the domain does not match the business, it may belong to someone else.
- **Very fast scrolling** can make Google ask if you are a robot. Slow down if that happens.
- **Google can change its site.** If that breaks something, the extension needs an update.
- **It runs on `google.com/maps`**, not on country addresses such as `google.co.in/maps`.

## Questions

**The browser says "File could not be accessed".**<br>
The extension folder was moved or deleted. Put it back in the same place and click the reload icon on the extensions page.

**Nothing happens after I click Start.**<br>
Make sure you are on `google.com/maps` and a results list is showing. Then reload the page and try again.

**The popup closed.**<br>
That happens when you click outside it. Collecting goes on. Click the icon to see your list again.

**How do I update?**<br>
Export your leads first. Then replace the files in the same folder and click the reload icon on the extensions page. Do not remove the extension: that deletes your saved leads.

**Some emails say "Checking…".**<br>
The extension is still visiting those websites. Wait for it to finish before you export.

## What is in this repo

| Folder | What it holds |
|---|---|
| [`gmaps-scraper`](gmaps-scraper) | The extension itself |
| [`download`](download) | The ready-to-use ZIP file |
| [`images`](images) | The pictures on this page |
| [`tests`](tests) | Automatic tests, for developers |

<details>
<summary><b>For developers: run the tests</b></summary>

<br>

You need Node.js 20 or newer and `openssl`. The tests use a fake Google Maps page, so they never contact Google.

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
node tests/unit.js && node tests/e2e.js && node tests/speed.js
```

There is no build step. The extension is plain JavaScript, HTML and CSS.

</details>

## Use it fairly

Google's terms restrict automated collection of Maps content. Many countries also have rules about contacting people and storing their data. You are responsible for how you use this tool and the leads you collect.

This project is not made by, linked to or approved by Google. "Google Maps" is a trademark of Google LLC.

## License

[MIT](LICENSE). You can use, change and share this project for free, also in paid work. Keep the license text with it. It comes with no warranty.
