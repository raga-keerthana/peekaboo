# Peekaboo!

*A little game. A hidden surprise. A lovely reveal.*

Peekaboo! lets someone send a hidden message or photos as a link. The person who opens the link plays a small snake game,
and every fruit the snake eats uncovers a tile of the surprise until it is revealed in full.

## How it works
- **Sender:** writes a message, adds up to 7 images, arranges them on a square card, picks a background colour,
  difficulty (Easy / Hard) and a reveal animation, then creates a link.
- **Receiver:** meets the snake, plays the game (20 fruits = 20 tiles), and the surprise is revealed.
- **Privacy:** every surprise (text, layout and images) is deleted automatically after 7 days. Images are kept in a
  private bucket and are only shown through links that expire after one hour.

## Files
| File / folder | What it is |
|---|---|
| `index.html` | all the screens (create, link, intro, game, failure, reveal, closing) |
| `style.css` | all the styling |
| `script.js` | editor, game logic, animations, saving and opening surprises |
| `config.js` | Supabase project URL and the PUBLIC (publishable) key |
| `assets/` | mascot poses, fruits, backgrounds, decorations |
| `supabase/` | database setup (`1_setup.sql`), the function (`2_function.ts`), daily cleanup (`3_daily_cleanup.sql`) and a setup guide |

## Run it on your laptop
Open `index.html` in a browser (an internet connection is needed for fonts and for saving surprises),
or start a tiny server in this folder: `python -m http.server 8000` and visit `http://localhost:8000`.

## Set up the backend (Supabase, free)
Follow `supabase/README.md`: run the SQL, deploy the `peekaboo` function, turn off "Verify JWT" for it, and schedule the cleanup.
Then put your own Project URL and publishable key in `config.js`.

## Put the website online (Cloudflare, free)
Zip these files (`index.html`, `style.css`, `script.js`, `config.js`, `assets/`; NOT the `supabase/` folder) and upload them with
Workers & Pages -> Upload your static files. To update the site later, use "New deployment" and upload the new zip.

## Keep secret
Never put a Supabase `service_role` or secret key in any file of this project. Only the publishable key belongs in `config.js`.
