# 🛠️ Tools & Snapshots Guide

## 📏 Dimensioning Tool (Fixed!)

### What Changed:
- ✅ **Smaller dots** - Reduced from 0.05/0.03 to 0.008 radius (much more precise)
- ✅ **Better styling** - Gold color with emissive glow for visibility
- ✅ **Cleaner labels** - Professional dimension display with proper units (m/mm)
- ✅ **Thinner lines** - Reduced line width from 2 to 1.5 for cleaner look
- ✅ **Better formatting** - Shows millimeters for small distances, meters for large

### How to Use:
1. Click **Dimensioning** tool (ruler icon)
2. Click first point on the model
3. Click second point
4. Distance is displayed automatically with proper units

---

## 🛠️ Available Tools

### 1. **Select / Orbit** 🖱️
- **Purpose**: Navigate the 3D model
- **How**: Click and drag to orbit, right-click to pan, scroll to zoom
- **Icon**: Navigation arrows

### 2. **Comment / Note** 💬
- **Purpose**: Add text annotations to specific points
- **How**: Click on the model, enter your comment
- **Icon**: Chat bubble
- **Use Case**: Mark issues, add notes, document findings

### 3. **Dimensioning** 📏
- **Purpose**: Measure distances between two points
- **How**: Click two points, see the distance displayed
- **Icon**: Ruler
- **Features**: 
  - Shows distance in meters (if > 1m) or millimeters (if < 1m)
  - Clean, professional display
  - Precise point markers

### 4. **Rev Cloud** ☁️
- **Purpose**: Mark areas that need revision (CAD industry standard)
- **What is it?**: Revision clouds are used in engineering/CAD to highlight areas of a drawing or model that have been changed or need review
- **How**: Click on the model to place a revision cloud marker
- **Icon**: Cloud
- **Use Case**: 
  - Mark areas that need design changes
  - Highlight sections under review
  - Indicate areas requiring approval
  - Standard practice in engineering workflows

### 5. **Section View** 📐 (Coming Soon)
- **Purpose**: View cross-sections of the model
- **Status**: Planned feature
- **Icon**: Document with lines

### 6. **Hide/Show** 👁️ (Coming Soon)
- **Purpose**: Toggle visibility of model parts
- **Status**: Planned feature
- **Icon**: Eye with slash

### 7. **Reset View** 🔄
- **Purpose**: Reset camera to default position
- **How**: Click the tool to reset view
- **Icon**: Circular arrows
- **Use Case**: When you're lost in the model, reset to start position

---

## 📸 Snapshots - Where Are They Saved?

### Storage Location:
Snapshots are saved in **Supabase Storage** in the `snapshots` bucket.

### Path Structure:
```
snapshots/
  └── {modelId}/
      └── {uuid}.png
```

### Example:
If your model ID is `b3be57e4-5f66-4b6b-8523-3b6e22fb56f1`, a snapshot might be saved as:
```
snapshots/b3be57e4-5f66-4b6b-8523-3b6e22fb56f1/a1b2c3d4-e5f6-7890-abcd-ef1234567890.png
```

### How to Access:

1. **Via Supabase Dashboard:**
   - Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets/snapshots
   - Browse files by model ID folder
   - Download or view directly

2. **Via Public URL:**
   - When you take a snapshot, you'll see an alert with the URL
   - The URL looks like: `https://sepbtxjylabkktmwmgwg.supabase.co/storage/v1/object/public/snapshots/{modelId}/{filename}.png`
   - You can share this URL or open it in a browser

3. **Via Database:**
   - Snapshots are also recorded in the `snapshots` table
   - Contains metadata: camera position, annotations, timestamp
   - Query via Supabase Dashboard → Table Editor → `snapshots`

### What Gets Saved:
- ✅ **Image**: PNG file of the current view
- ✅ **Camera Position**: Where you were looking when snapshot was taken
- ✅ **Annotations**: Any annotations visible in the view
- ✅ **Metadata**: Model ID, timestamp, dimensions

### Export to PDF:
You can export multiple snapshots to a PDF using the `/api/export-pdf` endpoint.

---

## 🎯 Best Practices

### Dimensioning:
- Use for precise measurements
- Click points carefully for accuracy
- Multiple measurements can be active at once
- Clear measurements by refreshing the page

### Revision Clouds:
- Use to mark areas needing changes
- Add descriptive text when placing
- Standard in engineering review processes
- Can be exported with snapshots

### Snapshots:
- Take snapshots at key review points
- Include annotations in snapshots for context
- Export to PDF for documentation
- Share snapshot URLs for collaboration

---

## 🔧 Technical Details

### Dimensioning Implementation:
- Uses Three.js spheres for point markers (0.008 radius)
- React Three Fiber Line component for measurement lines
- HTML overlay for dimension labels
- Automatic unit conversion (m/mm)

### Snapshot Storage:
- **Bucket**: `snapshots` (must be public for easy access)
- **Format**: PNG (lossless)
- **Size**: Typically 800x600px (configurable)
- **Storage**: Supabase Storage with RLS policies

---

**All tools are now optimized and ready to use!** 🚀


