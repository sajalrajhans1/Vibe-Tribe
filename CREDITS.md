# Credits and licences

## Room and plaza art
All isometric room renders in `public/rooms/` were generated for this project with Skycastle Studio
(model: `google/gemini-3.1-flash-image`, "Nano Banana 2"). Prompts are recorded in `design/brands/BRANDS.md`
and the generation template in `scripts/`. Backgrounds were removed with our own script
`scripts/process-room.mjs`. Raw renders are kept in `design/raw2/`.

## Demo brands
The ten demo rooms represent the projects listed in the Vibe Tribe challenge brief. Each room's billboard
(`public/brands/<slug>/board.jpg`) is a screenshot of that brand's own public landing page, and the
brand colours, mascots and logos in `design/brands/` were taken from those public pages on 5 Dec 2026,
only to represent that brand's own room. All names, logos, mascots and page content belong to their owners:

| Brand | Source |
|---|---|
| CoLateral (incl. Beam Buddy mascots) | https://colateralai.com |
| breezedeploy | https://breezedeploy.dev |
| TOMMYYIPXYZ | https://youtube.com/@TOMMYYIPXYZ |
| VITAL | https://vital-web-sigma.vercel.app |
| DollarVibeClub | https://dollarvibeclub.com |
| B2G Pomodoro | https://b2gpomodoro.me |
| NovaFront | https://novafront.cc |
| Hey Quad | https://heyquad.com |
| YipLabs.be | https://yiplabs.be |
| Vestige | https://learnvestige.app |

## Code and fonts
- Next.js, React (MIT) · pg (MIT) · sharp (Apache-2.0) · pdf-lib (MIT) · zod (MIT) · @modelcontextprotocol/sdk (MIT) · qrcode (MIT)
- Inter and JetBrains Mono via Google Fonts (SIL Open Font License 1.1)
