# Walk registrations: Google Sheet setup

The `/walk/` page saves registrations to a **private Google Sheet** through this Apps Script.
Registrations never go to GitHub, because GitHub issues and the repository are public.

Until the script is connected, the page still works: it prepares a WhatsApp message to the team
instead and says plainly that nothing was saved online.

## 1. Create the Sheet and the script (about 15 minutes, once)

1. Sign in to the Google account that will own the ledger (the walk team's account, not a personal one).
2. Create a Google Sheet called **Walk registrations**.
3. In the Sheet: **Extensions > Apps Script**. Delete the sample code and paste all of `Code.gs`. Save.
4. In the script editor, choose the function **setup** and press **Run**. Allow the permissions it asks for.
   It creates the tabs Registrations, Statement, Check and Dashboard.
5. **Project Settings > Script properties**, add:
   | Property | Value |
   | --- | --- |
   | `PAGE_URL` | The full address of the walk page, for example `https://cartelug.github.io/walking-rotarian/walk/` |
   | `MOMO_CODE` | The official merchant code (leave out until confirmed) |
   | `MOMO_ACCOUNT` | The exact registered account name (leave out until confirmed) |
6. **Deploy > New deployment > Web app.** Execute as: **Me**. Who has access: **Anyone**. Deploy and copy the web app URL (it ends in `/exec`).

## 2. Connect the website

1. On GitHub: repository **Settings > Secrets and variables > Actions > Variables > New repository variable**.
2. Name: `WALK_ENDPOINT`. Value: the `/exec` URL from step 1.6.
3. Re-run the **Publish site to GitHub Pages** workflow (or push any change). The form now saves online.

When you change `Code.gs` later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

## 3. Each walk week

| When | What | Who |
| --- | --- | --- |
| Friday 8 pm | Registration closes. Paste PCI's MoMo statement into the **Statement** tab (transaction ID in column A, amount in column C). | Neeza |
| Friday 8 pm | Run **applyChecks** in the script editor. Statuses become Verified, Not found, Amount short or Duplicate. Message anyone not Verified on WhatsApp. | Neeza |
| Saturday 6:45 am | On a phone, filter Registrations by the walk date and Status = Verified. Tick **Checked in** for each walker. Walk-ins pay the code on the spot; add them as a row by hand. | Walk-day team |
| Monday | Paste the Monday statement and run **applyChecks** again. | Neeza |
| Tuesday | Settlement from the **Dashboard** tab, as agreed in the MoU. | Dad, Joshua |

## 4. Joshua's view (no phone numbers or emails)

Create a second Sheet called **Walk ledger: PCI view** and share only that one with Joshua. In cell A1:

```
=QUERY(IMPORTRANGE("<the Walk registrations sheet URL>", "Registrations!A:N"), "select Col1, Col4, Col3, Col11, Col13, Col14 where Col1 is not null", 1)
```

That shows reference, walk date, status, walkers, amount paid and transaction ID only.

## 5. Privacy

- Only Dad and Neeza have edit access to the main Sheet.
- After the series ends in February, export the Dashboard totals and delete the personal columns (name, WhatsApp, email, paying phone).
- The website's privacy page describes this under "Walk registrations".
