const fs = require('fs');
const path = require('path');
const https = require('https');

const DB_PATH = path.join(__dirname, '..', 'services', 'api', 'data', 'db.json');
const UPLOAD_DIR = path.join(__dirname, '..', 'services', 'api', 'uploads', 'medicines');

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Verified CDN URLs from 1mg browser scraping (Batch 3)
const IMAGE_MAP = {
  'dermiford_cream': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/4507084ba29049f1bbb34f7b70f1d4ac.jpg',
  'rantac_150': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/419d569689724b67a70de6d7fad5275f.jpg',
  'insulin_glargine': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/ba3ab5775897455d957f3fbf0926fdb8.jpg',
  'telmisartan_40': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/098efd0233f445b99635b584b3ba0ec3.jpg',
  'amlodipine_5mg': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/276c276ba0c94e0d99376c98295d8024.jpg',
  'dabur_chyawanprash': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/5ce674b9d31a49dea8301209348feca0.jpg',
  'burnol_cream': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/df9774af88a745caa7f793115c771ebb.jpg',
  'disprin_tab': 'https://onemg.gumlet.io/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/c24d394f1a7d41b5aa128e737b8c2194.jpg',
  'asthalin_inhaler': 'https://onemg.gumlet.io/l_watermark_346,w_380,h_380/a_ignore,w_380,h_380,c_fit,q_auto,f_auto/9117d15a82fc4d41889e083e295d7de9.jpg',
};

const NAME_TO_FILE = {
  'Dermiford Cream': 'dermiford_cream',
  'Rantac 150': 'rantac_150',
  'Insulin Glargine': 'insulin_glargine',
  'Telmisartan 40': 'telmisartan_40',
  'Amlodipine 5mg': 'amlodipine_5mg',
  'Dabur Chyawanprash': 'dabur_chyawanprash',
  'Burnol Cream': 'burnol_cream',
  'Disprin Tab': 'disprin_tab',
  'Asthalin Inhaler': 'asthalin_inhaler',
};

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    }, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        file.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        downloadFile(response.headers.location, dest).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        file.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => { file.close(); resolve(true); });
    }).on('error', (err) => {
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
  });
}

async function main() {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let downloaded = 0, updated = 0;

  for (const m of db.medicines) {
    const fileKey = NAME_TO_FILE[m.name];
    if (!fileKey || !IMAGE_MAP[fileKey]) continue;

    const cdnUrl = IMAGE_MAP[fileKey];
    const ext = cdnUrl.includes('.png') ? '.png' : '.jpg';
    const localFile = path.join(UPLOAD_DIR, `${fileKey}${ext}`);

    if (!fs.existsSync(localFile)) {
      try {
        console.log(`Downloading: ${m.name} -> ${fileKey}${ext}`);
        await downloadFile(cdnUrl, localFile);
        const stats = fs.statSync(localFile);
        console.log(`  OK: ${(stats.size / 1024).toFixed(1)} KB`);
        downloaded++;
      } catch (err) {
        console.error(`  FAIL: ${err.message}`);
        continue;
      }
    } else {
      console.log(`  EXISTS: ${fileKey}${ext}`);
    }

    m.imageUrl = `/uploads/medicines/${fileKey}${ext}`;
    updated++;
  }

  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  console.log(`\n=== Done! Downloaded ${downloaded}, updated ${updated} medicines. ===`);
}

main().catch(console.error);
