# Putting the quest online

The website needs a host that runs a Node.js server and allows WebSockets. **GitHub Pages alone will not work**, because it cannot run a server.

## Render (simplest)

1. Create a private GitHub repository and upload everything in this folder.
2. Sign in at https://render.com, choose **New > Blueprint**, and select the repository. The included `render.yaml` fills in the settings, with the Singapore region.
3. Confirm the setup. There is nothing to fill in. (Optional: to limit who can host rooms, add `FACILITATOR_PIN` later under **Environment**.)
4. When the service is live, open its `https://….onrender.com` address and host a trial room.

**Free or paid?** The free plan sleeps after 15 minutes without traffic and takes about a minute to wake. It can also restart without notice, which would lose a room in progress because free storage is temporary. It is fine for trials. For the real session, use a paid instance for that month, and add a disk with `DATA_DIR` pointing to it if you want rooms to survive a restart.

Do not redeploy during a session, and keep the service at one instance.

## Turning on AI summaries (optional)

Without this step the game still works: the facilitator writes the summary, or the canvas shows the original responses.

1. Create an account at https://platform.claude.com, add a small amount of credit, and create an API key. This is separate from a Claude chat subscription.
2. In Render, open the service, choose **Environment**, and add `ANTHROPIC_API_KEY` with the key as its value. Save, and let the service restart.
3. Never put the key in GitHub, a document or a message.

Each quest makes two short requests, or a few more if you redraft. With the default model this should cost a few US cents at most. Check with your school before sending staff responses to an outside AI service. Names are not sent.

## Updating the website

Upload the new files over the old ones in the same GitHub repository. Render then updates by itself. Never do this during a session.

## Any other host

Use Node.js 20 or newer with `npm ci --omit=dev`, then `npm start`; or build the included `Dockerfile`. Set `PUBLIC_URL` to the public address, and `TRUST_PROXY=1` if the host puts a proxy in front. Use HTTPS. Settings are listed in `.env.example`.

## Before the session

- Open the site from a **school laptop on the school network** and join a trial room with a colleague. School filters sometimes block new web addresses or WebSockets, and this is the only way to be sure.
- Check with your school whether staff names may be kept on the host you choose.
