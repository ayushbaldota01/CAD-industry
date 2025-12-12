-- ============================================
-- STORAGE BUCKET SETUP GUIDE
-- ============================================
-- NOTE: Storage policies cannot be created via SQL in Supabase
-- You must use the Dashboard UI or Storage API
-- This file provides the SQL approach AND Dashboard instructions

-- ============================================
-- OPTION 1: Make Buckets Public (Easiest - Recommended)
-- ============================================
-- Go to Supabase Dashboard → Storage → [Bucket Name] → Settings
-- Toggle "Public bucket" to ON for: models, snapshots, exports
-- This allows public read access and authenticated uploads

-- ============================================
-- OPTION 2: Create Policies via Dashboard UI
-- ============================================
-- For each bucket (models, snapshots, exports):
-- 1. Go to Storage → [Bucket Name] → Policies
-- 2. Click "New Policy"
-- 3. Use the policy templates below

-- ============================================
-- OPTION 3: Use Service Role (Advanced)
-- ============================================
-- If you have service role access, you can create policies
-- But this requires direct database access with service role permissions

-- ============================================
-- POLICY TEMPLATES FOR DASHBOARD UI
-- ============================================
-- Copy these into the Dashboard when creating policies

-- ============================================
-- MODELS BUCKET POLICIES
-- ============================================

-- Policy 1: Allow authenticated users to upload
-- Name: "Allow authenticated uploads"
-- Operation: INSERT
-- Target roles: authenticated
-- USING expression: (bucket_id = 'models')
-- WITH CHECK expression: (bucket_id = 'models')

-- Policy 2: Allow authenticated users to read own files
-- Name: "Allow authenticated read own files"
-- Operation: SELECT
-- Target roles: authenticated
-- USING expression: (bucket_id = 'models' AND (storage.foldername(name))[1] = auth.uid()::text)

-- Policy 3: Allow public read (if bucket is public)
-- Name: "Allow public read"
-- Operation: SELECT
-- Target roles: public
-- USING expression: (bucket_id = 'models')

-- Policy 4: Allow authenticated users to update own files
-- Name: "Allow authenticated update own files"
-- Operation: UPDATE
-- Target roles: authenticated
-- USING expression: (bucket_id = 'models' AND (storage.foldername(name))[1] = auth.uid()::text)
-- WITH CHECK expression: (bucket_id = 'models' AND (storage.foldername(name))[1] = auth.uid()::text)

-- Policy 5: Allow authenticated users to delete own files
-- Name: "Allow authenticated delete own files"
-- Operation: DELETE
-- Target roles: authenticated
-- USING expression: (bucket_id = 'models' AND (storage.foldername(name))[1] = auth.uid()::text)

-- ============================================
-- SNAPSHOTS BUCKET POLICIES
-- ============================================

-- Policy 1: Allow authenticated users to upload snapshots
-- Name: "Allow authenticated upload snapshots"
-- Operation: INSERT
-- Target roles: authenticated
-- USING expression: (bucket_id = 'snapshots')
-- WITH CHECK expression: (bucket_id = 'snapshots')

-- Policy 2: Allow public read snapshots
-- Name: "Allow public read snapshots"
-- Operation: SELECT
-- Target roles: public
-- USING expression: (bucket_id = 'snapshots')

-- ============================================
-- EXPORTS BUCKET POLICIES
-- ============================================

-- Policy 1: Allow authenticated users to upload exports
-- Name: "Allow authenticated upload exports"
-- Operation: INSERT
-- Target roles: authenticated
-- USING expression: (bucket_id = 'exports')
-- WITH CHECK expression: (bucket_id = 'exports')

-- Policy 2: Allow public read exports
-- Name: "Allow public read exports"
-- Operation: SELECT
-- Target roles: public
-- USING expression: (bucket_id = 'exports')

-- ============================================
-- QUICK SETUP (RECOMMENDED FOR TESTING)
-- ============================================
-- The easiest solution is to make all buckets PUBLIC:
-- 
-- 1. Go to: https://supabase.com/dashboard/project/YOUR_PROJECT_ID/storage/buckets
-- 2. For each bucket (models, snapshots, exports):
--    - Click on the bucket name
--    - Go to "Settings" tab
--    - Toggle "Public bucket" to ON
--    - Click "Save"
--
-- This allows:
-- - Public read access (anyone can view files)
-- - Authenticated users can upload (via our API route with admin client)
--
-- For production, you can add more restrictive policies later via Dashboard UI

-- ============================================
-- VERIFICATION QUERY
-- ============================================
-- After setting up policies, verify with:
-- SELECT * FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
