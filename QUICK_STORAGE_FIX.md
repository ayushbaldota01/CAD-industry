# ⚡ QUICK FIX - Storage Setup (2 Minutes)

## The Problem
- SQL can't create storage policies (permission error)
- Storage buckets need policies to allow uploads

## ✅ Solution: Make Buckets Public

### Step 1: Create Buckets (if not created)
1. Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets
2. Click **"New bucket"**
3. Create these 3 buckets:
   - `models` (Public)
   - `snapshots` (Public)
   - `exports` (Public)

### Step 2: Make Buckets Public
For each bucket:
1. Click on bucket name
2. Go to **Settings** tab
3. Toggle **"Public bucket"** to **ON**
4. Click **Save**

### Step 3: Test
Go to http://localhost:3000/upload and try uploading a file!

---

## ✅ Why This Works

- Our code uses `supabaseAdmin` in API routes (bypasses RLS)
- Public buckets allow file access
- No SQL needed - just Dashboard settings

**That's it! Uploads will work immediately.** 🎉


