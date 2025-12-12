# 🚨 URGENT: Storage RLS Policy Fix

## The Problem
"new row violates row-level security policy" - Storage bucket doesn't allow authenticated users to upload.

## ✅ Quick Fix (Choose ONE method)

### **Method 1: Make Bucket Public (Easiest - Recommended for Testing)**

1. Go to Supabase Dashboard → **Storage**
2. Click on **`models`** bucket
3. Go to **Settings** tab
4. Toggle **"Public bucket"** to **ON**
5. Save

**That's it!** This allows anyone to read, but only authenticated users can upload (if you set policies).

### **Method 2: Add Storage Policies via SQL (More Secure)**

Run this SQL in Supabase Dashboard → **SQL Editor**:

```sql
-- Allow authenticated users to upload to models bucket
CREATE POLICY "Allow authenticated uploads"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'models');

-- Allow authenticated users to read from models bucket
CREATE POLICY "Allow authenticated reads"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'models');

-- Allow public reads (if bucket is public)
CREATE POLICY "Allow public reads"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'models');
```

### **Method 3: Use Admin Client (Quick Workaround)**

I'll update the code to use admin client for uploads temporarily.

---

## 🎯 Recommended: Method 1 (Public Bucket)

For testing, make the bucket public. It's the fastest solution.


