# CityU Past Papers

A web page that finds which years a CityU course has past exam papers for, by course code, course name or JUPAS code. It
works in any current browser on Windows, macOS, Linux, Android and iOS, with nothing to install.

The page on the web only searches. To download papers, [run it on your own computer](#run-it-on-your-own-computer) and
sign in with your CityU account.

**English** · [繁體中文](README_zh_Hant.md)

## Use

1. Type a course code, a word from its name, or a JUPAS code, e.g. `MA1200`, `calculus` or `JS1204`. The list under the
   box shows what matches and the years it has papers from. Courses that no current curriculum has are listed by code only.
   - Enter, or a click on a row, searches. `MA12` finds every course starting with MA12, and `*` finds every course.
   - Tab fills in the code in grey, ready for you to type another. The arrow keys choose a different row.
   - A JUPAS code finds every course of the programme's four years. Those with papers come first.
2. On the web, the page shows which years have papers. On your own computer, tick the years you want, a whole course, or
   everything with the top checkbox. Ticks stay while you search for other courses.
3. Press **Download**. One paper is saved as a PDF, several as a ZIP with a folder for each course, each named like
   `LW2903 2025-2026 Semester A Exam Question.pdf`. Keep the page open until it says Saved. Anything that could not be
   fetched is listed there.

What has been saved is unticked, so if a download fails or the sign-in ends half way, press Download again for the rest.
Years you have downloaded turn dark blue. The page remembers them in your browser only.

You can bookmark a search, or send its address to someone else: it ends in, for example, `?courses=MA1200,CS2115`.

## Run it on your own computer

> [!WARNING]
> The library's [conditions of use](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm) forbid systematic or
> excessive downloading, by hand or by program, and it can suspend your remote access. No delay or setting here makes a
> large download allowed. Take only the papers you need, and ask the library when you are not sure.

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

2. Get this project, with [Git](https://git-scm.com) or with **Code**, **Download ZIP** on GitHub:

   ```sh
   git clone https://github.com/ShingWong08/cityu-past-paper.git
   ```

3. In the project folder, run:

   ```sh
   deno task start
   ```

   With Node.js, run `node local.mjs` instead.

The page opens at <http://localhost/> (port 80). Other devices on the same local network can open the LAN address printed
when it starts (for example `http://10.0.0.100/`). Port 80 may need Windows Firewall approval on private networks, or
`sudo` on macOS and Linux.

On the computer running the server, press **Sign in**, then **Sign in at CityU**: CityU's own page opens in a new window.
Sign in there, and the window closes by itself. Then tick what you want and press **Download**. Other devices on the local
network can search, or paste a library cookie to download.

To copy the cookie, sign in at the library from the link in the form, press F12 on its page, open **Application**
(**Storage** in Firefox and Safari), then **Cookies**, and copy the value of `ezproxy`. Anyone with it can use the library
as you, so give it to nobody.

The program never sees your password. It takes only the library's cookie, which stays in your browser, and deletes the
window's data afterwards. It asks the library only when you sign in or download, and its requests say that they come from a
program. Only devices on your local network can open the page. Press Ctrl+C in the terminal to stop it.

## Publish it on GitHub Pages

1. Push this folder to a GitHub repository, on the branch `main`.
2. In the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Publish**, and press **Run workflow**. The page's address shows when it finishes.

Only the folder `page` is published, so nothing for signing in or downloading is on the web. After that, every push publishes
the page again. To look at it on your own computer, open `page/index.html`.

## Keep it up to date

The library's catalogue does not let other sites' pages read it, so the page has a copy, `page/catalogue.js`. The date of
the copy is at the top of the page.

Once the page is published, GitHub checks the catalogue on the 1st, 11th and 21st of each month. When the library has new
papers, **New papers** appears at the top of the page: press it to see them. On your own computer they are already ticked,
after a `git pull`. The check reads only the public catalogue and needs no sign-in, so it cannot download the papers. If it fails, GitHub sends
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
| `page/search.html`, `page/style.css`, `page/app.js` | The course finder. |
| `local.mjs`, `deno.json` | The site on your own computer: it serves `page`, adds what is in `local`, and fetches papers from the library. |
| `local/` | Signing in and downloading: the parts of the page, `download.js`, `library.js` for the lists and papers, and `zip.js` for the ZIP. It is not published. |
| `page/motion.js`                                    | Shared button motion and page transitions used by both `index.html` and `search.html`. Springs and ideas come from [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT). With "reduce motion" on in your system, nothing moves. |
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
