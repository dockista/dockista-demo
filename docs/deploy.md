# Put it online

The page is static. Copy `index.html`, `public`, `src` and `node_modules/@dockista` to any path of any web server.

GitHub Pages does it after every push to `main`, see [pages.yml](../.github/workflows/pages.yml). It needs a public repository,
and once **Settings > Pages > Source: GitHub Actions**. While the repository is private, the workflow does nothing.

A pop-out window loads the page a second time from the same origin. Do not send
`Cross-Origin-Opener-Policy: same-origin`, or the windows lose sight of each other.
