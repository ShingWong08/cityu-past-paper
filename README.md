# CityU Past Papers

A web page that finds which years a CityU course has past exam papers for, by course code, course name or JUPAS code. It
works in any current browser on Windows, macOS, Linux, Android and iOS, with nothing to install.

The page on the web only searches. [Run it on your own computer](#run-it-on-your-own-computer) and each year also opens the
library's list in your browser, where you sign in and save papers yourself. The files you save get their full names by
themselves.

**English** · [繁體中文](README_zh_Hant.md)

## Use

1. Type a course code, a word from its name, or a JUPAS code, e.g. `MA1200`, `calculus` or `JS1204`. The list under the
   box shows what matches and the years it has papers from. Courses that no current curriculum has are listed by code only.
   - Enter, or a click on a row, searches. `MA12` finds every course starting with MA12, and `*` finds every course.
   - Tab fills in the code in grey, ready for you to type another. The arrow keys choose a different row.
   - A JUPAS code finds every course of the programme's four years. Those with papers come first.
2. The page shows which years have papers. On a wide screen, several courses share a table; point at a mark to see its year.


You can bookmark a search, or send its address to someone else: it ends in, for example, `?courses=MA1200,CS2115`.

## Run it on your own computer

> [!WARNING]
> The library's [conditions of use](https://www.cityu.edu.hk/lib/eres/eres_use_restriction.htm) forbid systematic or
> excessive downloading, by hand or by program, and it can suspend your remote access. No delay or setting here makes a
> large download allowed. Take only the papers you need, and ask the library when you are not sure.

Works on Windows, macOS and Linux. It needs [Deno](https://deno.com) 2.5 or newer, or [Node.js](https://nodejs.org) 22 or
newer. Any browser will do.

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

To download a paper:

1. Press a year. The library's list opens in a new tab, at the course if your browser can find it. CityU asks you to sign in
   when it needs to.
2. Open the paper, and save it to your downloads folder as you save any file.
3. The program renames it within a second, e.g. `LW2903-2526A.pdf` to `LW2903 2025-2026 Semester A Exam Question.pdf`.
   When you go back to the page, that year is dark blue. The page remembers this in your browser only.

Your own browser does the signing in and the downloading. The program never contacts the library, and sees no password or
cookie. With Deno it is not allowed to: `deno task start` gives it port 80 and no other network access.

It renames only PDFs that are named as the library names its papers, for a course in the catalogue, also those that were in
the folder before it started. It never replaces a file: a second copy keeps its name. When there are two papers in a term, or
the term is not known, the library's name stays at the end in brackets.

If your browser saves somewhere other than `Downloads` in your home folder, set `DOWNLOADS` before you start it. In
PowerShell:

```powershell
$env:DOWNLOADS = "D:\Papers"; deno task start
```

On macOS and Linux:

```sh
DOWNLOADS=~/Papers deno task start
```

Only devices on your local network can open the page. The links work on them too, but files are renamed only on the computer
that runs the program. Press Ctrl+C in the terminal to stop it.

## Publish it on GitHub Pages

1. Push this folder to a GitHub repository, on the branch `main`.
2. In the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Publish**, and press **Run workflow**. The page's address shows when it finishes.

Only the folder `page` is published. After that, every push publishes the page again. To look at it on your own computer, open `page/index.html`.

## Keep it up to date

The library's catalogue does not let other sites' pages read it, so the page has a copy, `page/catalogue.js`. The date of
the copy is at the top of the page.

Once the page is published, GitHub checks the catalogue on the 1st, 11th and 21st of each month. When the library has new
papers, **New papers** appears at the top of the page: press it to see them. On your own computer, run `git pull`
first. The check reads only the public catalogue and needs no sign-in. If it fails, GitHub sends you a mail and the page
stays as it is.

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
| `local.mjs`, `deno.json` | The site on your own computer: it serves `page` with what is in `local`, and renames the papers you save. |
| `local/` | What is added on your own computer: `papers.js` makes the years links, and `panel.html` says how to download. It is not published. |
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
