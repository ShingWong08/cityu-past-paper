# Third-Party Licenses

This project includes or adapts code, design tokens, and fonts from the following open-source
projects.

## Liquid Glass UI (MIT License)

Used in `page/glass.js` (WebGL2 glass engine and DOM snapshot adapted from
`src/components/liquid-glass/`), and spring physics / motion ideas in `page/motion.js`,
`page/home.css`, `page/style.css`, and `page/theme.js`.

- Repository: https://github.com/bilalgursen/liquid-glass
- Upstream MIT projects credited within `engine.ts`:
  - `unzoid/liquid-glass` (frosted material)
  - `Glass-HQ/liquid-glass` (press light and drag stretch constants)
  - `iyinchao/liquid-glass-studio` (distance-field fusion)
  - `0kzh/glisse` (bezel refraction optics)

```text
MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Hallmark (MIT License)

Design inspiration for the Atelier light theme and Darkroom / Dusk dark theme palettes in
`page/home.css` and `page/style.css`.

- Repository: https://github.com/Nutlope/hallmark

```text
MIT License

Copyright (c) 2026 Hallmark contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Web Fonts (Google Fonts — SIL Open Font License 1.1)

Loaded dynamically from Google Fonts in `page/index.html` and `page/search.html` (no font
files are bundled in this repository):

- **Newsreader** — SIL OFL 1.1
- **Poppins** — SIL OFL 1.1
- **Hanken Grotesk** — SIL OFL 1.1
- **Google Sans Flex** — SIL OFL 1.1
- **Google Sans Code** — SIL OFL 1.1
