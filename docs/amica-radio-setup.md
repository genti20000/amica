# AMICA Radio setup

The radio page and homepage player share public/radio/config.json. No audio is included or autoplayed. Initially enabled is false and streamUrl is null. This is deliberate.

1. Obtain permission and licences covering the online broadcast, territory and recordings. Venue-only licences are not sufficient by themselves. Confirm DJ consent and avoid recording customers or ambient microphones.
2. Use a radio host supporting a secure direct MP3 or AAC stream and scheduled AutoDJ. Connect a dedicated line-level DJ mixer/USB audio interface using a supported encoder. Configure approved music and a fallback playlist at the host.
3. In public/radio/config.json set enabled to true, set streamUrl to the host's HTTPS direct audio URL (not a webpage, HLS manifest or credentials), and change programme text to accurate station information. Keep DJ source credentials out of public files.
4. Test playback on iOS, Android, Chrome and Safari, pause/stop, connection errors and mobile data. No LIVE claim is shown until a listener has actually begun playback; the player says Listening to AMICA Radio, not that a DJ is currently live.
5. Once the service is genuinely launched, remove noindex from public/radio/index.html and add https://www.amicasoho.com/radio to public/sitemap.xml. This avoids indexing an incomplete service. Existing pages and sitemap are unchanged until launch.

Radio.co is one possible provider; hosting does not include music licences. Mixcloud live audio is not embeddable on ordinary websites; confirm commercial embedding rights before using any third-party recorded show widget.
