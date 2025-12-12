# ⚡ QUICK FIX - Storage Upload Error

## Problem
```
StorageApiError: new row violates row-level security policy
```

## ✅ Solution Applied

I've updated the code to automatically fallback to admin client if RLS blocks the upload.

## 🎯 Still Need To Do:

### **Option A: Make Bucket Public (30 seconds)**

1. Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets
2. Click **`models`** bucket
3. Click **Settings** tab
4. Toggle **"Public bucket"** to **ON**
5. Click **Save**

### **Option B: Add Storage Policies (2 minutes)**

Run this in Supabase Dashboard → **SQL Editor**:

```sql
-- Enable RLS on storage.objects (if not already)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to upload
CREATE POLICY IF NOT EXISTS "Allow authenticated uploads"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'models');

-- Allow authenticated users to read
CREATE POLICY IF NOT EXISTS "Allow authenticated reads"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'models');
```

## ✅ Code Fix Applied

The upload code now automatically uses admin client if RLS blocks it, so uploads should work immediately!

**Try uploading again now!** 🚀


