const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { GOOGLE_IMG_SCRAP } = require('google-img-scrap');

const DB_PATH = path.join(__dirname, '..', 'services', 'api', 'data', 'db.json');
const UPLOAD_DIR = path.join(__dirname, '..', 'services', 'api', 'uploads', 'medicines');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(dest);
    proto.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    }, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        // Follow redirect
        downloadFile(response.headers.location, dest).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        fs.unlinkSync(dest);
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => { file.close(); resolve(true); });
      file.on('error', (err) => { fs.unlinkSync(dest); reject(err); });
    }).on('error', (err) => {
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
  });
}

// Medicines that still need images (IDs that don't have local files yet)
const SKIP_IDS = ['med-1', 'med-2', 'med-3', 'med-4', 'med-5', 'med-6', 'med-7', 'med-8', 'med-9', 'med-11'];

function sanitizeFilename(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

async function main() {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let updated = 0;

  for (const m of db.medicines) {
    if (SKIP_IDS.includes(m.id)) {
      console.log(`  SKIP: ${m.name} (already has local image)`);
      continue;
    }

    const filename = sanitizeFilename(m.name);
    const localPath = path.join(UPLOAD_DIR, `${filename}.png`);

    // Skip if file already exists
    if (fs.existsSync(localPath)) {
      console.log(`  EXISTS: ${m.name} -> ${filename}.png`);
      m.imageUrl = `/uploads/medicines/${filename}.png`;
      updated++;
      continue;
    }

    console.log(`\nSearching Google Images for: ${m.name} ${m.manufacturer} medicine pack...`);
    try {
      const query = `${m.name} ${m.manufacturer} medicine tablet pack product photo`;
      const result = await GOOGLE_IMG_SCRAP({
        search: query,
        safeSearch: false,
        limit: 10,
        execute: function(element) {
          if (!element.url.match(/amazon|ebay|shutterstock|alamy|dreamstime|istockphoto|gettyimages/)) {
            return element;
          }
        }
      });

      if (result && result.result && result.result.length > 0) {
        let downloaded = false;
        // Try each result until one downloads successfully
        for (const img of result.result) {
          if (!img.url || img.url.length < 10) continue;
          try {
            const ext = img.url.match(/\.(jpg|jpeg|png|webp)/i) ? img.url.match(/\.(jpg|jpeg|png|webp)/i)[0] : '.png';
            const destFile = path.join(UPLOAD_DIR, `${filename}${ext}`);
            await downloadFile(img.url, destFile);
            
            // Verify file isn't empty/tiny
            const stats = fs.statSync(destFile);
            if (stats.size < 1000) {
              fs.unlinkSync(destFile);
              continue;
            }
            
            m.imageUrl = `/uploads/medicines/${filename}${ext}`;
            console.log(`  OK: ${m.name} -> ${filename}${ext} (${(stats.size / 1024).toFixed(1)} KB)`);
            downloaded = true;
            updated++;
            break;
          } catch (dlErr) {
            // Try next image
          }
        }
        if (!downloaded) {
          console.log(`  FAIL: No downloadable image found for ${m.name}`);
        }
      } else {
        console.log(`  FAIL: No Google results for ${m.name}`);
      }
    } catch (err) {
      console.error(`  ERROR: ${m.name}: ${err.message}`);
    }

    // Delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 2000));
  }

  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  console.log(`\n=== Done! Updated ${updated} medicines. ===`);
}

main().catch(console.error);
