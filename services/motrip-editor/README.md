# Motrip editor

Run with Node 20 and sharp 0.34.5. Supply the site font subsets for Manrope and Unbounded as fonts/*.woff2 and run python3 build-fonts.py with fonttools and Brotli to create glyphs.json. Keep generated assets and bot data outside Git. Run node --test deals.test.mjs before restarting the service.

The service reads config.json (owner-independent channel, channelId and username), queue.json and state.json (pre-authorized numeric owner, posts, offset) from its private state directory. Use systemd LoadCredential for the token. Never run two pollers on one token.

Daily searches follow three Thursdays over three consecutive weeks. The first valid price of the Moscow calendar day is saved in prices.json, retained for fourteen days plus today. No interpolation. Prices are minima for the same hotel, dates, occupancy, departure and board, with no guarantee of identical flights or room type.

Gallery drafts verify the partner hotel page against the package and family before preview. Optional gallery-order.json maps hotel IDs to preferred image IDs from that hotel. Keep this local. A single cover is used if no extra images load. Only the owner sees the review controls. An approved album reuses the Telegram file IDs and caption from the private preview.

Owner-only desk commands: /week suggests seven Moscow dates, /stock shows paginated drafts, /draft accepts a plain text post, /pulse calculates a dated median by destination from today's first observations. A pulse requires six comparable hotels per destination and expires at Moscow midnight. The week is a suggestion only. No timer publishes anything. The optional private library.json follows queue.json with unique IDs, title and kind (guide, poll, game, budget, hotel, putesha, story). Keep author content and the library outside Git.

The owner-only /news briefing reads five public Telegram previews at 09:00 and 16:00 Moscow (catch-up until 22:00). /news_off and /news_on control this module. /pause also pauses it. At most one private briefing per day carries up to two rule-based drafts. A partial fetch is labeled. All feeds unavailable triggers an hourly retry. A failed private notification remains available via /news. Counts cover visible filtered items only. Source posts expire after 48 hours. No automatic channel delivery. Check the quoted headline and facts before approval.
