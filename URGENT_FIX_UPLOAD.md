# 🚨 URGENT: Upload Fix - Complete Solution

## The Problem
Files can't upload due to RLS policy error, even though we're using admin client.

## Root Causes:
1. **Service Role Key Missing** - Check `.env.local`
2. **Storage Bucket Doesn't Exist** - Need to create `models` bucket
3. **Bucket Not Public** - RLS blocking even with admin client

## ✅ COMPLETE FIX (Do All Steps)

### Step 1: Add Service Role Key to `.env.local`

1. Open `.env.local` in project root
2. Add this line (get key from Supabase Dashboard):
```env
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

**Get the key:**
- Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/settings/api
- Copy the **service_role** key (the secret one)
- Paste it in `.env.local`

### Step 2: Create Storage Buckets

1. Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets
2. Click **"New bucket"**
3. Create these buckets:

   **Bucket 1: `models`**
   - Name: `models`
   - Public: **YES** (toggle ON)
   - File size limit: 100 MB
   - Click **Create**

   **Bucket 2: `snapshots`**
   - Name: `snapshots`
   - Public: **YES**
   - Click **Create**

   **Bucket 3: `exports`**
   - Name: `exports`
   - Public: **YES**
   - Click **Create**

### Step 3: Restart Dev Server

After adding service role key:
```bash
# Stop the server (Ctrl+C)
# Then restart:
npm run dev
```

### Step 4: Test Upload

1. Go to http://localhost:3000/upload
2. Select a file
3. Click "Launch Viewer"
4. Should work now! ✅

---

## 🔍 Verification Checklist

- [ ] `.env.local` has `SUPABASE_SERVICE_ROLE_KEY` set
- [ ] `models` bucket exists and is PUBLIC
- [ ] `snapshots` bucket exists and is PUBLIC
- [ ] `exports` bucket exists and is PUBLIC
- [ ] Dev server restarted after adding service key
- [ ] No errors in browser console

---

## 🐛 If Still Not Working

Check browser console for specific error:
- **"Service role key missing"** → Add to `.env.local` and restart
- **"Bucket not found"** → Create bucket in Dashboard
- **"RLS policy error"** → Make bucket PUBLIC in Settings

---

## ✅ Code Changes Applied

I've updated the upload API route to:
1. ✅ Check if service role key exists
2. ✅ Auto-create bucket if missing (admin can do this)
3. ✅ Provide clear error messages
4. ✅ Better logging for debugging

**The code is now more robust!** 🚀

