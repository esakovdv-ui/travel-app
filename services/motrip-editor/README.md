# Motrip editor

Run with Node 20 and sharp 0.34.5. Supply the site font subsets for Manrope and Unbounded as fonts/*.woff2 and run python3 build-fonts.py with fonttools and Brotli to create glyphs.json. Keep generated assets and bot data outside Git. Run node --test deals.test.mjs before restarting the service.

The service reads config.json (owner-independent channel, channelId and username), queue.json and state.json (pre-authorized numeric owner, posts, offset) from its private state directory. Use systemd LoadCredential for the token. Never run two pollers on one token.

Daily searches follow three Thursdays over three consecutive weeks. The first valid price of the Moscow calendar day is saved in prices.json, retained for fourteen days plus today. No interpolation. Prices are minima for the same hotel, dates, occupancy, departure and board, with no guarantee of identical flights or room type.

Gallery drafts verify the partner hotel page against the package and family before preview. Optional gallery-order.json maps hotel IDs to preferred image IDs from that hotel. Keep this local. A single cover is used if no extra images load. Only the owner sees the review controls. An approved album reuses the Telegram file IDs and caption from the private preview.

Owner-only desk commands: /week suggests seven Moscow dates, /stock shows paginated drafts, /draft accepts a plain text post, /pulse calculates a dated median by destination from today's first observations. A pulse requires six comparable hotels per destination and expires at Moscow midnight. The week is a suggestion only. No timer publishes anything. The optional private library.json follows queue.json with unique IDs, title and kind (guide, poll, game, budget, hotel, putesha, story). Keep author content and the library outside Git.
