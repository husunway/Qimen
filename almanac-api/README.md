# Lunar Almanac API（万年历 Web API）

A small FastAPI service that returns the 农历 almanac:
- 黄道 and 黑道 days, 建除, 二十八宿
- 宜 and 忌 (things to do or avoid), 冲 and 煞
- 吉神 and 凶煞, directions
- the twelve 时辰 hours
- traditional festivals and 节气, Buddhist, Taoist and Confucian saints' days, and statutory holidays

It is the Python port of `frontend/lib/almanac.ts` and uses the same data from 6tail's lunar library (`lunar_python`). Field names match the TypeScript types, so a frontend can switch from the in-browser library to this API without remapping.

Any number of frontends can share it: browser apps call it through CORS, and server code (Next.js route handlers or server components, Python backends) calls it with an API key.

## Two ways to run it: built in, or separate

You don't have to deploy this service. The qimen frontend already includes the same API.

| | Built in (the default) | Separate service (optional) |
|---|---|---|
| Where it runs | Inside the qimen Next.js app, at `https://<qimen site>/api/almanac/...` (`frontend/app/api/almanac/[...path]/route.ts`) | Its own Vercel project, deployed from this folder |
| Setup needed | None. It works when qimen is deployed. | Deploy this folder, then set `ALMANAC_REMOTE_URL` on qimen |
| The qimen calendar page | Computes in the browser, so it also works offline | Fetches through qimen's `/api/almanac/...`, which forwards to the service and adds the key on the server. If the service can't be reached, the page falls back to computing in the browser. |

Both versions use the same paths, fields and error codes, and return identical JSON. In the built-in version the paths start at `/api/almanac` instead of `/`; for example, `/api/almanac/v1/day/2026-12-09`. Other apps can therefore call qimen's built-in API now, and move to a separate service later by changing only the base URL.

Settings for the qimen frontend:

| Variable | Meaning |
|---|---|
| `ALMANAC_REMOTE_URL` | Not set (default): qimen serves the API itself. Set, for example to `https://almanac-api-xxx.vercel.app`: `/api/almanac/...` forwards to that service, and the calendar page uses it. The value is read at build time, so redeploy after you change it. |
| `ALMANAC_REMOTE_KEY` | The API key for that service. It stays on the server and is never sent to the browser. |
| `ALMANAC_ALLOWED_ORIGINS` | Other websites allowed to call qimen's built-in API from the browser (CORS). This works the same way as on the service. |
| `ALMANAC_TIMEZONE` | The time zone for "today". Default `Asia/Shanghai`. |

The built-in API has no API keys of its own, because qimen's own pages call it from the browser and a browser can't keep a key secret. The data is public almanac data. If you need per-consumer keys, deploy the separate service.

A Python frontend can include the API in the same way: install this package and mount the app into your own FastAPI app with `app.mount("/api/almanac", almanac.api.app)`. Or call a deployed service using the httpx example below.

## Endpoints

Interactive documentation is at `/docs`. The OpenAPI schema is at `/openapi.json`.

| Method and path | What it returns |
|---|---|
| `GET /health` | `{ ok, version }`. Never needs a key. |
| `GET /v1/today` | The day detail for today. "Today" is set by `ALMANAC_TIMEZONE`, default Asia/Shanghai. |
| `GET /v1/day/{YYYY-MM-DD}` | The day detail: 农历 date, 干支, 纳音, 宜 and 忌, 冲 and 煞, 彭祖百忌, 吉神 and 凶煞, directions, festivals, 斋日, holiday and the 12 hours. |
| `GET /v1/month/{year}/{month}?today=YYYY-MM-DD` | `{ year, month, cells }`. The cells are whole weeks starting on Monday, padded with days from the neighbouring months. |
| `GET /v1/good-days?activity=嫁娶&from=YYYY-MM-DD&days=60&huangdao=true` | Days that list the activity under 宜 and not under 忌. `days` is 1–366. |
| `GET /v1/activities` | The 28 common activities for choosing a date, with English glosses. |
| `GET /v1/glossary` | English glosses for 宜 and 忌 terms. |

Years from 1900 to 2100 are accepted, the same range as the qimen calendar. Results for a fixed date never change, so they are sent with `Cache-Control: s-maxage=31536000, immutable`, and Vercel's CDN answers repeat requests without running the function. Results that depend on "today" are cached for an hour.

## Configuration (environment variables)

| Variable | Meaning |
|---|---|
| `ALMANAC_API_KEYS` | Comma-separated keys. When set, every `/v1` request must send `X-API-Key: <key>` or `Authorization: Bearer <key>`. Give each consumer its own key so you can revoke one without touching the others. |
| `ALMANAC_ALLOWED_ORIGINS` | Comma-separated browser origins allowed by CORS, for example `https://app-a.vercel.app,https://app-b.vercel.app`. Use `*` for any origin. When unset, no CORS headers are sent, so only server-side callers work. |
| `ALMANAC_TIMEZONE` | The time zone for "today". Default `Asia/Shanghai`. |

A key is a server secret. Never put it in browser code or in a `NEXT_PUBLIC_*` variable.
- If browsers call the API directly, leave `ALMANAC_API_KEYS` unset and restrict callers with `ALMANAC_ALLOWED_ORIGINS`. The data is public almanac data.
- Otherwise, call the API only from server code.

## Run locally

```bash
cd almanac-api
python -m venv .venv
.venv/bin/pip install -e ".[dev]"        # Windows: .venv\Scripts\pip
.venv/bin/uvicorn almanac.api:app --reload --port 8100
.venv/bin/pytest
```

## Deploy to Vercel (only for the separate service)

Deploy it as its own Vercel project when you want the API to be independent of the qimen app, for example so other projects don't depend on qimen or so each consumer gets its own key. After it is deployed, set `ALMANAC_REMOTE_URL` and `ALMANAC_REMOTE_KEY` on the qimen project and redeploy qimen.

1. In Vercel, choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `almanac-api`. Vercel detects FastAPI from `app.py` and installs the dependencies from `pyproject.toml`.
3. Under **Settings → Environment Variables**, add `ALMANAC_API_KEYS` and/or `ALMANAC_ALLOWED_ORIGINS`.
4. Deploy. You get a URL like `https://almanac-api-xxx.vercel.app`. You can also add your own domain.

Or deploy with the CLI: `cd almanac-api && vercel link && vercel env add ALMANAC_API_KEYS && vercel --prod`.

Vercel's Deployment Protection (Vercel Authentication) blocks outside callers. For a public API, turn it off for Production, or give server-side consumers a Protection Bypass token.

## Consume it

### Next.js on Vercel, server side (key stays secret)

In the consuming project, set `ALMANAC_URL` and `ALMANAC_API_KEY` as environment variables, without the `NEXT_PUBLIC_` prefix.

```ts
// lib/almanac.ts
export async function getDay(date: string) {
  const res = await fetch(`${process.env.ALMANAC_URL}/v1/day/${date}`, {
    headers: { "X-API-Key": process.env.ALMANAC_API_KEY! },
    next: { revalidate: 86400 }, // a day never changes; cache on the Next.js side too
  });
  if (!res.ok) throw new Error(`almanac ${res.status}`);
  return res.json();
}

// app/day/[date]/page.tsx  (server component)
import { getDay } from "@/lib/almanac";
export default async function Page({ params }: { params: Promise<{ date: string }> }) {
  const d = await getDay((await params).date);
  return <p>{d.lunarText} 宜：{d.yi.join(" ")} 忌：{d.ji.join(" ")}</p>;
}
```

If a client component needs the data, add a route handler such as `app/api/almanac/[...path]/route.ts`. It forwards the request with the key attached, so the browser never sees the key.

### Browser, called directly (no key; origin must be in `ALMANAC_ALLOWED_ORIGINS`)

```ts
const month = await fetch(`https://almanac-api-xxx.vercel.app/v1/month/2026/12`).then((r) => r.json());
```

### Python (FastAPI, Flask or Django on Vercel, or anywhere else)

```python
import os, httpx

ALMANAC = httpx.Client(
    base_url=os.environ["ALMANAC_URL"],
    headers={"X-API-Key": os.environ["ALMANAC_API_KEY"]},
    timeout=10,
)

def good_days(activity: str, start: str, days: int = 60) -> list[dict]:
    r = ALMANAC.get("/v1/good-days", params={"activity": activity, "from": start, "days": days})
    r.raise_for_status()
    return r.json()["results"]
```

## Parity with the in-browser version

The two versions were compared:
- the calculations, over 158 days spread across 2024–2026, 5 month grids and 4 date searches;
- the HTTP responses of the built-in API and this service, for days, months (including 1900 and 2100), date searches, activities and the glossary.

All results were identical.
