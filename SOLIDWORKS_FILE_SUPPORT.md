# 🔧 SolidWorks File Support

## ✅ Supported File Types

### SolidWorks Formats (CAD Category):
- **`.sldprt`** / **`.SLDPRT`** - SolidWorks Part File
- **`.sldasm`** / **`.SLDASM`** - SolidWorks Assembly File
- **`.step`** / **`.STEP`** - STEP File (ISO 10303 Standard)
- **`.stp`** / **`.STP`** - STP File (STEP variant)

### Mesh Formats (3D Category):
- `.glb` / `.GLB` - GLTF Binary
- `.gltf` / `.GLTF` - GLTF JSON
- `.stl` / `.STL` - STL Mesh
- `.obj` / `.OBJ` - Wavefront OBJ

### Document Formats:
- `.pdf` / `.PDF` - PDF Document

---

## 📋 What Changed

### 1. **Case-Insensitive Support** ✅
- All file extensions now work in both uppercase and lowercase
- `.SLDPRT` and `.sldprt` are both accepted
- `.STEP` and `.step` are both accepted

### 2. **Enhanced File Validation** ✅
- Improved extension detection (handles both `.ext` and `ext` formats)
- Better error messages showing the detected file type
- Clearer messaging about SolidWorks file requirements

### 3. **Upload Interface Updates** ✅
- Upload page now clearly shows SolidWorks support
- Better visual distinction between file categories
- Clearer error messages if wrong file type is uploaded

### 4. **3D Viewer Handling** ✅
- CAD files are detected and show informative message
- Explains that conversion is needed for web viewing
- Provides guidance on exporting from SolidWorks

---

## 🎯 How to Use

### Uploading SolidWorks Files:

1. **Go to Upload Page** (`/upload`)
2. **Drag & Drop or Click** to select your file
3. **Supported formats**:
   - `.sldprt` - SolidWorks Part
   - `.sldasm` - SolidWorks Assembly  
   - `.step` / `.stp` - STEP files
4. **File will be uploaded** to Supabase Storage

### Viewing SolidWorks Files:

⚠️ **Important**: SolidWorks files are **parametric CAD formats** that cannot be directly rendered in web browsers.

**What happens:**
- File uploads successfully ✅
- File is stored in Supabase ✅
- When viewing, you'll see an informative message explaining:
  - The file type was detected
  - Why it can't be rendered directly
  - How to export for web viewing

**Solution:**
Export from SolidWorks as a mesh format:
1. Open file in SolidWorks
2. **File → Export → GLB** (recommended) or **STL**
3. Upload the exported GLB/STL file for viewing

---

## 🔍 Technical Details

### File Type Detection:
- **Case-insensitive** matching
- Handles both `.ext` and `ext` formats
- Validates against allowed types in `config.ts`

### Storage:
- Files stored in Supabase Storage bucket: `models`
- Path: `{userId}/{timestamp}.{ext}`
- Metadata stored in `models` table

### Validation:
- File size validation (default: 100MB max)
- Extension validation (case-insensitive)
- MIME type checking (warns but doesn't block)

---

## 🚨 Common Issues & Solutions

### Issue: "File type not allowed"
**Solution**: 
- Check file extension is one of: `.sldprt`, `.sldasm`, `.step`, `.stp`
- Case doesn't matter (`.SLDPRT` works too)
- Make sure file isn't corrupted

### Issue: "File too large"
**Solution**:
- Check file size (max 100MB by default)
- Compress or split large assemblies
- Export as GLB/STL for smaller file sizes

### Issue: "Can't view in 3D viewer"
**Solution**:
- This is expected for CAD files
- Export from SolidWorks as GLB/STL
- Upload the exported mesh file for viewing

---

## 📝 File Type Categories

| Category | Extensions | Renderable? | Use Case |
|----------|-----------|-------------|----------|
| **3D Mesh** | `.glb`, `.gltf`, `.stl`, `.obj` | ✅ Yes | Web viewing, 3D printing |
| **CAD** | `.sldprt`, `.sldasm`, `.step`, `.stp` | ❌ No (needs conversion) | Engineering design, manufacturing |
| **PDF** | `.pdf` | ✅ Yes | Documents, 2D drawings |

---

## 🎓 Industry Standards

### SolidWorks File Types:
- **SLDPRT**: Single part file (component)
- **SLDASM**: Assembly file (multiple parts)
- **STEP/STP**: ISO 10303 standard, vendor-neutral CAD exchange

### Why Conversion Needed:
- **Parametric CAD** files contain:
  - Feature history
  - Constraints
  - Material properties
  - Manufacturing data
  
- **Web browsers** can only render:
  - Mesh geometry (vertices, faces)
  - Textures and materials
  - Basic animations

**Solution**: Export to mesh format (GLB/STL) for web viewing while keeping original CAD files for engineering.

---

**All SolidWorks file types are now fully supported for upload!** 🚀

