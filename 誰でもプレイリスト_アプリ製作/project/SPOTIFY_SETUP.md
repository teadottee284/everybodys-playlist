# Spotify Web API setup

1. Create a Spotify app in the Spotify Developer Dashboard.
2. Add the exact callback URL below to the app's Redirect URIs:
   `http://127.0.0.1:3000/api/spotify/callback`
3. Add these values to `project/.env.local`:

   ```dotenv
   SPOTIFY_CLIENT_ID=your_client_id
   SPOTIFY_CLIENT_SECRET=your_client_secret
   SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback
   ```

4. Restart the Next.js dev server, open `http://127.0.0.1:3000`, then choose
   **Spotifyを接続**. Sign in as the playlist owner and approve playlist
   modification and read access (`playlist-modify-public`,
   `playlist-modify-private`, `playlist-read-private`, and
   `playlist-read-collaborative`). If the owner was connected before these
   scopes were added, use **Spotifyの権限を更新・再接続** and approve again.

The callback saves the access token, refresh token, and owner-session secret in
`project/.spotify-token.json`. That file and `.env.local` are excluded from Git.
The browser receives only an HttpOnly owner-session cookie; Spotify credentials
remain on the server. If the access token expires, the server refreshes it
automatically.

After the owner connects Spotify, participants can search and add individual
tracks without signing in to Spotify themselves. The server uses the owner's
token for those requests. Track additions are recorded in the service playlist
with the optional contributor name; duplicate tracks are skipped. Participants
submit playlist URLs as requests; they cannot import another playlist directly
from the guest page.

The owner page remains at `/`. Participants use `/guest`, which lists public
service playlists, or the per-playlist share link created from its detail
screen. Share links use a random token so private playlists are not listed on
the guest page. The guest page has no OAuth or owner-only playlist settings;
its API requests use the server-held owner token.

From a playlist's detail screen, the owner can open **追加リクエストを受け付ける**
to display a QR code and URL for `/guest/request`. Participants can submit a
playlist URL and an optional name. Requests are stored in the ignored
`project/.playlist-requests.json` file; the owner can copy URLs, mark requests
as reviewed, or delete them from the same panel. Viewing and managing requests
requires the owner's browser session.

Spotify's current Web API restricts playlist-item reads to the playlist owner
or a collaborator. A public share URL alone does not grant this app access to
another user's tracks; the owner account must be a collaborator on that source
playlist. Spotify editorial or algorithmically generated playlists may also
be unavailable through the API. The app reports Spotify's status and a
specific explanation when one of these restrictions prevents an import.

Spotify playlists created from the app are also stored in
`project/.playlist-store.json`, which is excluded from Git. The app reloads
these records from the server store so they remain available after a browser
localStorage reset. Back up this file if you need to preserve local playlist
records.

This file-based token store is intended for local development on a trusted
machine. The track-add API lets visitors modify playlists accessible to the
owner token, so do not expose this app publicly without application
authentication, rate limiting, and persistent, access-controlled server-side
storage.
