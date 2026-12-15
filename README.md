# Nuvio TorBox Live TV

A Stremio-protocol live-TV catalog addon. It reads a playlist URL that you are authorized to use; it does not provide paid-channel access or scrape broadcaster streams.

## Deploy
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Set environment variable `PLAYLIST_URL` to your licensed M3U/M3U8 playlist URL.
- After deployment, use `https://YOUR-HOST/manifest.json` as the addon URL.

## Catalogs
USA, Canada, USA News, Canada News, and separate catalogs for British Columbia, Alberta, Saskatchewan, Manitoba, Ontario, Quebec, New Brunswick, Nova Scotia, Prince Edward Island, Newfoundland and Labrador, Yukon, Northwest Territories, and Nunavut. Classification uses M3U channel names and group metadata.

Without PLAYLIST_URL the addon starts but catalogs are empty. TorBox itself is not a live IPTV playlist provider.
