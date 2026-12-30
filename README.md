# CityU Past Papers

A web page that finds which years a CityU course has past exam papers for, by course code, course name or JUPAS code, and
downloads them. It works in any current browser on Windows, macOS, Linux, Android and iOS, with
nothing to install. Searching works for everyone; downloading needs a relay, either your own or one that the site's owner shares.

On a computer you can also [run it yourself](#run-it-on-your-own-computer): then you sign in with your CityU account, and
need no relay and no cookie.

**English** · [繁體中文](README_zh_Hant.md)

## Use

1. Type a course code, a word from its name, or a JUPAS code, e.g. `MA1200`, `calculus` or `JS1204`. The list under the
   box shows what matches and the years it has papers from. Courses that no current curriculum has are listed by code only.
   - Enter, or a click on a row, searches. `MA12` finds every course starting with MA12, and `*` finds every course.
   - Tab fills in the code in grey, ready for you to type another. The arrow keys choose a different row.
   - A JUPAS code finds every course of the programme's four years. Those with papers come first.
2. Tick the years you want, a whole course, or everything with the top checkbox. Ticks stay while you search for other
   courses.
3. Press **Download**. One paper is saved as a PDF, several as a ZIP with a folder for each course, each named like `LW2903 2025-2026 Semester A Exam Question.pdf`. Keep the page open until
   it says Saved. Anything that could not be fetched is listed there.

One download takes up to 300 years of papers. What has been saved is unticked, so if a download fails or the cookie ends
half way, press Download again for the rest.

Years you have downloaded turn dark blue. The page remembers them in your browser only.

You can bookmark a search, or send its address to someone else: it ends in, for example, `?courses=MA1200,CS2115`.

## Run it on your own computer

Works on Windows, macOS and Linux. It needs [Deno](https://deno.com) 2.5 or newer, or [Node.js](https://nodejs.org) 22 or
newer, and Chrome or Edge for signing in (Brave and Chromium also work on macOS and Linux).

1. Install Deno.

   Windows (PowerShell):

   ```powershell
   irm https://deno.land/install.ps1 | iex
   ```

   macOS and Linux:

   ```sh
   curl -fsSL https://deno.land/install.sh | sh
   ```

2. Get this project with `git clone`, or with **Code**, **Download ZIP** on GitHub.
3. In the project folder, run:

   ```sh
   deno task start
   ```

   With Node.js, run `node local.mjs` instead.

The page opens at <http://localhost/> (port 80). Other devices on the same local network can open the LAN address printed
when it starts (for example `http://10.0.0.100/`). Port 80 may need Windows Firewall approval on private networks, or
`sudo` on macOS and Linux.

On the computer running the server, press **Sign in**, then **Sign in at CityU**: CityU's own page opens in a new window.
Sign in there, and the window closes by itself. Other devices on the local network can search directly, or paste a library
cookie to download. Then tick what you want and press **Download**.

The program never sees your password. It takes only the library's cookie, which stays in your browser, and deletes the
window's data afterwards. Only devices on your local network can open the page. Press Ctrl+C in the terminal to stop it.

## Sign in to download

A browser does not let a web page read the library's papers or send its cookie, so a small program on
[Cloudflare Workers](https://workers.cloudflare.com), the relay, does it. **Sign in** on the page offers two:

- **Shared relay**: the site's owner runs it. You only need its password from them. It shows when the owner has set one.
- **My own relay**: runs in your own Cloudflare account, for free. Press **Deploy to Cloudflare**, sign in to Cloudflare and
  GitHub, and choose a `RELAY_PASSWORD` of 12 or more letters and digits when it asks. Do not use your CityU password. Then
  paste the relay's address, `https://….workers.dev`, into the page. Without a GitHub account, create a Worker by hand, paste
  `relay/worker.js` into it, and add `RELAY_PASSWORD` as a secret in its settings.

Both need your **library cookie**: sign in at the library from the link, press F12 on its page, open **Application**
(**Storage** in Firefox and Safari), then **Cookies**, and copy the value of `ezproxy`. Phones have no F12, so copy it on a
computer and send it to yourself privately.

The password is asked for once on each device. When the cookie ends, the page asks only for a new cookie.

The page keeps these in your browser until you press **Sign out**.

> [!WARNING]
> Anyone with the cookie can use the library as you, and it passes through the Cloudflare account that the relay runs in.
> This relay keeps and logs nothing and fetches only exam papers, but with a shared relay you have to take its owner's word
> for that. When in doubt, use your own.

## Settings

`page/settings.js` has what the site's owner can change:

| Setting       | What it does                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `sharedRelay` | The address of the relay you share. Empty, the page offers only people's own relays.                                               |
| `repository`  | Where **Deploy to Cloudflare** copies the relay from. Empty, it is found by itself on GitHub Pages. The repository must be public. |

Everyone can read this file, so never put the password or a cookie in it. Give the password only to people you know, and
tell them that their sign-ins pass through your account. To shut them out, change `RELAY_PASSWORD` in Cloudflare.

## Publish it on GitHub Pages

1. Push this folder to a GitHub repository, on the branch `main`.
2. In the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Publish**, and press **Run workflow**. The page's address shows when it finishes.

After that, every push publishes the page again. To look at it on your own computer, open `page/index.html`.

## Keep it up to date

The library's catalogue does not let other sites' pages read it, so the page has a copy, `page/catalogue.js`. The date of
the copy is at the top of the page.

Once the page is published, GitHub checks the catalogue on the 1st, 11th and 21st of each month. When the library has new
papers, **New papers** appears at the top of the page: press it to see them, already ticked, then press Download. The check
reads only the public catalogue and needs no sign-in, so it cannot download the papers by itself. If it fails, GitHub sends
you a mail and the page stays as it is.

Each check is committed to the repository, so run `git pull` before you push changes of your own.

To update the copy yourself, run this with [Node.js](https://nodejs.org) 20 or newer:

```sh
node update.mjs
```

## JUPAS codes

`page/programmes.js` has the courses of all 60 CityU programmes on JUPAS. They come from the Undergraduate Catalogue
2026/27 and, for JS1204, JS1205 and JS1218, from the departments' own pages; each programme names its pages as `sources`.
It does not update itself.

- When students choose a major after they are admitted, as in JS1070 or JS1217, the list has the courses of every major they
  can choose.
- JS1063 is new and not in the catalogue yet. Its list has only the core courses its leaflet names. The leaflet gives titles
  without codes, so the codes are those of the same titles in JS1061 and JS1204.
- Gateway Education electives are left out: students choose them from the whole university.
- Students of an earlier intake may follow a different curriculum.

## Files

| File                                                | What it does                                                                                                                                                                                                                                    |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page/index.html`, `page/home.css`, `page/home.js`  | The home page, with the Liquid Glass search bar that jumps to `search.html`.                                                                                                                                                                    |
| `page/glass.js`                                     | The WebGL2 Liquid Glass engine for the home page, taken from [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT). Falls back to plain frosted CSS without WebGL2.                                                              |
| `page/theme.js`                                     | Switches and saves light and dark themes across both pages.                                                                                                                                                                                     |
| `page/search.html`, `page/style.css`, `page/app.js` | The course finder and downloader page.                                                                                                                                                                                                          |
| `page/library.js`                                   | Fetches lists and papers through the relay.                                                                                                                                                                                                     |
| `page/zip.js`                                       | Writes the ZIP. It needs no other package.                                                                                                                                                                                                      |
| `local.mjs`, `deno.json`                            | The site on your own computer, with the CityU sign-in.                                                                                                                                                                                          |
| `page/motion.js`                                    | Shared button motion and page transitions used by both `index.html` and `search.html`. Springs and ideas come from [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT). With "reduce motion" on in your system, nothing moves. |
| `page/settings.js`                                  | What the site's owner can change.                                                                                                                                                                                                               |
| `relay/`                                            | The relay for Cloudflare Workers, which the deploy button copies. It is not published with the page.                                                                                                                                            |
| `page/catalogue.js`                                 | Which courses have papers in which year, written by `update.mjs`.                                                                                                                                                                               |
| `page/programmes.js`                                | The JUPAS programmes and their courses.                                                                                                                                                                                                         |
| `update.mjs`                                        | Reads the library's Primo catalogue, and notes what is new.                                                                                                                                                                                     |
| `.github/workflows/pages.yml`                       | Publishes the page, and checks for new papers every ten days.                                                                                                                                                                                   |

## Notes

This is not an official CityU website. The papers belong to City University of Hong Kong and stay on the library's site,
for its students and staff. Use them for your own revision, and do not upload them anywhere.
The library's [conditions of use](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm) for its e-resources forbid
systematic or excessive downloading, by hand or by program, so download only what you need.

The design follows the Atelier theme of [Hallmark](https://github.com/Nutlope/hallmark), MIT licensed. The fonts are from
Google Fonts: Newsreader for titles, Google Sans Flex for text, Poppins for buttons, Hanken Grotesk for the search box, and
Google Sans Code for codes and years.

## License

[MIT](LICENSE). It covers this code only, not the papers. Third-party license notices (Liquid Glass UI, Hallmark, and Google Fonts) are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
