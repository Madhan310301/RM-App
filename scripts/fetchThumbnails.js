const fs = require('fs');
const path = require('path');
const { GOOGLE_IMG_SCRAP } = require('google-img-scrap');

const DB_PATH = path.join(__dirname, '..', 'services', 'api', 'data', 'db.json');

async function main() {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));

  for (let m of db.medicines) {
    if (['med-1', 'med-2', 'med-3', 'med-4'].includes(m.id)) continue;
    if (!m.imageUrl || m.imageUrl.includes('unsplash')) {
      console.log(`Fetching image for ${m.name}...`);
      try {
        const query = `${m.name} ${m.manufacturer} medicine pack`;
        const test = await GOOGLE_IMG_SCRAP({
          search: query,
          safeSearch: false,
          execute: function(element) {
            if(!element.url.match('amazon|ebay')) return element;
          }
        });

        if (test && test.result && test.result.length > 0) {
          const validImg = test.result.find(r => r.url.endsWith('.jpg') || r.url.endsWith('.png') || r.url.includes('images'));
          if (validImg) {
            m.imageUrl = validImg.url;
            console.log(` -> Found: ${validImg.url}`);
          } else {
            m.imageUrl = test.result[0].url;
            console.log(` -> Found (fallback): ${test.result[0].url}`);
          }
        }
      } catch (err) {
        console.error(`Failed for ${m.name}: ${err.message}`);
      }
      // slight delay to prevent rate limit
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  console.log('Update complete!');
}

main();
