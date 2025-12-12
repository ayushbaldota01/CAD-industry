# 🔧 Complete Supabase Storage Setup Guide

## ⚠️ Important: Storage Policies Cannot Be Created via SQL

The `storage.objects` table is a system table owned by Supabase, so you cannot create policies directly via SQL in the SQL Editor. You need to use one of these methods:

---

## ✅ **RECOMMENDED: Make Buckets Public (30 seconds)**

This is the fastest and easiest solution for testing and development.

### Steps:

1. **Go to Supabase Dashboard Storage:**
   ```
   https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets
   ```

2. **For each bucket (`models`, `snapshots`, `exports`):**
   - Click on the bucket name
   - Click the **"Settings"** tab
   - Toggle **"Public bucket"** to **ON**
   - Click **"Save"**

3. **That's it!** Uploads will work immediately.

---

## 🔐 **Alternative: Create Policies via Dashboard UI**

If you want more control, create policies through the Dashboard:

### For `models` bucket:

1. Go to **Storage** → **models** → **Policies** tab
2. Click **"New Policy"**
3. Use these settings:

   **Policy 1: Allow Uploads**
   - Name: `Allow authenticated uploads`
   - Operation: `INSERT`
   - Target roles: `authenticated`
   - USING: `bucket_id = 'models'`
   - WITH CHECK: `bucket_id = 'models'`

   **Policy 2: Allow Public Read**
   - Name: `Allow public read`
   - Operation: `SELECT`
   - Target roles: `public`
   - USING: `bucket_id = 'models'`

### For `snapshots` bucket:

**Policy 1: Allow Uploads**
- Name: `Allow authenticated uploads`
- Operation: `INSERT`
- Target roles: `authenticated`
- USING: `bucket_id = 'snapshots'`
- WITH CHECK: `bucket_id = 'snapshots'`

**Policy 2: Allow Public Read**
- Name: `Allow public read`
- Operation: `SELECT`
- Target roles: `public`
- USING: `bucket_id = 'snapshots'`

### For `exports` bucket:

**Policy 1: Allow Uploads**
- Name: `Allow authenticated uploads`
- Operation: `INSERT`
- Target roles: `authenticated`
- USING: `bucket_id = 'exports'`
- WITH CHECK: `bucket_id = 'exports'`

**Policy 2: Allow Public Read**
- Name: `Allow public read`
- Operation: `SELECT`
- Target roles: `public`
- USING: `bucket_id = 'exports'`

---

## 🚀 **Current Status**

✅ **Code is already fixed** - The upload API route uses `supabaseAdmin` which bypasses RLS

✅ **You just need to:**
1. Create the storage buckets (if not created)
2. Make them public OR add policies via Dashboard

---

## 📋 **Quick Checklist**

- [ ] Create `models` bucket (Public)
- [ ] Create `snapshots` bucket (Public)
- [ ] Create `exports` bucket (Public)
- [ ] OR add policies via Dashboard UI
- [ ] Test upload at http://localhost:3000/upload

---

## 🎯 **Why This Works**

1. **Our API route** (`/api/upload`) uses `supabaseAdmin` client
2. **Admin client bypasses RLS** - so uploads work regardless of policies
3. **Public buckets** allow easy file access for viewing
4. **For production**, you can add more restrictive policies later

---

## ✅ **After Setup**

Once buckets are public or policies are added:
- ✅ File uploads will work
- ✅ Files will be accessible for viewing
- ✅ Snapshots will save correctly
- ✅ PDF exports will work

**Try uploading a file now!** 🚀


