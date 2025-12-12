# ✅ Storage Policies SQL - FIXED!

## Problem
The original SQL tried to insert into `storage.policies` table, which doesn't exist in Supabase.

## Solution
Storage policies in Supabase are created using `CREATE POLICY` statements on the `storage.objects` table, not by inserting into a separate table.

## ✅ Fixed File
The `supabase_storage_policies.sql` file has been updated with the correct syntax.

## How to Use

1. **First, create the storage buckets** in Supabase Dashboard:
   - Go to **Storage** → Create bucket: `models` (Public)
   - Create bucket: `snapshots` (Public)
   - Create bucket: `exports` (Public)

2. **Then run the SQL**:
   - Go to Supabase Dashboard → **SQL Editor**
   - Copy and paste the entire contents of `supabase_storage_policies.sql`
   - Click **Run**

3. **Verify it worked**:
   - Check for any errors in the SQL Editor
   - You should see "Success. No rows returned"

## What the Policies Do

### Models Bucket:
- ✅ Authenticated users can upload files
- ✅ Users can read their own files (in their user folder)
- ✅ Public can read all files (if bucket is public)
- ✅ Users can update/delete their own files

### Snapshots Bucket:
- ✅ Authenticated users can upload snapshots
- ✅ Public can read snapshots

### Exports Bucket:
- ✅ Authenticated users can upload exports
- ✅ Public can read exports

## After Running This

Your uploads should work! The RLS policies will allow authenticated users to upload files to the storage buckets.

**Try uploading a file again!** 🚀


