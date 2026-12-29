# five-minutes-web

The Five Minutes app: React, built with Vite. React is the only runtime library.

## Run it

Needs Node 24 or newer. Start `five-minutes-api` first, then:

    npm ci
    npm run dev

Open http://localhost:5173, create your library, and open Magazines to choose what yours covers, then Connect Claude to create a token.

## Put it online

`npm run build` writes static files to `dist/`. Serve them over https from the same address as the API, with `/v1` passed through to it. Send the header `Content-Security-Policy: frame-ancestors 'none'` as well; the rest of the policy is built into the page.
