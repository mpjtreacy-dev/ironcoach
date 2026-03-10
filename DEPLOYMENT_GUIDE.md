# Iron Coach — Deployment Guide

A step-by-step guide to get Iron Coach live on your domain.
No developer experience needed — follow each step in order.

---

## What you'll need
- Your domain name (you already have this ✓)
- A free GitHub account → https://github.com
- A free Vercel account → https://vercel.com
- An Anthropic API key → https://console.anthropic.com

Total time: ~20 minutes

---

## STEP 1 — Get your Anthropic API key

1. Go to https://console.anthropic.com
2. Sign up or log in
3. Click **"API Keys"** in the left sidebar
4. Click **"Create Key"**, give it a name like "Iron Coach"
5. **Copy the key** — it starts with `sk-ant-...`
6. Save it somewhere safe (like a notes app) — you'll need it in Step 4

---

## STEP 2 — Put the code on GitHub

1. Go to https://github.com and sign up for a free account
2. Click the **"+"** icon (top right) → **"New repository"**
3. Name it `ironcoach`
4. Leave everything else as default, click **"Create repository"**
5. On the next screen, click **"uploading an existing file"**
6. Upload ALL the files from this folder, keeping the folder structure:
   ```
   index.html
   package.json
   vite.config.js
   .gitignore
   src/
     main.jsx
     App.jsx
   ```
   > Tip: You can drag the entire ironcoach folder contents into the GitHub upload area
7. Click **"Commit changes"**

---

## STEP 3 — Deploy to Vercel

1. Go to https://vercel.com and sign up with your GitHub account
2. Click **"Add New Project"**
3. Find your `ironcoach` repository and click **"Import"**
4. Vercel will auto-detect it as a Vite project — don't change anything
5. Click **"Deploy"**
6. Wait ~60 seconds — Vercel will give you a URL like `ironcoach.vercel.app`

---

## STEP 4 — Add your API key (important!)

1. In Vercel, go to your project dashboard
2. Click **"Settings"** → **"Environment Variables"**
3. Add a new variable:
   - **Name:** `VITE_ANTHROPIC_API_KEY`
   - **Value:** paste your key from Step 1 (the `sk-ant-...` one)
4. Click **"Save"**
5. Go to **"Deployments"** and click **"Redeploy"** on the latest deployment
6. Your app will now work with the AI coach!

---

## STEP 5 — Connect your domain

1. In Vercel, go to your project → **"Settings"** → **"Domains"**
2. Type in your domain name (e.g. `coach.yourdomain.com`) and click **"Add"**
3. Vercel will show you DNS records to add — usually two values:
   - A **CNAME** record pointing to `cname.vercel-dns.com`
4. Log into wherever you bought your domain (GoDaddy, Namecheap, Cloudflare, etc.)
5. Find **"DNS Settings"** or **"DNS Management"**
6. Add the records Vercel showed you
7. Wait 5–30 minutes for DNS to update
8. Your app will be live at your domain! 🎉

---

## STEP 6 — Password protect it (recommended)

Since your API key is linked to the app, you should protect it so only you can use it:

1. In Vercel, go to your project → **"Settings"** → **"Deployment Protection"**
2. Enable **"Password Protection"**
3. Set a password
4. Now anyone visiting your domain will need the password first

---

## Troubleshooting

**App loads but AI coach doesn't respond:**
→ Check that you added the `VITE_ANTHROPIC_API_KEY` environment variable and redeployed

**Domain not working after 30 minutes:**
→ Double-check the DNS records — make sure there are no typos

**Upload to GitHub is confusing:**
→ Try GitHub Desktop app (https://desktop.github.com) — it lets you drag and drop files

---

## Your data

Your workout and meal logs are saved in your browser's local storage.
This means data is saved on each device you use the app on.
