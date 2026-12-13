# Street Fit &amp; Chocofy

<img src="public/streetfit-logo.jpg" alt="Street Fit" height="60" /> <img src="public/chocofy-logo.jpg" alt="Chocofy" height="60" />

A web system to manage **Chocofy** (chocolate wholesale) and **Street Fit** (clothing) imports and wholesale in Sri Lanka, with investor profit sharing (**80% owner / 20% investor**).

- **Chocolates** (`/chocolates`) – items have a weight per piece; clearance is one investment-level cost; extra costs are spread by weight.
- **Textiles** (`/textiles`) – investments have an agreement code and investor code; items have a code, quantity, price and **clearance cost per piece**. The investment's clearance cost is calculated automatically (Σ quantity × clearance per piece); other costs are spread by pieces. Total purchase cost is entered manually.

The two businesses are stored with the same tables but kept completely separate (separate dashboards, pages and lists).

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS · Prisma · PostgreSQL (Neon) · deployed on Vercel (free).

## Features

- **Sign in** (single admin account, signed httpOnly cookie session).
- **Buy** – open an investment (agreement code, investor, description), then add:
  - chocolates list (name, quantity, price per piece LKR, weight per piece g)
  - total purchase cost in LKR (entered **manually**, never auto-calculated)
  - clearance cost and any number of other costs (transportation, promotion, other)
- **Sale** – inside an investment click **+ Add Sale**: buyer name, chocolate dropdown (shows stock), quantity, price. Total sales value is shown live; stock is reduced automatically and cannot go negative.
- **Sale types** – each sale is **Cash** (paid in full), **Credit** (pay later) or **Partial credit** (part paid now). The sale card shows the type and a Paid / Partly paid / Unpaid badge, the amount received and the balance due. Use **+ Add payment received** to record money collected later for a credit sale.
- **Investment amounts** – record the investor's money as **Cash in – from investor** in the ledger, one entry per instalment (e.g. 1,000,000 today, 200,000 tomorrow).
- **Cash in / cash out** – a simple ledger per investment. Pick **Cash in** (from investor / sales) or **Cash out** (to investor / cost). Cash in from the investor adds to the investment amount and cash out to the investor reduces it (e.g. 1,000,000 invested − 200,000 paid back = 800,000). The ledger is for tracking only and never affects costs or profit. **Final balance** = all cash in − all cash out.
- **Invoice** – every sale has a **Download invoice** button (PDF with logo, items, total, amount paid and balance due).
- **Status** – always visible: 🟢 **Open** / 🔴 **Closed**. When all stock is sold the investment closes automatically and the final profit and investor share are shown. (Deleting a sale restores stock and reopens it; you can also close/reopen manually.)
- **Cost per piece** = purchase price per piece + other costs per piece. Clearance, transport, promotion and other costs are **spread by weight**: `weight share = qty × weight/pc ÷ total weight`, `other cost per piece = weight share × other costs ÷ qty`. Example: purchase 30 LKR + other 200 LKR = **230 LKR** per piece. The manually entered total purchase cost is **not** used for per-piece cost.
- **Profit** = total sales − total cost (purchase + clearance + other). Owner gets 80%, investor 20%. A loss is shared 80/20 too. The investor profit (and owner share) is shown only once the investment is closed.
- Dashboard (totals, search/filter), printable **investor statement** per investment, delete sales/costs/chocolates.

## Run locally

```bash
npm install
cp .env.example .env      # then fill in the values
npm run db:migrate        # create tables
npm run dev               # http://localhost:3000
```

Default login: **admin / @Admin123** (used when `AUTH_PASSWORD_HASH`/`AUTH_PASSWORD` are not set — change it in production, see below).

For a local database you can use Docker:

```bash
docker run -d --name gg-pg -e POSTGRES_PASSWORD=pg -e POSTGRES_DB=gg -p 5432:5432 postgres:16-alpine
# DATABASE_URL and DIRECT_URL = postgresql://postgres:pg@localhost:5432/gg
```

## Deploy for free (Vercel + Neon)

### 1. Create the database on Neon (free)
1. Sign up at <https://neon.tech> and create a project (pick a region close to Vercel, e.g. Singapore/US East).
2. On the project dashboard click **Connect**.
   - Turn **Connection pooling ON** and copy the string → this is `DATABASE_URL`.
   - Turn it **OFF** and copy the string → this is `DIRECT_URL`.

### 2. Push the code to GitHub
```bash
git add -A && git commit -m "GG Chocos"
git remote add origin https://github.com/<you>/gg-chocos.git
git push -u origin main
```

### 3. Create the Vercel project (free Hobby plan)
1. Sign up at <https://vercel.com> with GitHub → **Add New… → Project** → import the repo (framework: Next.js is auto-detected).
2. Add **Environment Variables**:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon **pooled** string |
   | `DIRECT_URL` | Neon **direct** string |
   | `AUTH_SECRET` | random string: `openssl rand -base64 32` |
   | `AUTH_USERNAME` | `admin` |
   | `AUTH_PASSWORD_HASH` | output of `npm run hash-password -- "your-password"` (use the "Vercel" line as is) |

3. Click **Deploy**. The build runs `prisma generate && prisma migrate deploy && next build`, so the tables are created automatically on the first deploy and every later deploy applies new migrations.
4. Open the Vercel URL and sign in.

> Security: the `@Admin123` default is only a fallback for convenience. On the live site set `AUTH_PASSWORD_HASH` to a strong password and keep `AUTH_SECRET` private. Never commit `.env`.

### Free-tier notes
- Neon free compute scales to zero when idle; the first request after a pause may take ~1 s extra.
- Vercel Hobby is for non-commercial use; check their terms if the business grows.

## Project layout

```
app/                 pages & server actions (actions.ts holds all business rules)
app/(app)/           authenticated area (dashboard, investments, sales, statement)
lib/calc.ts          cost allocation, profit, 80/20 split
lib/auth.ts          credential check + session cookie
middleware.ts        redirects unauthenticated users to /login
prisma/              schema + SQL migrations
```

## Changing the profit split
Edit `OWNER_PCT` / `INVESTOR_PCT` in `lib/calc.ts`.
