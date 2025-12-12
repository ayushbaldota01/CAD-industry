# CAD Viewer - Setup & Testing Guide

## ✅ Step 1: Dependencies Installed
All npm packages have been successfully installed!

## 📝 Step 2: Environment Variables Setup

Create a `.env.local` file in the root directory with the following:

```env
# Required - Get these from your Supabase project settings
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Optional - Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO_MODE=false

# Optional - File Upload Limits (in bytes)
NEXT_PUBLIC_MAX_FILE_SIZE=104857600
NEXT_PUBLIC_MAX_FILES_PER_UPLOAD=1

# Optional - Rate Limiting
RATE_LIMIT_REQUESTS_PER_MINUTE=60
```

### How to Get Supabase Credentials:
1. Go to your Supabase project dashboard
2. Click on **Settings** → **API**
3. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret!)

## ✅ Step 3: Database Setup (You've Already Done This!)
Great! You've successfully run the SQL schema. The RLS policies are now active.

### Verify Database Setup:
1. In Supabase Dashboard → **Table Editor**
2. Verify these tables exist:
   - ✅ `users`
   - ✅ `models`
   - ✅ `snapshots`
   - ✅ `annotations`
   - ✅ `snapshot_annotations`
   - ✅ `comments`
   - ✅ `share_tokens`
   - ✅ `pdf_overlays`

## 📦 Step 4: Storage Buckets Setup

Create these storage buckets in Supabase:

1. Go to **Storage** in Supabase Dashboard
2. Create these buckets:

### Bucket: `models`
- **Public**: Yes (or configure RLS policies)
- **Purpose**: Store uploaded CAD/PDF files

### Bucket: `snapshots`
- **Public**: Yes (recommended for easy sharing)
- **Purpose**: Store 3D model snapshots

### Bucket: `exports`
- **Public**: Yes (recommended for easy download)
- **Purpose**: Store exported PDF reports

### Storage Policies (if buckets are private):
For each bucket, add policies:
- **SELECT**: Allow authenticated users to read
- **INSERT**: Allow authenticated users to upload
- **UPDATE**: Allow users to update their own files
- **DELETE**: Allow users to delete their own files

## 🧪 Step 5: Testing the Application

### 5.1 Run Type Checking
```bash
npm run build
```
This will check for TypeScript errors and build the application.

### 5.2 Run Unit Tests
```bash
npm test
```

### 5.3 Start Development Server
```bash
npm run dev
```

Then open: http://localhost:3000

## 🧪 Step 6: Manual Testing Checklist

### Authentication
- [ ] Navigate to `/login`
- [ ] Create a new account (auto-signup enabled)
- [ ] Verify you can log in

### File Upload
- [ ] Go to `/upload`
- [ ] Upload a `.glb` file (3D model)
- [ ] Upload a `.pdf` file
- [ ] Verify file validation (try invalid file types)
- [ ] Check upload progress indicator

### 3D Viewer
- [ ] Open a 3D model from dashboard
- [ ] Test annotation tools:
  - [ ] Select/Orbit tool
  - [ ] Comment tool (click on model)
  - [ ] Measure tool (click two points)
  - [ ] Cloud annotation tool
- [ ] Test snapshot functionality
- [ ] Verify annotations persist

### PDF Viewer
- [ ] Open a PDF file
- [ ] Test annotation tools:
  - [ ] Draw freehand
  - [ ] Add arrows
  - [ ] Add text annotations
  - [ ] Add dimensions
- [ ] Save overlay

### Comments & Collaboration
- [ ] Click on an annotation
- [ ] Add a comment
- [ ] Verify real-time updates (open in two browsers)

### Sharing
- [ ] Generate a share link for a model
- [ ] Open shared link in incognito window
- [ ] Verify read-only access works

### API Endpoints
Test these via Postman or curl:

1. **Create Snapshot**
   ```bash
   POST http://localhost:3000/api/snapshots
   ```

2. **Export PDF**
   ```bash
   POST http://localhost:3000/api/export-pdf
   ```

3. **Flatten PDF**
   ```bash
   POST http://localhost:3000/api/flatten-pdf
   ```

## 🐛 Troubleshooting

### Issue: "Configuration validation failed"
**Solution**: Check your `.env.local` file has all required variables

### Issue: "Permission denied" errors
**Solution**: 
- Verify RLS policies are active in Supabase
- Check storage bucket policies
- Ensure you're logged in

### Issue: "File upload fails"
**Solution**:
- Check storage bucket exists and is accessible
- Verify file size is under limit
- Check file type is allowed

### Issue: "Module not found" errors
**Solution**: 
```bash
npm install
```

### Issue: TypeScript errors
**Solution**: 
```bash
npm run build
```
This will show all TypeScript errors

## 🚀 Next Steps After Testing

1. **Fix any issues** found during testing
2. **Run full test suite**: `npm test`
3. **Build for production**: `npm run build`
4. **Deploy** to Vercel/your hosting platform
5. **Set up monitoring** (optional - add Sentry later when compatible)

## 📊 Testing Status

- ✅ Dependencies installed
- ✅ Database schema applied
- ⏳ Environment variables (create `.env.local`)
- ⏳ Storage buckets (create in Supabase)
- ⏳ Run tests
- ⏳ Manual testing

## 🎯 Quick Start Commands

```bash
# Install dependencies (already done)
npm install

# Create .env.local file (do this manually)
# Copy the template above

# Type check
npm run build

# Run tests
npm test

# Start dev server
npm run dev

# Lint code
npm run lint
```

Good luck with testing! 🚀

